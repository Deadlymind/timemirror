"use client";
// What counts: which calendars, which hours, which days. On a wide screen each
// has its own sheet, on a phone they stand below each other in one.
import { Trash2 } from "lucide-react";
import { t } from "@/i18n";
import { type Calendar, type Settings, windowsOf } from "@/time/calendar";
import { weekdaysFrom } from "@/time/clock";
import type { Span } from "@/time/pieces";
import { called, type Words } from "@/words";
import { contentsOf, warningsOf } from "./notes";
import { Price, type Pricing } from "./Price";

const halves = Array.from({ length: 49 }, (_, index) => index * 30);

type CalendarsProps = {
  words: Words;
  calendars: readonly Calendar[];
  sample: boolean;
  onSwitch: (calendar: Calendar) => void;
  onRemove: (calendar: Calendar) => void;
  onOpen: () => void;
  /** Shows the sample, or the calendar of the visitor again. Missing when there is only the sample. */
  onSample?: () => void;
};

export function Calendars({ words, calendars, sample, onSwitch, onRemove, onOpen, onSample }: CalendarsProps) {
  return (
    <div className="stack">
      {sample ? <p>This is the made-up year of somebody who works for an umbrella maker. Your own calendar takes its place as soon as you open it.</p> : null}
      <ul className="calendars">
        {calendars.map((calendar) => (
          <li key={calendar.id}>
            <label>
              <input type="checkbox" checked={calendar.on} onChange={() => onSwitch(calendar)} />
              <span>
                <b data-user-content="">{called(calendar)}</b>
                <small translate="no">{contentsOf(words, calendar)}</small>
                {warningsOf(calendar).map((warning) => (
                  <small key={warning} data-user-content="">
                    {warning}
                  </small>
                ))}
              </span>
            </label>
            {sample ? null : (
              <button type="button" className="round" aria-label={t("Remove {name}", { name: called(calendar) })} onClick={() => onRemove(calendar)}>
                <Trash2 size={18} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className="row">
        <button type="button" className="btn" onClick={onOpen}>
          {sample ? "Open calendar" : "Add a calendar"}
        </button>
        {onSample ? (
          <button type="button" className="plain" onClick={onSample}>
            {sample ? "Back to your calendar" : "Open the sample"}
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** Breaks in the middle of the working hours, and the one that is set. */
function breaksIn({ from, until, pause }: Settings): Span[] {
  const edge = (until - from) / 4;
  const breaks = halves.flatMap((start) => [30, 60].map((length): Span => [start, start + length])).filter(([a, b]) => a >= from + edge && b <= until - edge);
  if (pause && !breaks.some(([a, b]) => a === pause[0] && b === pause[1])) breaks.push(pause);
  return breaks.filter((one) => windowsOf({ from, until, pause: one }).length > 0).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

type HoursProps = {
  words: Words;
  settings: Settings;
  /** Days off in the year on screen. */
  daysOff: number;
  price: Pricing;
  onSettings: (part: Partial<Settings>) => void;
};

export function Hours({ words, settings, daysOff, price, onSettings }: HoursProps) {
  const { from, until, pause, weekdays, weekStart, leaveOut } = settings;
  const times = (list: readonly number[]) =>
    list.map((minutes) => (
      <option key={minutes} value={minutes} translate="no">
        {words.time(minutes)}
      </option>
    ));
  return (
    <div className="stack">
      <div className="fields">
        <label>
          <span>Start</span>
          <select value={from} onChange={(event) => onSettings({ from: Number(event.currentTarget.value) })}>
            {times(halves.filter((minutes) => minutes < until))}
          </select>
        </label>
        <label>
          <span>End</span>
          <select value={until} onChange={(event) => onSettings({ until: Number(event.currentTarget.value) })}>
            {times(halves.filter((minutes) => minutes > from))}
          </select>
        </label>
        <label>
          <span>Break</span>
          <select
            value={pause ? pause.join("-") : ""}
            onChange={(event) => {
              const [a, b] = event.currentTarget.value.split("-").map(Number);
              onSettings({ pause: b ? [a, b] : null });
            }}
          >
            <option value="">No break</option>
            {breaksIn(settings).map(([a, b]) => (
              <option key={`${a}-${b}`} value={`${a}-${b}`} translate="no">
                {words.time(a)}
                {"\u2013"}
                {words.time(b)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <fieldset className="weekdays">
        <legend>Working days</legend>
        <div>
          {weekdaysFrom(weekStart).map((weekday) => {
            const on = weekdays.includes(weekday);
            // One day has to stay, or there is nothing to measure.
            const last = on && weekdays.length === 1;
            return (
              <button
                key={weekday}
                type="button"
                translate="no"
                aria-pressed={on}
                disabled={last}
                title={last ? t("One working day has to stay.") : words.weekday(weekday)}
                onClick={() => onSettings({ weekdays: on ? weekdays.filter((one) => one !== weekday) : [...weekdays, weekday].sort((a, b) => a - b) })}
              >
                {words.weekday(weekday, "short")}
              </button>
            );
          })}
        </div>
      </fieldset>
      <div className="fields">
        <label>
          <span>First day of the week</span>
          <select value={weekStart} onChange={(event) => onSettings({ weekStart: Number(event.currentTarget.value) })}>
            {[0, 6, 5].map((weekday) => (
              <option key={weekday} value={weekday} translate="no">
                {words.weekday(weekday)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="check">
        <input type="checkbox" checked={leaveOut} onChange={() => onSettings({ leaveOut: !leaveOut })} />
        <span>
          Leave out days off
          <small translate="no">{words.count(daysOff, "{count} day in this year is marked as busy from morning to night", "{count} days in this year are marked as busy from morning to night")}</small>
        </span>
      </label>
      <Price {...price} />
    </div>
  );
}
