"use client";
// Every meeting of the period: how long, how often, what it breaks, what it
// costs, and what would happen without it.
import { ArrowDown, ArrowUp } from "lucide-react";
import { useMemo, useState } from "react";
import { t } from "@/i18n";
import type { Series } from "@/time/analyse";
import type { Change, WhatIf } from "@/time/calendar";
import { costOf } from "@/time/money";
import { NumberField } from "@/ui/NumberSlider";
import { Strip } from "@/ui/Strip";
import { shown, weight, type Words } from "@/words";

type By = "name" | "times" | "minutes" | "breaks" | "people" | "cost";
export const changeNames: Record<Change, string> = { half: "half as long", alternate: "every other time", out: "taken out" };

export type MeetingsProps = {
  words: Words;
  series: readonly Series[];
  matches?: (key: string) => boolean;
  whatIf: WhatIf;
  heads: ReadonlyMap<string, number>;
  rate: number;
  currency: string;
  hidden: boolean;
  picked: string | null;
  onPick: (key: string | null) => void;
  onPoint: (key: string | null) => void;
  onChange: (key: string, change: Change | null) => void;
  onHeads: (key: string, people: number) => void;
};

/** The visitor's own number of people, or what the calendar says. */
export const headsOf = (series: Series, heads: ReadonlyMap<string, number>): number => heads.get(series.key) ?? series.people;
const personMinutesOf = (series: Series, heads: ReadonlyMap<string, number>) => (heads.has(series.key) ? series.minutes * (heads.get(series.key) as number) : series.personMinutes);

export function Meetings({ words, series, matches, whatIf, heads, rate, currency, hidden, picked, onPick, onPoint, onChange, onHeads }: MeetingsProps) {
  const [by, setBy] = useState<By>("minutes");
  const [down, setDown] = useState(true);
  const [all, setAll] = useState(false);

  const sorted = useMemo(() => {
    const value = (one: Series): number => (by === "people" ? headsOf(one, heads) : by === "cost" ? personMinutesOf(one, heads) : by === "name" ? 0 : one[by]);
    const list = matches ? series.filter(({ key }) => matches(key)) : [...series];
    return list.sort((a, b) => (by === "name" ? shown(b).localeCompare(shown(a)) : value(b) - value(a)) * (down ? 1 : -1) || b.minutes - a.minutes || a.key.localeCompare(b.key));
  }, [series, matches, by, down, heads]);
  const most = Math.max(1, ...series.map(({ minutes }) => minutes));
  /** Without titles, a meeting is known by its place in the list by hours. */
  const numbers = useMemo(() => new Map([...series].sort((a, b) => b.minutes - a.minutes).map(({ key }, index) => [key, index + 1])), [series]);

  const head = (column: By, text: string, className = "") => (
    <th scope="col" className={className} aria-sort={by === column ? (down ? "descending" : "ascending") : undefined}>
      <button
        type="button"
        onClick={() => {
          setDown(by === column ? !down : true);
          setBy(column);
        }}
      >
        <span>{text}</span>
        {by === column ? down ? <ArrowDown size={15} strokeWidth={2.4} aria-hidden="true" /> : <ArrowUp size={15} strokeWidth={2.4} aria-hidden="true" /> : null}
      </button>
    </th>
  );

  if (!sorted.length) return <p className="none">{matches ? "No matching events." : "No meetings in this period. Turn the dial or choose another week in the year above."}</p>;
  const limit = all ? sorted.length : 60;
  return (
    <>
      <table className="meetings">
        <thead>
          <tr>
            {head("name", "Meeting", "wide")}
            {head("times", "Times", "figure")}
            {head("minutes", "Hours", "figure")}
            {head("breaks", "Breaks up", "figure")}
            {head("people", "People", "figure")}
            {rate > 0 ? head("cost", "Cost", "figure") : null}
            <th scope="col" className="what">
              What if
            </th>
          </tr>
        </thead>
        <tbody onPointerLeave={() => onPoint(null)}>
          {sorted.slice(0, limit).map((one) => {
            const change = whatIf.changes.get(one.key);
            const name = hidden ? t("Meeting {number}", { number: words.number(numbers.get(one.key) ?? 0) }) : shown(one);
            return (
              <tr key={one.key} data-picked={picked === one.key ? "" : undefined} data-change={change} onPointerEnter={(event) => event.pointerType === "mouse" && onPoint(one.key)}>
                <th scope="row" className="wide">
                  <button type="button" className="name" aria-pressed={picked === one.key} onClick={() => onPick(picked === one.key ? null : one.key)}>
                    <span data-user-content="" style={{ fontWeight: weight(one.minutes / most) }}>
                      {name}
                    </span>
                  </button>
                  <Strip hours={one.hours} of={most} />
                </th>
                <td className="figure" translate="no">
                  {words.number(one.times)}
                </td>
                <td className="figure" translate="no">
                  {words.hoursText(one.minutes)}
                </td>
                <td className="figure" translate="no">
                  {words.hoursText(one.breaks)}
                </td>
                <td className="figure">
                  <NumberField className="small" label={t("People in {name}", { name })} value={headsOf(one, heads)} min={1} max={999} onChange={(people) => onHeads(one.key, people)} />
                </td>
                {rate > 0 ? (
                  <td className="figure" translate="no">
                    {words.money(costOf(personMinutesOf(one, heads), rate), currency)}
                  </td>
                ) : null}
                <td className="what">
                  <select aria-label={t("What if: {name}", { name })} value={change ?? ""} onChange={(event) => onChange(one.key, (event.currentTarget.value || null) as Change | null)}>
                    <option value="">as it is</option>
                    <option value="half">{changeNames.half}</option>
                    <option value="alternate">{changeNames.alternate}</option>
                    <option value="out">{changeNames.out}</option>
                  </select>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {sorted.length > limit ? (
        <button type="button" className="btn more" onClick={() => setAll(true)}>
          Show all meetings
        </button>
      ) : null}
    </>
  );
}
