"use client";
// Week by week over the year: meetings above the line, whole pieces below it.
// Pale is how a week was before the change, coral what the change adds.
import { t } from "@/i18n";
import type { Week } from "@/time/analyse";
import type { Range } from "@/time/clock";
import type { Words } from "@/words";

const below = 60;
/** Meetings rarely fill a week, so the part above the line is lower. */
const above = 44;

export type WeeksProps = { words: Words; weeks: readonly Week[]; range: Range; onWeek: (monday: number) => void };

export function Weeks({ words, weeks, range, onWeek }: WeeksProps) {
  const most = Math.max(60, ...weeks.map(({ capacity }) => capacity));
  const tall = (minutes: number) => (minutes / most) * below;
  const shown = weeks.filter(({ monday }) => monday + 6 >= range[0] && monday < range[1]);
  const first = weeks.indexOf(shown[0]);
  const free = weeks.filter(({ capacity }) => capacity > 0).map(({ after }) => after.whole);
  const share = (count: number) => `${(count / weeks.length) * 100}%`;
  return (
    <figure className="weeks">
      <figcaption>Week by week: meetings above, free pieces below</figcaption>
      <div className="weeks-box" dir="ltr">
        {/* The year at the top does the same with the keys; this is a shortcut for the hand. */}
        <svg
          viewBox={`0 ${-above} ${weeks.length} ${above + below}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={t("Hours in one piece per week, from {least} to {most}", { least: words.hoursText(free.length ? Math.min(...free) : 0), most: words.hoursText(Math.max(0, ...free)) })}
          onClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            onWeek(weeks[Math.min(weeks.length - 1, Math.max(0, Math.floor(((event.clientX - box.left) / box.width) * weeks.length)))].monday);
          }}
        >
          {weeks.map(({ monday, now, after }, index) => (
            <g key={monday}>
              <rect className="was" x={index + 0.14} width={0.72} y={-tall(now.busy)} height={tall(now.busy)} />
              <rect className="busy" x={index + 0.14} width={0.72} y={-tall(after.busy)} height={tall(after.busy)} />
              <rect className="whole" x={index + 0.14} width={0.72} y={0} height={tall(after.whole)} />
              <rect className="more" x={index + 0.14} width={0.72} y={tall(now.whole)} height={tall(Math.max(0, after.whole - now.whole))} />
            </g>
          ))}
        </svg>
        {shown.length ? <span className="weeks-chosen" style={{ left: share(first), width: share(shown.length) }} /> : null}
      </div>
    </figure>
  );
}
