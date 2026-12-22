"use client";
// Day by day: the meetings on their hours above a line, the free pieces below it.
import { useState } from "react";
import { columnsOf } from "@/dial/figure";
import { hoursShown } from "@/dial/geometry";
import { lit } from "@/dial/sky";
import type { Day } from "@/time/analyse";
import type { Settings } from "@/time/calendar";
import type { Words } from "@/words";

export function Days({ words, days, settings, chosen, onDay }: { words: Words; days: readonly Day[]; settings: Settings; chosen: number | null; onDay: (day: number) => void }) {
  const [all, setAll] = useState(false);
  const list = days.filter((day) => day.works || day.entries.length > 0);
  if (!list.length) return <p className="none">Nothing is planned in this period.</p>;
  const [lo, hi] = hoursShown(settings);
  const limit = all ? list.length : 40;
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
              Meetings
            </th>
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
              <tr key={day.day} data-picked={chosen === day.day ? "" : undefined} data-off={day.works ? undefined : ""}>
                <th scope="row">
                  <button type="button" className="name" translate="no" onClick={() => onDay(day.day)}>
                    {words.day(day.day, "short")}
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
                <td className="figure" translate="no">
                  {words.duration(day.after.busy)}
                </td>
                <td className="figure" translate="no">
                  {words.duration(day.after.whole)}
                </td>
                <td className="figure" translate="no">
                  {words.duration(day.after.longest)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {list.length > limit ? (
        <button type="button" className="btn more" onClick={() => setAll(true)}>
          Show all days
        </button>
      ) : null}
    </>
  );
}
