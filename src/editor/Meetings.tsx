"use client";
// Every meeting of the period: how long, how often, what it breaks, what it
// costs, and what would happen without it. A figure that a change has made
// leans, and what a change takes away is crossed out.
import { ArrowDown, ArrowUp } from "lucide-react";
import { useMemo, useState } from "react";
import { t } from "@/i18n";
import type { Amount, Series } from "@/time/analyse";
import type { Change } from "@/time/calendar";
import { costOf } from "@/time/money";
import { NumberField } from "@/ui/NumberSlider";
import { Pop } from "@/ui/Pop";
import { Strip } from "@/ui/Strip";
import { weight } from "@/words";
import { Price, type Pricing } from "./Price";
import type { Scene } from "./scene";

type By = "name" | "start" | "times" | "minutes" | "breaks" | "people" | "cost";
/** These read from the first to the last. All others begin with the largest. */
const rises = (by: By) => by === "name" || by === "start";
export const changeNames: Record<Change, string> = { half: "half as long", alternate: "every other time", out: "taken out" };
/** Rows on the page before the rest is asked for. */
const some = 14;

type MeetingsProps = {
  scene: Scene;
  price: Pricing;
  /** For one day alone: the minute at which each of them starts. */
  starts?: ReadonlyMap<string, number>;
  onPick: (key: string | null) => void;
  onPoint: (key: string | null) => void;
  onChange: (key: string, change: Change | null) => void;
  onHeads: (key: string, people: number) => void;
};

