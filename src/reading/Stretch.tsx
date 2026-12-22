// One working day lying flat, measured by the engine that measures calendars.
import { columnsOf } from "@/dial/figure";
import { lit } from "@/dial/sky";
import { analyse } from "@/time/analyse";
import { asItIs, gather, standard } from "@/time/calendar";
import { DAY } from "@/time/clock";

/** Any Monday. */
const day = 4;
const { from, until } = standard;

export function Stretch({ meetings }: { meetings: readonly (readonly [from: number, until: number])[] }) {
  const { placed, daysOff } = gather([{ id: "example", name: "", on: true, daysOff: [], skipped: 0, meetings: meetings.map(([start, end]) => ({ title: `${start}`, start: day * DAY + start * 60, end: day * DAY + end * 60 })) }]);
  const [one] = analyse(placed, [day, day + 1], standard, asItIs, daysOff);
  const { above, below } = columnsOf(one);
  return (
    <svg className="stretch" viewBox={`${from} 0 ${until - from} 24`} preserveAspectRatio="none" aria-hidden="true">
      {above.map(({ hour, d }) => (
        <path key={hour} d={d} fill={lit[hour]} />
      ))}
      {below.map(({ hour, d }) => (
        <path key={hour} d={d} stroke={lit[hour]} />
      ))}
      <path d={`M${from} 12H${until}`} className="field-line" />
    </svg>
  );
}
