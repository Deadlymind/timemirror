"use client";
// What counts: which calendars, which hours, which days. On a wide screen each
// has its own sheet, on a phone they stand below each other in one.
import { Trash2 } from "lucide-react";
import { useId } from "react";
import { t } from "@/i18n";
import type { Calendar, Settings } from "@/time/calendar";
import { currencies } from "@/time/money";
import { NumberField } from "@/ui/NumberSlider";
import { called, type Words } from "@/words";

const halves = Array.from({ length: 49 }, (_, index) => index * 30);

export type CalendarsProps = {
  words: Words;
  calendars: readonly Calendar[];
  sample: boolean;
  onCalendars: (calendars: readonly Calendar[]) => void;
  onOpen: () => void;
  onSample: () => void;
};

export function Calendars({ words, calendars, sample, onCalendars, onOpen, onSample }: CalendarsProps) {
  return (
    <div className="stack">
      {sample ? <p>This is the made-up year of somebody who works for an umbrella maker. Your own calendar takes its place as soon as you open it.</p> : null}
      <ul className="calendars">
        {calendars.map((calendar) => (
          <li key={calendar.id}>
            <label>
              <input type="checkbox" checked={calendar.on} onChange={() => onCalendars(calendars.map((one) => (one === calendar ? { ...one, on: !one.on } : one)))} />
              <span>
                <b data-user-content="">{called(calendar)}</b>
                <small translate="no">
                  {words.count(calendar.meetings.length, "{count} timed event", "{count} timed events")}
                  {calendar.skipped ? `, ${words.count(calendar.skipped, "{count} entry skipped", "{count} entries skipped")}` : ""}
                  {calendar.through ? `, ${t("repeats through {year}", { year: words.year(calendar.through) })}` : ""}
                </small>
              </span>
            </label>
            {calendars.length > 1 ? (
              <button type="button" className="round" aria-label={t("Remove {name}", { name: called(calendar) })} onClick={() => onCalendars(calendars.filter((one) => one !== calendar))}>
                <Trash2 size={18} strokeWidth={2} aria-hidden="true" />
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      <div className="row">
        <button type="button" className="btn" onClick={onOpen}>
          {sample ? "Open calendar" : "Add a calendar"}
        </button>
        {sample ? null : (
          <button type="button" className="plain" onClick={onSample}>
            Open the sample
          </button>
        )}
      </div>
    </div>
  );
}

export type HoursProps = {
  words: Words;
  settings: Settings;
  /** Days off in the year on screen. */
  daysOff: number;
  rate: number;
  currency: string;
  onSettings: (part: Partial<Settings>) => void;
  onRate: (rate: number) => void;
  onCurrency: (currency: string) => void;
};

export function Hours({ words, settings, daysOff, rate, currency, onSettings, onRate, onCurrency }: HoursProps) {
  // This stands on the page twice, in the sheet and among the panels of a phone.
  const id = useId();
  const { from, until, pause, weekdays, leaveOut } = settings;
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
            {[660, 690, 720, 750, 780, 810].flatMap((start) =>
              [30, 60].map((length) => (
                <option key={`${start}-${length}`} value={`${start}-${start + length}`} translate="no">
                  {words.time(start)}
                  {"\u2013"}
                  {words.time(start + length)}
                </option>
              )),
            )}
          </select>
        </label>
      </div>
      <fieldset className="weekdays">
        <legend>Working days</legend>
        <div>
          {[0, 1, 2, 3, 4, 5, 6].map((weekday) => {
            const on = weekdays.includes(weekday);
            return (
              <button
                key={weekday}
                type="button"
                translate="no"
                aria-pressed={on}
                aria-label={words.weekday(weekday)}
                // One day has to stay, or there is nothing to measure.
                disabled={on && weekdays.length === 1}
                title={on && weekdays.length === 1 ? t("One working day has to stay.") : undefined}
                onClick={() => onSettings({ weekdays: on ? weekdays.filter((one) => one !== weekday) : [...weekdays, weekday].sort((a, b) => a - b) })}
              >
                {words.weekday(weekday, "short")}
              </button>
            );
          })}
        </div>
      </fieldset>
      <label className="check">
        <input type="checkbox" checked={leaveOut} onChange={() => onSettings({ leaveOut: !leaveOut })} />
        <span>
          Leave out days off
          <small translate="no">{words.count(daysOff, "{count} day in this year is marked as busy from morning to night", "{count} days in this year are marked as busy from morning to night")}</small>
        </span>
      </label>
      <div className="money">
        <label htmlFor={`${id}-rate`}>One hour of one person costs</label>
        <div className="row">
          <NumberField id={`${id}-rate`} label="Cost of an hour" value={rate} min={0} max={100_000} onChange={onRate} />
          <select aria-label="Currency" translate="no" value={currency} onChange={(event) => onCurrency(event.currentTarget.value)}>
            {currencies.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </div>
        <small>Zero hides all costs.</small>
      </div>
    </div>
  );
}
