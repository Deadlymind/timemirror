"use client";
// The report: one page with the dial, the figures, the groups and the year.
// It is a drawing that stands on its own, so the same one can be printed and
// turned into a picture. Every style is written on the shape it belongs to.
import { type CSSProperties, useMemo } from "react";
import { columns, habitShapes, light, linesFor, Paint, rim, solid } from "@/dial/figure";
import { block, curve, point, radius, ringOf, sweepOf } from "@/dial/geometry";
import { ink, lit, night, sky } from "@/dial/sky";
import type { Findings } from "@/editor/use-desk";
import { headsOf } from "@/editor/Meetings";
import { t } from "@/i18n";
import { windowsOf } from "@/time/calendar";
import { dayOf, type Period, weekdayOf, weekOf, yearOf } from "@/time/clock";
import { costOf } from "@/time/money";
import { fitted, shortened } from "@/ui/letters";
import { called, shown, type Words } from "@/words";
import { sheet } from "./size";

const cream = "#fff3c4";
const muted = "#595374";

/** What the period is called: "Week 12, 16 to 22 March 2026". */
export function periodName(words: Words, period: Period, range: readonly [number, number]): string {
  const year = words.year(yearOf(period.day));
  if (period.kind === "year") return t("Full year {year}", { year });
  if (period.kind === "month") return words.monthYear(period.day);
  if (period.kind === "day") return `${words.day(period.day)} ${year}`;
  return `${t("Week {number}", { number: words.number(weekOf(period.day)) })}, ${words.range(range)} ${year}`;
}

/** The dial of the report ends behind its rim: the year lies at the bottom of the page. */
const edge = radius.rimEnd + 24;

