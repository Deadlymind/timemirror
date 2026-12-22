"use client";
// The chosen days on the dial, large. A meeting can be dragged over the line here.
import { X } from "lucide-react";
import { type CSSProperties, useState } from "react";
import { Dial, type Hover } from "@/dial/Dial";
import { t } from "@/i18n";
import { weekdayOf, weekStartOf, yearOf } from "@/time/clock";
import { Figure } from "@/ui/Figure";
import { weight } from "@/words";
import type { Scene } from "./scene";
import { When } from "./When";

type DialPaneProps = {
  scene: Scene;
  /** A row of the list under the pointer. */
  pointed: string | null;
  onDay: (day: number) => void;
  onPick: (key: string | null) => void;
  onOut: (key: string, out: boolean) => void;
};

export function DialPane({ scene, pointed, onDay, onPick, onOut }: DialPaneProps) {
  const { words, desk, period, findings, name, hidden, titleOf, out, picked } = scene;
  const { rings, typical, filtered, range, matches, plan, changed } = findings;
  const [hover, setHover] = useState<Hover | null>(null);
  const single = period.kind === "day";
  const chosen = picked ? plan.series.find(({ key }) => key === picked) : undefined;
  const { capacity, after } = plan.totals;
  // Figures lean as soon as they show something that has not happened.
  const set = (minutes: number): CSSProperties => ({ fontWeight: weight(minutes / Math.max(1, capacity)), fontVariationSettings: changed ? '"slnt" -12' : undefined });
  /** Weeks go by their first day, unless it still lies in the year before the one that was asked for. */
  const turn = (day: number) => {
    const start = weekStartOf(day, desk.settings.weekStart);
    onDay(period.kind === "week" && yearOf(start) === yearOf(day) ? start : day);
  };
  return (
    <section className="dial-pane" aria-label="The dial">
      <When scene={scene} onDay={onDay} />
      <Dial
        words={words}
        settings={desk.settings}
        days={rings}
        habits={typical}
        open={single ? rings.findIndex(({ day }) => day === period.day) : -1}
        load={filtered}
        range={range}
        picked={hover?.key ?? pointed ?? picked}
        matches={matches}
        out={out}
        titleOf={single ? ({ placed }) => titleOf({ ...placed.meeting, key: placed.key }) : undefined}
        label={name}
        valueText={`${name}: ${t("{busy} in meetings, {whole} left in one piece", { busy: words.duration(after.busy), whole: words.duration(after.whole) })}`}
        onTurn={turn}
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
              <Figure words={words} minutes={after.busy} style={set(after.busy)} />
            </p>
            <p>
              <Figure words={words} minutes={after.whole} style={set(after.whole)} />
              <span className="says">{t("left in one piece")}</span>
            </p>
          </>
        )}
      </Dial>
      {chosen ? (
        <div className="chosen">
          <b data-user-content="">{titleOf(chosen)}</b>
          <span translate="no">
            {words.count(chosen.now.times, "{count} time", "{count} times")}, {words.duration(chosen.now.minutes)}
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
