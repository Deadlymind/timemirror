"use client";
// The dial: a day from horizon to horizon, one ring for each day of the week.
// Above the line stands what is planned, below it what that leaves. The outer
// ring holds the whole year; turning it moves on by weeks.
import { type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, useId, useMemo, useRef, useState } from "react";
import type { Day, Entry, Habit } from "../time/analyse";
import { type Settings, windowsOf } from "../time/calendar";
import { dayOf, type Range, weekdayOf, yearOf } from "../time/clock";
import { byStart, type Span, without } from "../time/pieces";
import { useNow } from "../use-now";
import type { Words } from "../words";
import { habitShapes, type Load, light, linesFor, Paint, rays, rim, solid } from "./figure";
import { block, curve, point, radius, ringOf, type Sweep, size, sweepOf } from "./geometry";
import { feetOf, place } from "./names";
import { lit, night, sky } from "./sky";
import "./dial.css";

const view = `${-size} ${-size} ${size * 2} ${size * 2}`;
/** Hours that carry a figure on the rim. */
const figures = [6, 9, 12, 15, 18, 21];
/** Night blocks need an edge to stand out from the night. */
const isNight = (hour: number) => hour >= 21 || hour < 5;

type Ring = readonly [inner: number, outer: number];
export type Hover = { key: string; entry: Entry; day: number };

type DialProps = {
  words: Words;
  settings: Settings;
  /** The days on the rings, the first one outermost. What does not count on them is only outlined. */
  days: readonly Day[];
  /** A typical week takes the place of single days. */
  habits?: readonly Habit[];
  /** The ring that is opened wide, or -1. */
  open?: number;
  /** The year on the outer ring. */
  load: Load;
  /** The days under the mark at the top. */
  range: Range;
  /** The series that stands out from the others. */
  picked?: string | null;
  /** Meetings that match the filter; the others fade. */
  matches?: (key: string) => boolean;
  /** Series that have been taken out. */
  out: ReadonlySet<string>;
  /** Named blocks, for one day alone. */
  titleOf?: (entry: Entry) => string;
  /** Let the day pass over the dial once, when the page opens. */
  arrives?: boolean;
  label: string;
  valueText: string;
  /** Move to the period that holds this day. */
  onTurn: (day: number) => void;
  onHover?: (hover: Hover | null) => void;
  /** A click or tap on a meeting. */
  onPick?: (key: string) => void;
  /** A meeting was dragged over the line. */
  onFold?: (key: string, out: boolean) => void;
  children: ReactNode;
};

/** What a hand on the dial is doing. */
type Grip = { kind: "turn"; from: number; start: number; moved: boolean; key?: string } | { kind: "fold"; key: string; from: number; moved: boolean };

