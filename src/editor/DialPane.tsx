"use client";
// The chosen days on the dial, large. A meeting can be dragged over the line here.
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { type CSSProperties, useState } from "react";
import { Dial, type Hover } from "@/dial/Dial";
import { t } from "@/i18n";
import { mondayOf, monthOf, step, weekdayOf, weekOf, yearOf } from "@/time/clock";
import { weight } from "@/words";
import type { Scene } from "./scene";

export type DialPaneProps = {
  scene: Scene;
  /** A row of the list under the pointer. */
  pointed: string | null;
  onDay: (day: number) => void;
  onPick: (key: string | null) => void;
  onOut: (key: string, out: boolean) => void;
};

export function DialPane({ scene, pointed, onDay, onPick, onOut }: DialPaneProps) {
  const { words, desk, period, findings, name, hidden, titleOf, out, picked } = scene;
  const { rings, typical, load, range, matches, totals, series, changed } = findings;
  const [hover, setHover] = useState<Hover | null>(null);
  const single = period.kind === "day";
  const heading = { year: words.year(yearOf(period.day)), month: words.month(monthOf(period.day)), week: t("Week {number}", { number: words.number(weekOf(period.day)) }), day: words.weekday(weekdayOf(period.day)) }[period.kind];
  const chosen = picked ? series.find(({ key }) => key === picked) : undefined;
  const { busy, whole } = totals.after;
  // Figures lean as soon as they show something that has not happened.
  const set = (minutes: number): CSSProperties => ({ fontWeight: weight(minutes / Math.max(1, totals.capacity)), fontVariationSettings: changed ? '"slnt" -12' : undefined });
  const unit = words.hours(0).unit;
  return (
    <section className="dial-pane" aria-label="The dial">
      <div className="corner start" translate="no">
        <strong>{heading}</strong>
        <span>{typical ? t("A typical week") : words.range(range, "short")}</span>
      </div>
      <div className="corner end">
        <button type="button" className="round" aria-label="Back" onClick={() => onDay(step(period, -1).day)}>
          <ChevronLeft size={26} strokeWidth={2} aria-hidden="true" />
        </button>
        <button type="button" className="round" aria-label="Forward" onClick={() => onDay(step(period, 1).day)}>
          <ChevronRight size={26} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
      <Dial
        words={words}
        settings={desk.settings}
        days={rings}
        habits={typical}
        open={single ? rings.findIndex(({ day }) => day === period.day) : -1}
        load={load}
        range={range}
        picked={hover?.key ?? pointed ?? picked}
        matches={matches}
        out={out}
        titleOf={single ? ({ placed }) => titleOf({ ...placed.meeting, key: placed.key }) : undefined}
        label={name}
        valueText={`${name}: ${t("{busy} in meetings, {whole} left in one piece", { busy: words.hoursText(busy), whole: words.hoursText(whole) })}`}
        onTurn={(day) => onDay(period.kind === "week" ? mondayOf(day) : day)}
        onHover={setHover}
        onPick={(key) => onPick(picked === key ? null : key)}
        onFold={onOut}
      >
        {hover ? (
          <>
            <p>
              <span className="says name">{titleOf({ ...hover.entry.placed.meeting, key: hover.key })}</span>
            </p>
            <p>
              <span className="says">
                {words.weekday(weekdayOf(hover.day), "short")} {words.time(hover.entry.now[0])}
                {"\u2013"}
                {words.time(hover.entry.now[1])}
              </span>
              {hover.entry.placed.meeting.organiser && !hidden ? <span className="says quiet">{hover.entry.placed.meeting.organiser}</span> : null}
            </p>
          </>
        ) : (
          <>
            <p>
              <span className="says">{t("in meetings")}</span>
              <span className="figure" style={set(busy)}>
                {words.hours(busy).value}
                <small>{unit}</small>
              </span>
            </p>
            <p>
              <span className="figure" style={set(whole)}>
                {words.hours(whole).value}
                <small>{unit}</small>
              </span>
              <span className="says">{t("left in one piece")}</span>
            </p>
          </>
        )}
      </Dial>
      {chosen ? (
        <div className="chosen">
          <b data-user-content="">{titleOf(chosen)}</b>
          <span translate="no">
            {words.count(chosen.times, "{count} time", "{count} times")}, {words.hoursText(chosen.minutes)}
          </span>
          <button type="button" className="btn" onClick={() => onOut(chosen.key, !out.has(chosen.key))}>
            {out.has(chosen.key) ? "Put back" : "Take out"}
          </button>
          <button type="button" className="round" aria-label="Close" onClick={() => onPick(null)}>
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </section>
  );
}
