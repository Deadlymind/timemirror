"use client";
// Day by day: the meetings on their hours above a line, the free pieces below it.
import { useState } from "react";
import { columnsOf } from "@/dial/figure";
import { hoursShown } from "@/dial/geometry";
import { lit } from "@/dial/sky";
import { t } from "@/i18n";
import type { Day } from "@/time/analyse";
import { weekdayOf } from "@/time/clock";
import type { Scene } from "./scene";

/** Rows on the page before the rest is asked for. */
const some = 40;

export function Days({ scene, onDay }: { scene: Scene; onDay: (day: number) => void }) {
  const { words, desk, period, findings } = scene;
  const { days } = findings;
  const { settings } = desk;
  const [all, setAll] = useState(false);
  const list = days.filter(({ day, works, off, entries }) => works || entries.length > 0 || (off && settings.weekdays.includes(weekdayOf(day))));
  if (!list.length) return <p className="none">Nothing is planned in this period.</p>;
  const [lo, hi] = hoursShown(settings);
  const limit = all ? list.length : some;
  const outside = list.some(({ counts, after }) => counts && after.outside > 0);
  /** On a phone there are no columns, and every figure says what it is. */
  const figure = (name: string, minutes: number, changed: boolean) => (
    <td className="figure" translate="no">
      <span className="cell-name">{t(name)}</span> <span data-changed={changed ? "" : undefined}>{words.duration(minutes)}</span>
    </td>
  );
  const figures = ({ works, counts, entries, now, after }: Day) => {
    if (!counts)
      return (
        <td className="says" colSpan={outside ? 4 : 3} translate="no">
          {entries.length ? words.count(entries.length, "Day off, {count} event left out", "Day off, {count} events left out") : t("Day off")}
        </td>
      );
    const late = outside ? figure("Outside", after.outside, after.outside !== now.outside) : null;
    if (!works)
      return (
        <>
          <td />
          {late}
          <td className="says" colSpan={2} translate="no">
            {t("Free day")}
          </td>
        </>
      );
    return (
      <>
        {figure("In meetings", after.busy, after.busy !== now.busy)}
        {late}
        {figure("Left over", after.whole, after.whole !== now.whole)}
        {figure("Longest gap", after.longest, after.longest !== now.longest)}
      </>
    );
  };
  return (
    <>
      <table className="days">
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col" className="wide">
              Hours
            </th>
            <th scope="col" className="figure">
              In meetings
            </th>
            {outside ? (
              <th scope="col" className="figure" title="Before and after your working hours, and on free days">
                Outside
              </th>
            ) : null}
            <th scope="col" className="figure">
              Left over
            </th>
            <th scope="col" className="figure">
              Longest gap
            </th>
          </tr>
        </thead>
        <tbody>
          {list.slice(0, limit).map((day) => {
            const { above, below } = columnsOf(day);
            return (
              <tr key={day.day} data-picked={period.kind === "day" && period.day === day.day ? "" : undefined} data-off={day.works ? undefined : ""}>
                <th scope="row">
                  <button type="button" className="name" translate="no" onClick={() => onDay(day.day)}>
                    {words.day(day.day, { short: true })}
                  </button>
                </th>
                <td className="wide">
                  <svg className="day-strip" viewBox={`${lo} 0 ${hi - lo} 24`} preserveAspectRatio="none" aria-hidden="true">
                    {above.map(({ hour, d }) => (
                      <path key={hour} d={d} fill={lit[hour]} />
                    ))}
                    {below.map(({ hour, d }) => (
                      <path key={hour} d={d} stroke={lit[hour]} />
                    ))}
                    <path d={`M${lo} 12H${hi}`} className="field-line" />
                  </svg>
                </td>
                {figures(day)}
              </tr>
            );
          })}
        </tbody>
      </table>
      {list.length > some ? (
        <div className="row list-foot">
          <button type="button" className="btn" onClick={() => setAll(!all)}>
            {all ? "Show fewer" : t("Show all {count} days", { count: words.number(list.length) })}
          </button>
        </div>
      ) : null}
    </>
  );
}