export function Dial(props: DialProps) {
  const { words, settings, days, habits, open = -1, load, range, picked, matches, out, titleOf, arrives, label, valueText, onTurn, onHover, onPick, onFold, children } = props;
  const box = useRef<HTMLDivElement>(null);
  const grip = useRef<Grip | null>(null);
  /** Where the year stands while a hand turns it, in days. */
  const [held, setHeld] = useState<number | null>(null);
  const [fold, setFold] = useState<{ key: string; by: number } | null>(null);

  const year = yearOf(load.days[0].day);
  const first = dayOf(year, 0, 1);
  const length = load.days.length;
  const middle = (range[0] + range[1]) / 2;
  const at = held ?? middle;
  // Counted on across the years, so that the new year does not spin the ring back.
  const turn = -((year - 2020) * 360 + ((at - first) / length) * 360);

  const angleOf = (event: PointerEvent) => {
    const rect = (box.current as HTMLDivElement).getBoundingClientRect();
    const [x, y] = [event.clientX - rect.left - rect.width / 2, event.clientY - rect.top - rect.height / 2];
    return { angle: (Math.atan2(y, x) * 180) / Math.PI, y };
  };

  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || (event.target as Element).closest("button, a, input")) return;
    const { angle, y } = angleOf(event);
    const key = (event.target as Element).closest<SVGGElement>("[data-series]")?.dataset.series;
    // A finger that slides over a meeting turns the dial; a tap picks the meeting.
    grip.current = key && onFold && event.pointerType !== "touch" ? { kind: "fold", key, from: y, moved: false } : { kind: "turn", from: angle, start: at, moved: false, key };
  };

  const move = (event: PointerEvent<HTMLDivElement>) => {
    const hand = grip.current;
    if (!hand) return;
    const { angle, y } = angleOf(event);
    if (hand.kind === "turn") {
      const by = ((((hand.from - angle) % 360) + 540) % 360) - 180;
      if (!hand.moved && Math.abs(by) < 1.2) return;
      if (!hand.moved) box.current?.setPointerCapture(event.pointerId);
      const day = hand.start + (by / 360) * length;
      grip.current = { ...hand, moved: true, from: angle, start: day };
      setHeld(day);
      const next = Math.floor(day);
      if (next < range[0] || next >= range[1]) onTurn(next);
      return;
    }
    if (!hand.moved && Math.abs(y - hand.from) < 5) return;
    if (!hand.moved) box.current?.setPointerCapture(event.pointerId);
    grip.current = { ...hand, moved: true };
    const by = Math.max(-1, Math.min(1, y / (Math.abs(hand.from) < 12 ? 12 * Math.sign(hand.from || -1) : hand.from)));
    // The blocks follow the hand: 1 is where they stood, 0 flat on the line, -1 on the other side.
    setFold({ key: hand.key, by: out.has(hand.key) ? -by : by });
  };

  const up = (event: PointerEvent<HTMLDivElement>) => {
    const hand = grip.current;
    grip.current = null;
    setHeld(null);
    if (hand?.kind === "fold") {
      if (hand.moved && fold) onFold?.(hand.key, fold.by < 0);
      setFold(null);
    }
    if (hand && !hand.moved && event.type === "pointerup") {
      const key = hand.key;
      if (key) onPick?.(key);
    }
  };

  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    const span = range[1] - range[0];
    const months = span > 27;
    const steps: Record<string, number> = {
      ArrowRight: 1,
      ArrowUp: 1,
      ArrowLeft: -1,
      ArrowDown: -1,
      PageUp: span === 1 ? 7 : months ? 3 : 4,
      PageDown: span === 1 ? -7 : months ? -3 : -4,
    };
    const by = steps[event.key];
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (by === undefined && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    if (event.key === "Home") onTurn(first);
    else if (event.key === "End") onTurn(first + length - 1);
    else onTurn(by > 0 ? range[1] + (by - 1) * span : range[0] - 1 + (by + 1) * span);
  };

  return (
    <div
      ref={box}
      className="dial"
      dir="ltr"
      translate="no"
      data-held={held === null && !fold ? undefined : ""}
      data-arrives={arrives ? "" : undefined}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <Face settings={settings} count={habits?.length ?? days.length} open={open} />
      <Wheel load={load} words={words} turn={turn} />
      {habits ? (
        <Habits habits={habits} settings={settings} />
      ) : (
        <Rings days={days} open={open} settings={settings} picked={picked} matches={matches} out={out} fold={fold} titleOf={titleOf} onHover={onHover} />
      )}
      <Marks words={words} settings={settings} days={days} habits={habits} open={open} width={range[1] - range[0]} length={length} />
      <div className="dial-centre">{children}</div>
      {/* Turning it with the keys is the same as dragging it. */}
      <div
        className="dial-wheel"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={1}
        aria-valuemax={length}
        aria-valuenow={Math.min(length, Math.max(1, Math.floor(middle) - first + 1))}
        aria-valuetext={valueText}
        onKeyDown={keys}
      />
    </div>
  );
}