export function Meetings({ scene, price, starts, onPick, onPoint, onChange, onHeads }: MeetingsProps) {
  const { words, desk, findings, titleOf, picked } = scene;
  const { matches, plan } = findings;
  const { series, cost } = plan;
  const { rate, currency } = price;
  const [chosen, setChosen] = useState<{ by: By; turned: boolean } | null>(null);
  const [all, setAll] = useState(false);
  /** The heading asks for a price until its sheet is closed again, not only until the first digit is typed. */
  const [asking, setAsking] = useState(false);
  // A single day reads like a diary, unless something else was asked for.
  const possible = chosen && chosen.by !== (starts ? "times" : "start") ? chosen : null;
  const { by, turned } = possible ?? { by: starts ? "start" : "minutes", turned: false };

  // In the order of the calendar as it is: a row must not run away from the hand that changes it.
  const sorted = useMemo(() => {
    const value = (one: Series): number => {
      if (by === "name") return 0;
      if (by === "start") return -(starts?.get(one.key) ?? 0);
      if (by === "people") return one.people;
      return one.now[by === "cost" ? "personMinutes" : by];
    };
    const list = matches ? series.filter(({ key }) => matches(key)) : [...series];
    return list.sort((a, b) => (by === "name" ? titleOf(a).localeCompare(titleOf(b)) : value(b) - value(a)) * (turned ? -1 : 1) || b.now.minutes - a.now.minutes || a.key.localeCompare(b.key));
  }, [series, matches, starts, by, turned, titleOf]);
  const most = Math.max(1, ...series.map(({ now }) => now.minutes));

  const head = (column: By, text: string, className: string, title?: string) => {
    const up = rises(column) !== turned;
    return (
      <th scope="col" className={className} aria-sort={by === column ? (up ? "ascending" : "descending") : undefined}>
        <button type="button" title={title} onClick={() => setChosen({ by: column, turned: by === column && !turned })}>
          <span>{text}</span>
          {by !== column ? null : up ? <ArrowUp size={15} strokeWidth={2.4} aria-hidden="true" /> : <ArrowDown size={15} strokeWidth={2.4} aria-hidden="true" />}
        </button>
      </th>
    );
  };

  const priceButton = (label: string, onOpen?: (open: boolean) => void) => (
    <Pop className="plain" title="Price of an hour" label={label} onOpen={onOpen}>
      <Price {...price} />
    </Pop>
  );

  if (!sorted.length) return <p className="none">{matches ? "No matching events." : "No meetings in this period. Turn the dial or choose another week in the year above."}</p>;
  const limit = all ? sorted.length : some;
  // With a filter, the sum belongs to what is listed.
  const amount = matches ? sorted.reduce((sum, { after }) => sum + costOf(after.personMinutes, rate), 0) : cost.after;
  return (
    <>
      <table className="meetings">
        <thead>
          <tr>
            {/* On a phone the columns are gone, and their names are for sorting only. */}
            <th className="cell-name">Sort by</th>
            {head("name", "Meeting", "wide")}
            {starts ? head("start", "Starts", "figure") : null}
            {head("minutes", "Hours", "figure")}
            {head("breaks", "Breaks up", "figure", "The hours that would come back in one piece if the meeting did not exist: its own time, and the gaps around it that are too short to use.")}
            <th scope="col" className="what">
              What if
            </th>
            {starts ? null : head("times", "Times", "figure times")}
            {head("people", "People", "figure people")}
            {rate > 0 && !asking ? (
              head("cost", "Cost", "figure cost")
            ) : (
              <th scope="col" className="figure cost">
                {priceButton("Set a price", setAsking)}
              </th>
            )}
          </tr>
        </thead>
        <tbody onPointerLeave={() => onPoint(null)}>
          {sorted.slice(0, limit).map((one) => {
            const { key, now, after } = one;
            const change = desk.whatIf.changes.get(key);
            const name = titleOf(one);
            const gone = after.times === 0;
            const figure = (of: (amount: Amount) => string) => <span translate="no">{of(gone ? now : after)}</span>;
            return (
              <tr
                key={key}
                data-picked={picked === key ? "" : undefined}
                data-change={change}
                data-gone={gone ? "" : undefined}
                data-new={!gone && after.minutes !== now.minutes ? "" : undefined}
                onPointerEnter={(event) => event.pointerType === "mouse" && onPoint(key)}
              >
                <th scope="row" className="wide">
                  <button type="button" className="name" aria-pressed={picked === key} onClick={() => onPick(picked === key ? null : key)}>
                    <span data-user-content="" style={{ fontWeight: weight(now.minutes / most) }}>
                      {name}
                    </span>
                  </button>
                  <Strip hours={after.hours} of={most} />
                </th>
                {starts ? (
                  <td className="figure" translate="no">
                    {words.time(starts.get(key) ?? 0)}
                  </td>
                ) : null}
                <td className="figure">{figure(({ minutes }) => words.duration(minutes))}</td>
                <td className="figure">
                  <span className="cell-name">Breaks up</span> {figure(({ breaks }) => words.duration(breaks))}
                </td>
                <td className="what">
                  <select aria-label={t("What if: {name}", { name })} value={change ?? ""} onChange={(event) => onChange(key, (event.currentTarget.value || null) as Change | null)}>
                    <option value="">as it is</option>
                    <option value="half">{changeNames.half}</option>
                    <option value="alternate">{changeNames.alternate}</option>
                    <option value="out">{changeNames.out}</option>
                  </select>
                </td>
                {starts ? null : (
                  <td className="figure times">
                    <span className="cell-name">Times</span> {figure(({ times }) => words.number(times))}
                  </td>
                )}
                <td className="figure people">
                  <span className="cell-name">People</span> <NumberField className="small" label={t("People in {name}", { name })} value={one.people} min={1} max={999} onChange={(people) => onHeads(key, people)} />
                </td>
                <td className="figure cost">
                  {rate > 0 ? (
                    <>
                      <span className="cell-name">Cost</span> {figure(({ personMinutes }) => words.money(costOf(personMinutes, rate), currency))}
                    </>
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="row list-foot">
        {sorted.length > some ? (
          <button type="button" className="btn" onClick={() => setAll(!all)}>
            {all ? "Show fewer" : t("Show all {count} meetings", { count: words.number(sorted.length) })}
          </button>
        ) : null}
        {rate > 0 ? <p translate="no">{t("{amount} for everyone’s hours, at {rate} an hour.", { amount: words.money(amount, currency), rate: words.money(rate, currency) })}</p> : null}
        {/* Without a price, this is only needed where the columns are gone. */}
        <span className={rate > 0 ? undefined : "narrow-only"}>{priceButton(rate > 0 ? "Change the price" : "Set a price")}</span>
      </div>
    </>
  );
}
