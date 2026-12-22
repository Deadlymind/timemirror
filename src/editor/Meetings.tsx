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
import { weight, type Words } from "@/words";
import type { Scene } from "./scene";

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
  titleOf: Scene["titleOf"];
  picked: string | null;
  onPick: (key: string | null) => void;
  onPoint: (key: string | null) => void;
  onChange: (key: string, change: Change | null) => void;
  onHeads: (key: string, people: number) => void;
};

/** The visitor's own number of people, or what the calendar says. */
export const headsOf = (series: Series, heads: ReadonlyMap<string, number>): number => heads.get(series.key) ?? series.people;
const personMinutesOf = (series: Series, heads: ReadonlyMap<string, number>) => (heads.has(series.key) ? series.minutes * (heads.get(series.key) as number) : series.personMinutes);

export function Meetings({ words, series, matches, whatIf, heads, rate, currency, titleOf, picked, onPick, onPoint, onChange, onHeads }: MeetingsProps) {
  const [by, setBy] = useState<By>("minutes");
  const [down, setDown] = useState(true);
  const [all, setAll] = useState(false);

  const sorted = useMemo(() => {
    const value = (one: Series): number => (by === "people" ? headsOf(one, heads) : by === "cost" ? personMinutesOf(one, heads) : by === "name" ? 0 : one[by]);
    const list = matches ? series.filter(({ key }) => matches(key)) : [...series];
    return list.sort((a, b) => (by === "name" ? titleOf(a).localeCompare(titleOf(b)) : value(b) - value(a)) * (down ? 1 : -1) || b.minutes - a.minutes || a.key.localeCompare(b.key));
  }, [series, matches, by, down, heads, titleOf]);
  const most = Math.max(1, ...series.map(({ minutes }) => minutes));

  const head = (column: By, text: string, className: string) => (
    <th scope="col" className={className} aria-sort={by === column ? (down === (column !== "name") ? "descending" : "ascending") : undefined}>
      <button
        type="button"
        onClick={() => {
          setDown(by === column ? !down : true);
          setBy(column);
        }}
      >
        <span>{text}</span>
        {by === column ? down === (column !== "name") ? <ArrowDown size={15} strokeWidth={2.4} aria-hidden="true" /> : <ArrowUp size={15} strokeWidth={2.4} aria-hidden="true" /> : null}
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
            {/* On a phone the columns are gone, and their names are for sorting only. */}
            <th className="cell-name">Sort by</th>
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
            const name = titleOf(one);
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
                <td className="figure times">
                  <span className="cell-name">Times</span> <span translate="no">{words.number(one.times)}</span>
                </td>
                <td className="figure" translate="no">
                  {words.hoursText(one.minutes)}
                </td>
                <td className="figure">
                  <span className="cell-name">Breaks up</span> <span translate="no">{words.hoursText(one.breaks)}</span>
                </td>
                <td className="figure people">
                  <span className="cell-name">People</span> <NumberField className="small" label={t("People in {name}", { name })} value={headsOf(one, heads)} min={1} max={999} onChange={(people) => onHeads(one.key, people)} />
                </td>
                {rate > 0 ? (
                  <td className="figure cost">
                    <span className="cell-name">Cost</span> <span translate="no">{words.money(costOf(personMinutesOf(one, heads), rate), currency)}</span>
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