/** The night sky behind everything, and the 24 hours around it. */
function Face({ settings, count, open }: { settings: Settings; count: number; open: number }) {
  const { from, until, pause } = settings;
  const shapes = useMemo(() => {
    const sweep = sweepOf({ from, until });
    const windows = windowsOf({ from, until, pause } as Settings);
    const window = (side: "above" | "below") => windows.map(([a, b]) => block(radius.rings, radius.ringsEnd, sweep(a), sweep(b), side)).join("");
    return { above: window("above"), below: window("below"), rim: rim(sweep) };
  }, [from, until, pause]);
  const half = `M${-radius.edge} 0A${radius.edge} ${radius.edge} 0 0 0 ${radius.edge} 0Z`;
  return (
    <svg className="dial-face" viewBox={view} aria-hidden="true">
      <circle r={radius.edge} fill={night.above} />
      <path d={half} fill={night.below} />
      <path d={shapes.above} className="dial-work" />
      <path d={shapes.below} className="dial-work under" />
      {Array.from({ length: count - 1 }, (_, index) => (
        <path key={ringOf(index + 1, count, open)[1]} d={curve(ringOf(index + 1, count, open)[1], 0, 180)} className="dial-track" />
      ))}
      {shapes.rim.above.map(({ hour, d }) => (
        <path key={hour} d={d} fill={sky[hour]} />
      ))}
      {shapes.rim.below.map(({ hour, d }) => (
        <path key={hour} d={d} stroke={lit[hour]} className="dial-rim-line" />
      ))}
    </svg>
  );
}