export function Sheet({ words, findings, period, titles }: { words: Words; findings: Findings; period: Period; titles: boolean }) {
  const { desk, range, rings, typical, totals, shares, series, load, changed } = findings;
  const { settings, groups, heads, rate, currency } = desk;
  const sweep = sweepOf(settings);
  const text = (size: number, weight: number, fill: string = ink, more: CSSProperties = {}): CSSProperties => ({ fontSize: size, fontWeight: weight, fill, ...more });
  const year = yearOf(load.days[0].day);
  const first = load.days[0].day;
  const whole = shares.reduce((sum, { minutes }) => sum + minutes, 0);
  const listed = shares.filter(({ minutes }) => minutes > 0).slice(0, 7);
  const top = Math.max(1, ...listed.map(({ minutes }) => minutes));
  const field = useMemo(() => columns(load.days), [load]);
  const heaviest = useMemo(() => [...series].sort((a, b) => b.minutes - a.minutes).slice(0, 5), [series]);
  const cost = rate > 0 ? series.reduce((sum, one) => sum + costOf(heads.has(one.key) ? one.minutes * headsOf(one, heads) : one.personMinutes, rate), 0) : 0;

  const count = typical?.length ?? rings.length;
  const open = period.kind === "day" ? rings.findIndex(({ day }) => day === period.day) : -1;
  const face = rim(sweep);
  const whites = new Paint();
  const crumbs = new Paint();
  if (!typical)
    rings.forEach((day, index) => {
      const ring = ringOf(index, count, open);
      for (const piece of day.after.pieces) light(whites, piece, ring, sweep, linesFor(ring));
      for (const piece of day.after.crumbs) light(crumbs, piece, ring, sweep, 1);
    });
  // The words stand beside the dial, at the side where reading ends. The dial is a clock and never turns round.
  const { rtl } = words;
  const width = 554;
  const start = rtl ? 70 + width : sheet.width - 70 - width;
  const end = rtl ? 70 : sheet.width - 70;
  const ahead = rtl ? -1 : 1;
  const headline = t("Where does your time go?");
  const name = periodName(words, period, range);
  const rows = titles
    ? heaviest.map((one) => ({ id: one.key, name: shown(one), minutes: one.minutes, hours: one.hours }))
    : listed.map((share) => ({ id: String(share.group), name: share.group < 0 ? t("In no group") : called(groups[share.group]) || t("Without a name"), minutes: share.minutes, hours: share.hours }));
  const step = Math.min(62, 340 / Math.max(1, rows.length));
  const rowAt = (index: number) => 590 + index * step;
  // The rows add up to more than the figure above them as soon as something lies outside the working hours.
  const note = totals.outside > 0 ? t("Whole meetings, {time} of them outside working hours", { time: words.duration(totals.outside) }) : "";

  const figure = (y: number, value: string, label: string, heavy: number) => (
    <g>
      <text x={start} y={y} style={text(92, heavy, ink, { letterSpacing: "-0.02em" })}>
        {value}
      </text>
      <text x={start} y={y + 36} style={text(fitted(label, width, 28), 400, muted)}>
        {label}
      </text>
    </g>
  );

  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="sheet" viewBox={`0 0 ${sheet.width} ${sheet.height}`} width={sheet.width} height={sheet.height} style={{ fontVariantNumeric: "tabular-nums" }} direction={rtl ? "rtl" : "ltr"} data-user-content="">
      <title>{name}</title>
      <rect width={sheet.width} height={sheet.height} fill="#f4f2f8" />
      <rect y={540} width={sheet.width} height={sheet.height - 540} fill="#e4dff1" />
      <rect y={538.5} width={sheet.width} height={3} fill={ink} />

      <g transform={`translate(${rtl ? sheet.width - 540 : 540} 540) scale(${470 / edge})`}>
        <circle r={edge} fill={night.above} />
        <path d={`M${-edge} 0A${edge} ${edge} 0 0 0 ${edge} 0Z`} fill={night.below} />
        {windowsOf(settings).map(([a, b]) => (
          <g key={a}>
            <path d={block(radius.rings, radius.ringsEnd, sweep(a), sweep(b))} fill="#1f2354" />
            <path d={block(radius.rings, radius.ringsEnd, sweep(a), sweep(b), "below")} fill="#343374" />
          </g>
        ))}
        {Array.from({ length: Math.max(0, count - 1) }, (_, index) => ringOf(index + 1, count, open)[1]).map((r) => (
          <path key={r} d={curve(r, 0, 180)} fill="none" stroke="#353a75" />
        ))}
        {face.above.map(({ hour, d }) => (
          <path key={hour} d={d} fill={sky[hour]} />
        ))}
        {face.below.map(({ hour, d }) => (
          <path key={hour} d={d} fill="none" stroke={lit[hour]} strokeWidth={2.4} opacity={0.72} />
        ))}
        {crumbs.done().map(({ hour, d }) => (
          <path key={hour} d={d} fill="none" stroke={lit[hour]} strokeWidth={1.8} opacity={0.62} />
        ))}
        {whites.done().map(({ hour, d }) => (
          <path key={hour} d={d} fill="none" stroke={lit[hour]} strokeWidth={2.6} />
        ))}
        {typical
          ? typical.map((habit, index) => {
              const { above, below } = habitShapes(habit, ringOf(index, count), sweep);
              return (
                <g key={habit.weekday}>
                  {above.map(({ hour, d }) => (
                    <path key={hour} d={d} fill={sky[hour]} />
                  ))}
                  {below.map(({ hour, d }) => (
                    <path key={hour} d={d} fill="none" stroke={lit[hour]} strokeWidth={2.6} />
                  ))}
                </g>
              );
            })
          : rings.flatMap((day, index) =>
              day.entries.flatMap(({ placed, after }) => (after ? solid(after, ringOf(index, count, open), sweep).map(({ hour, d }) => <path key={`${day.day}/${placed.meeting.start}/${placed.turn}/${placed.key}/${hour}`} d={d} fill={lit[hour]} />) : [])),
            )}
        <path d={`M${-edge} 0H${edge}`} stroke={cream} strokeWidth={3} />
        {[6, 9, 12, 15, 18, 21].map((hour) => {
          const angle = sweep(hour * 60);
          const [x, y] = point((radius.rim + radius.rimEnd) / 2, angle).split(" ");
          return angle > 3 && angle < 177 ? (
            <text key={hour} transform={`translate(${x} ${y}) rotate(${(angle - 90).toFixed(1)})`} dy="0.33em" textAnchor="middle" style={text(25, 700, hour > 20 ? cream : ink)}>
              {words.number(hour)}
            </text>
          ) : null;
        })}
        {Array.from({ length: count }, (_, index) => {
          const [inner, outer] = ringOf(index, count, open);
          if (open >= 0 && open !== index) return null;
          const weekday = typical ? typical[index].weekday : weekdayOf(rings[index].day);
          return (
            <text key={weekday} x={-(inner + outer) / 2} y={-9} textAnchor="middle" style={text(20, 500, "#f1eefa")}>
              {words.weekday(weekday, "narrow")}
            </text>
          );
        })}
        <text y={-104} textAnchor="middle" style={text(24, 450, "#f1eefa")}>
          {t("in meetings")}
        </text>
        <text y={-18} textAnchor="middle" style={text(94, 700, "#f1eefa", { letterSpacing: "-0.02em" })}>
          {words.hours(totals.after.busy).value}
        </text>
        <text y={80} textAnchor="middle" style={text(94, 700, "#f1eefa", { letterSpacing: "-0.02em" })}>
          {words.hours(totals.after.whole).value}
        </text>
        <text y={120} textAnchor="middle" style={text(24, 450, "#f1eefa")}>
          {t("left in one piece")}
        </text>
      </g>

      <text x={start} y={112} style={text(fitted(headline, width, 66), 800, ink, { letterSpacing: "-0.02em" })}>
        {headline}
      </text>
      <text x={start} y={158} style={text(fitted(name, width, 31), 450)}>
        {name}
      </text>
      {figure(290, words.hoursText(totals.after.busy), t("in meetings, {percent} of the working hours", { percent: words.percent(totals.capacity ? totals.after.busy / totals.capacity : 0) }), 800)}
      {figure(430, words.hoursText(totals.after.whole), t("left in pieces of at least {length}", { length: words.duration(settings.least) }), 800)}
      {changed ? (
        <text x={start} y={508} style={text(27, 600, "#8e4a86")}>
          {t("Planned change: {hours} fewer in meetings", { hours: words.hoursText(totals.now.busy - totals.after.busy) })}
        </text>
      ) : null}

      <g>
        {rows.map(({ id, name: title, minutes, hours }, index) => {
          const y = rowAt(index);
          const longest = titles ? Math.max(1, ...heaviest.map((one) => one.minutes)) : top;
          let done = 0;
          return (
            <g key={id}>
              <text x={start} y={y} style={text(26, 650)}>
                {shortened(title, (width - 230) / 26)}
              </text>
              <text x={end - ahead * 90} y={y} textAnchor="end" style={text(26, 650)}>
                {words.hoursText(minutes)}
              </text>
              <text x={end} y={y} textAnchor="end" style={text(26, 450, muted)}>
                {words.percent(whole ? minutes / whole : 0)}
              </text>
              <rect x={Math.min(start, end)} y={y + 8} width={width} height={14} fill={night.above} />
              {hours.map((amount, hour) => {
                const long = (amount / longest) * width;
                if (long <= 0) return null;
                const x = rtl ? start - done - long : start + done;
                done += long;
                // biome-ignore lint/suspicious/noArrayIndexKey: the index is the hour of the day
                return <rect key={hour} x={x} y={y + 8} width={long} height={14} fill={lit[hour]} />;
              })}
            </g>
          );
        })}
      </g>
      {rows.length ? (
        <text x={start} y={rowAt(rows.length - 1) + 56} style={text(fitted(note, width, 23), 400, muted)}>
          {note}
        </text>
      ) : null}
      {cost > 0 ? (
        <text x={start} y={988} style={text(27, 600)}>
          {t("{amount} at {rate} an hour", { amount: words.money(cost, currency), rate: words.money(rate, currency) })}
        </text>
      ) : null}

      <svg x={70} y={1036} width={sheet.width - 140} height={104} viewBox={`0 -480 ${load.days.length} 980`} preserveAspectRatio="none" aria-hidden="true">
        <rect y={-480} width={load.days.length} height={480} fill={night.above} />
        <rect width={load.days.length} height={500} fill={night.below} />
        {field.above.map(({ hour, d }) => (
          <path key={hour} d={d} fill={lit[hour]} />
        ))}
        {field.below.map(({ hour, d }) => (
          <path key={hour} d={d} stroke={lit[hour]} strokeWidth={0.34} fill="none" />
        ))}
        <rect x={Math.max(0, range[0] - first)} y={-480} width={Math.min(load.days.length, range[1] - first) - Math.max(0, range[0] - first)} height={980} fill="none" stroke="#ee7e5a" strokeWidth={2.4} style={{ vectorEffect: "non-scaling-stroke" }} />
      </svg>
      {Array.from({ length: 12 }, (_, month) => (
        <text key={words.month(month)} direction="ltr" x={70 + ((dayOf(year, month, 1) - first) / load.days.length) * (sheet.width - 140)} y={1164} style={text(20, 450, muted)}>
          {words.month(month, "short")}
        </text>
      ))}
      <text direction="ltr" x={end} y={1024} textAnchor={rtl ? "start" : "end"} style={text(20, 450, muted)}>
        timemirror.deadlymind.com
      </text>
    </svg>
  );
}
