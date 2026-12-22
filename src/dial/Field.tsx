"use client";
// A year as a field of thin columns, one for each day. It shows where the
// heavy weeks are, and picking a day is how one gets there.
import { type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, useMemo, useState } from "react";
import { dayOf, type Range, yearOf } from "../time/clock";
import type { Words } from "../words";
import { columns, type Load } from "./figure";
import { lit } from "./sky";
import "./dial.css";

/** Minutes that fit above and below the line. */
const room = { above: 480, below: 500 };

type Part = { months: number[]; from: number; days: Load["days"] };

type FieldProps = {
  words: Words;
  load: Load;
  /** Days that are marked, for example the chosen week. */
  chosen?: Range;
  /** The day the keys move. */
  day: number;
  label: string;
  /** Said for a day by a screen reader. */
  textOf: (day: number) => string;
  onPick: (day: number) => void;
  /** The day under the pointer, or null once it leaves. */
  onPoint?: (day: number | null) => void;
  /** Turns the names of the months into buttons. */
  onMonth?: (day: number) => void;
  monthLabel?: (day: number) => string;
  className?: string;
  children?: ReactNode;
};

export function Field({ words, load, chosen, day, label, textOf, onPick, onPoint, onMonth, monthLabel, className = "", children }: FieldProps) {
  const [cursor, setCursor] = useState<number | null>(null);
  const first = load.days[0].day;
  const last = first + load.days.length - 1;
  const year = yearOf(first);
  // In quarters, so that a narrow screen can stack them.
  const parts = useMemo(
    () =>
      [0, 3, 6, 9].map((month): Part => {
        const [from, until] = [dayOf(year, month, 1), dayOf(year, month + 3, 1)];
        return { months: [month, month + 1, month + 2], from, days: load.days.slice(from - first, until - first) };
      }),
    [load, year, first],
  );

  const under = (event: PointerEvent<HTMLDivElement>): number | null => {
    const part = (event.target as Element).closest<HTMLElement>("[data-from]");
    if (!part) return null;
    const box = part.getBoundingClientRect();
    const count = Number(part.dataset.days);
    return Number(part.dataset.from) + Math.min(count - 1, Math.max(0, Math.floor(((event.clientX - box.left) / box.width) * count)));
  };
  const point = (event: PointerEvent<HTMLDivElement>) => {
    const next = under(event);
    setCursor(next);
    onPoint?.(next);
    if (next !== null && event.buttons === 1 && next !== day) onPick(next);
  };

  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: 7, ArrowDown: -7, PageUp: 28, PageDown: -28 }[event.key];
    const next = event.key === "Home" ? first : event.key === "End" ? last : step ? day + step : undefined;
    if (next === undefined) return;
    event.preventDefault();
    onPick(Math.min(last, Math.max(first, next)));
  };

  return (
    <div
      className={`field ${className}`}
      dir="ltr"
      style={{ "--quarters": parts.map(({ days }) => `${days.length}fr`).join(" ") } as CSSProperties}
      onPointerDown={(event) => {
        const next = under(event);
        if (next !== null && event.button === 0) onPick(next);
      }}
      onPointerMove={point}
      onPointerLeave={() => {
        setCursor(null);
        onPoint?.(null);
      }}
    >
      {parts.map((part) => (
        <Quarter key={part.from} part={part} words={words} chosen={chosen} cursor={cursor} onMonth={onMonth} monthLabel={monthLabel} year={year} />
      ))}
      {/* The same with the keys. It lies over the columns, so the focus ring is around all of them. */}
      <div
        className="field-keys"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={1}
        aria-valuemax={load.days.length}
        aria-valuenow={Math.min(load.days.length, Math.max(1, day - first + 1))}
        aria-valuetext={textOf(day)}
        onKeyDown={keys}
      />
      {children}
    </div>
  );
}

function Quarter({ part, words, chosen, cursor, onMonth, monthLabel, year }: { part: Part; year: number; cursor: number | null } & Pick<FieldProps, "words" | "chosen" | "onMonth" | "monthLabel">) {
  const { from, days, months } = part;
  const shapes = useMemo(() => columns(days), [days]);
  const count = days.length;
  const until = from + count;
  const share = (days: number) => `${(Math.max(0, days) / count) * 100}%`;
  return (
    <div className="field-part" data-from={from} data-days={count}>
      <svg viewBox={`0 ${-room.above} ${count} ${room.above + room.below}`} preserveAspectRatio="none" aria-hidden="true">
        {shapes.above.map(({ hour, d }) => (
          <path key={hour} d={d} fill={lit[hour]} />
        ))}
        <g className="field-thin">
          {shapes.below.map(({ hour, d }) => (
            <path key={hour} d={d} stroke={lit[hour]} />
          ))}
        </g>
        <path className="field-line" d={`M0 0H${count}`} />
      </svg>
      {/* A period that goes on in the next quarter stays open at that side. */}
      {chosen && chosen[0] < until && chosen[1] > from ? (
        <span className="field-chosen" data-before={chosen[0] < from ? "" : undefined} data-after={chosen[1] > until ? "" : undefined} style={{ left: share(chosen[0] - from), right: share(until - chosen[1]) }} />
      ) : null}
      {cursor !== null && cursor >= from && cursor < until ? <span className="field-cursor" style={{ left: `${((cursor - from + 0.5) / count) * 100}%` }} /> : null}
      <div className="field-months" style={{ gridTemplateColumns: months.map((month) => `${dayOf(year, month + 1, 1) - dayOf(year, month, 1)}fr`).join(" ") }}>
        {months.map((month) => {
          const start = dayOf(year, month, 1);
          return onMonth ? (
            <button key={month} type="button" tabIndex={-1} translate="no" title={monthLabel?.(start)} onPointerDown={(event) => event.stopPropagation()} onClick={() => onMonth(start)}>
              <span className="long">{words.month(month, "short")}</span>
              <span className="initial" aria-hidden="true">
                {words.month(month, "narrow")}
              </span>
            </button>
          ) : (
            <span key={month} translate="no">
              {words.month(month, "short")}
            </span>
          );
        })}
      </div>
    </div>
  );
}