/** The year as a ring of rays. It turns as one piece. */
function Wheel({ load, words, turn }: { load: Load; words: Words; turn: number }) {
  const { colours, stubs } = useMemo(() => rays(load), [load]);
  const year = yearOf(load.days[0].day);
  const first = dayOf(year, 0, 1);
  // The drawing is square and turns, so its corners stick out. The box around it keeps them off the page.
  return (
    <div className="dial-turning">
      <svg className="dial-year" viewBox={view} aria-hidden="true" style={{ "--turn": `${turn.toFixed(2)}deg` } as CSSProperties}>
        <circle r={(radius.rays + radius.edge) / 2} className="dial-grip" />
        <path d={stubs} className="dial-stub" />
        {colours.map(({ hour, d }) => (
          <path key={hour} d={d} stroke={lit[hour]} className="dial-ray" />
        ))}
        {Array.from({ length: 12 }, (_, month) => {
          const start = dayOf(year, month, 1);
          const end = dayOf(year, month + 1, 1);
          return (
            <text key={start} y={-radius.months} transform={`rotate(${((((start + end) / 2 - first) / load.days.length) * 360).toFixed(2)})`}>
              {words.month(month, "short")}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

/** The place of a meeting that is not there. */
const outline = ([from, until]: Span, [inner, outer]: Ring, sweep: Sweep) => block(inner + 3, outer - 3, sweep(from) + 0.3, Math.max(sweep(until) - 0.3, sweep(from) + 0.8));

/** The meetings of each day above the line, and its free pieces below. */
function Rings({ days, open, settings, picked, matches, out, fold, titleOf, onHover }: Pick<DialProps, "days" | "settings" | "picked" | "matches" | "out" | "titleOf" | "onHover"> & { open: number; fold: { key: string; by: number } | null }) {
  const { from, until } = settings;
  const sweep = useMemo(() => sweepOf({ from, until }), [from, until]);
  const shapes = useMemo(() => {
    const whole = new Paint();
    const crumbs = new Paint();
    const series = new Map<string, { entry: Entry; day: number; ring: Ring }[]>();
    /** Meetings on a day off that is left out. */
    const missed: string[] = [];
    days.forEach((day, index) => {
      const ring = ringOf(index, days.length, open);
      const lines = linesFor(ring);
      for (const piece of day.after.pieces) light(whole, piece, ring, sweep, lines);
      for (const piece of day.after.crumbs) light(crumbs, piece, ring, sweep, 1);
      if (!day.counts) missed.push(...day.entries.map(({ now }) => outline(now, ring, sweep)));
      for (const entry of day.counts ? [...day.entries].sort((a, b) => byStart(a.now, b.now)) : []) {
        const list = series.get(entry.placed.key) ?? [];
        list.push({ entry, day: day.day, ring });
        series.set(entry.placed.key, list);
      }
    });
    return { whole: whole.done(), crumbs: crumbs.done(), missed: missed.join(""), series: [...series] };
  }, [days, open, sweep]);
  // What is only outlined carries no name: there is nothing it could stand on.
  const named = titleOf && days[open]?.counts ? days[open] : undefined;
  return (
    <svg className="dial-rings" viewBox={view} aria-hidden="true">
      <g className="dial-light">
        {shapes.crumbs.map(({ hour, d }) => (
          <path key={hour} d={d} stroke={lit[hour]} className="crumb" />
        ))}
        {shapes.whole.map(({ hour, d }) => (
          <path key={hour} d={d} stroke={lit[hour]} />
        ))}
      </g>
      {shapes.missed ? <path className="dial-ghost" d={shapes.missed} /> : null}
      {shapes.series.map(([key, list]) => {
        const gone = out.has(key);
        const by = fold?.key === key ? fold.by : gone ? -1 : 1;
        const faded = (picked && picked !== key) || (matches && !matches(key));
        return (
          <g key={key} className="dial-series" data-series={key} data-faded={faded ? "" : undefined} data-picked={picked === key ? "" : undefined} data-out={gone ? "" : undefined}>
            {gone || fold?.key === key ? <path className="dial-ghost" d={list.map(({ entry, ring }) => outline(entry.now, ring, sweep)).join("")} /> : null}
            <g className="dial-fold" style={{ transform: `scaleY(${by.toFixed(3)})` }}>
              {list.map(({ entry, day, ring }) => {
                // Taken out, the whole block lies below the line. Shortened, only the end of it does.
                const stands = gone ? entry.now : entry.after;
                const cut = gone ? [] : without([entry.now], entry.after ? [entry.after] : []);
                return (
                  <g key={`${day}/${entry.now[0]}/${entry.placed.turn}`} onPointerEnter={() => onHover?.({ key, entry, day })} onPointerLeave={() => onHover?.(null)}>
                    {stands ? solid(stands, ring, sweep).map(({ hour, d }) => <path key={hour} d={d} fill={sky[hour]} stroke={isNight(hour) ? lit[hour] : undefined} className="dial-block" />) : null}
                    {cut.flatMap((span) => solid(span, ring, sweep, "below").map(({ hour, d }) => <path key={`cut${hour}`} d={d} fill={sky[hour]} stroke={isNight(hour) ? lit[hour] : undefined} className="dial-block" />))}
                    {cut.map((span) => (
                      <path key={span[0]} className="dial-ghost" d={outline(span, ring, sweep)} />
                    ))}
                  </g>
                );
              })}
            </g>
          </g>
        );
      })}
      {named && titleOf ? named.entries.map((entry) => (entry.after ? <Name key={`${entry.placed.key}/${entry.now[0]}`} title={titleOf(entry)} span={entry.after} ring={ringOf(open, days.length, open)} sweep={sweep} /> : null)) : null}
    </svg>
  );
}

/** A title on its block, set once for each size of dial. The style sheet shows the one that fits. */
function Name({ title, span, ring, sweep }: { title: string; span: Span; ring: Ring; sweep: Sweep }) {
  const id = useId();
  const [inner, outer] = ring;
  const [a, b] = [sweep(span[0]) + 0.35, sweep(span[1]) - 0.35];
  const middle = (a + b) / 2;
  // Before noon a turned title reads inwards, after noon outwards, so it never stands on its head.
  const early = middle < 90;
  return (["roomy", "tight", "tiny"] as const).map((room) => {
    const placed = place(title, [a, b], ring, room);
    if (!placed) return null;
    const { size: letters, step, turned, lines } = placed;
    return (
      <g key={room} className={`dial-name ${room}`} style={{ fontSize: letters }} transform={turned ? `rotate(${(early ? middle : middle - 180).toFixed(2)})` : undefined}>
        {lines.map((line, index) => {
          if (turned)
            return (
              <text key={`${index} ${line}`} x={early ? 8 - outer : inner + 8} y={((index - (lines.length - 1) / 2) * step + letters * 0.34).toFixed(1)}>
                {line}
              </text>
            );
          const path = `${id}${room}${index}`;
          return (
            <g key={`${index} ${line}`}>
              <path id={path} d={curve(feetOf(outer, letters, index), a + 1.3, Math.min(179, b + 20))} fill="none" />
              <text>
                <textPath href={`#${path}`}>{line}</textPath>
              </text>
            </g>
          );
        })}
      </g>
    );
  });
}

function Habits({ habits, settings }: { habits: readonly Habit[]; settings: Settings }) {
  const { from, until } = settings;
  const shapes = useMemo(() => {
    const sweep = sweepOf({ from, until });
    return habits.map((habit, index) => ({ weekday: habit.weekday, ...habitShapes(habit, ringOf(index, habits.length), sweep) }));
  }, [habits, from, until]);
  return (
    <svg className="dial-rings" viewBox={view} aria-hidden="true">
      {shapes.map(({ weekday, above, below }) => (
        <g key={weekday}>
          {above.map(({ hour, d }) => (
            <path key={hour} d={d} fill={sky[hour]} stroke={isNight(hour) ? lit[hour] : undefined} className="dial-block" />
          ))}
          <g className="dial-light">
            {below.map(({ hour, d }) => (
              <path key={hour} d={d} stroke={lit[hour]} />
            ))}
          </g>
        </g>
      ))}
    </svg>
  );
}

/** The line, the names of the days on it, the hours, and the mark that points at the week. */
function Marks({ words, settings, days, habits, open, width, length }: Pick<DialProps, "words" | "settings" | "days" | "habits"> & { open: number; width: number; length: number }) {
  const sweep = sweepOf(settings);
  const count = habits?.length ?? days.length;
  const half = (width / length) * 180;
  const around = (r: number) => `M${-r} 0A${r} ${r} 0 1 1 ${r} 0A${r} ${r} 0 1 1 ${-r} 0Z`;
  const edges = [radius.rays - 9, radius.raysEnd + 4] as const;
  const frame = width < length ? block(...edges, 90 - half, 90 + half) : edges.map(around).join("");
  const now = useNow();
  const today = now && !habits ? days.findIndex(({ day }) => day === now.day) : -1;
  const hand = (from: number, until: number) => (now ? `M${point(from, sweep(now.minute))}L${point(until, sweep(now.minute))}` : "");
  return (
    <svg className="dial-marks" viewBox={view} aria-hidden="true">
      <path d={`M${-radius.edge} 0H${radius.edge}`} className="dial-line" />
      <path d={frame} className="dial-frame" />
      {figures.map((hour) => {
        const angle = sweep(hour * 60);
        const [x, y] = point((radius.rim + radius.rimEnd) / 2, angle).split(" ");
        return angle > 3 && angle < 177 ? (
          <text key={hour} className={hour > 20 ? "dial-hour late" : "dial-hour"} transform={`translate(${x} ${y}) rotate(${(angle - 90).toFixed(1)})`} dy="0.33em">
            {words.number(hour)}
          </text>
        ) : null;
      })}
      {now ? (
        <>
          <path d={hand(radius.rim - 3, radius.rimEnd + 3)} className="dial-now edge" />
          <path d={hand(radius.rim - 2, radius.rimEnd + 8)} className="dial-now" />
          <circle r={7} transform={`translate(${point(radius.rimEnd + 9, sweep(now.minute))})`} className="dial-now head" />
          {today >= 0 ? <path d={hand(...ringOf(today, count, open))} className="dial-now" /> : null}
        </>
      ) : null}
      {Array.from({ length: count }, (_, index) => {
        const [inner, outer] = ringOf(index, count, open);
        const x = (inner + outer) / 2;
        const weekday = habits ? habits[index].weekday : weekdayOf(days[index].day);
        // Beside the open day there is no room for names.
        if (open >= 0 && open !== index) return null;
        const short = words.weekday(weekday, "short");
        const many = count > 5 && open < 0;
        return (
          <g key={weekday} className="dial-day" data-many={many ? "" : undefined}>
            <text x={-x} y={-9} className="roomy">
              {short.length <= 4 && !many ? short : words.weekday(weekday, "narrow")}
            </text>
            <text x={-x} y={-9} className="tight">
              {words.weekday(weekday, "narrow")}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
