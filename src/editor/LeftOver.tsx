"use client";
// Below the line. On the left what is free: how long a piece has to be, how
// many blocks still fit, and how that goes on over the year. On the right what
// would come back if meetings were shorter, rarer or gone.
import { X } from "lucide-react";
import { useMemo } from "react";
import { t } from "@/i18n";
import { asItIs, type Change, keyOf } from "@/time/calendar";
import { rangeOf } from "@/time/clock";
import { blocksIn } from "@/time/pieces";
import { NumberSlider } from "@/ui/NumberSlider";
import { Pop } from "@/ui/Pop";
import { type Desk, withChange, withSettings } from "./desk";
import { changeNames } from "./Meetings";
import type { Scene } from "./scene";
import { Weeks } from "./Weeks";

/** The blocks people plan with, in minutes. */
const sizes = [60, 90, 120] as const;

export type LeftOverProps = {
  scene: Scene;
  onDesk: (change: (desk: Desk) => Desk, label?: string) => void;
  onDay: (day: number) => void;
};

export function LeftOver({ scene, onDesk, onDay }: LeftOverProps) {
  const { words, desk, period, findings } = scene;
  const { days, totals, weeks, range, changed } = findings;
  const { settings, whatIf } = desk;
  const { now, after } = totals;

  const blocks = useMemo(() => {
    const free = days.flatMap((day) => [...day.after.pieces, ...day.after.crumbs]);
    return sizes.map((size) => ({ size, count: blocksIn(free, size) }));
  }, [days]);

  const longest = words.duration(after.longest);
  const hours = words.hoursText(after.whole);
  const summary = !after.pieces
    ? t("Nothing in one piece")
    : changed
      ? t("{hours} instead of {before}, the longest piece {longest}", { hours, before: words.hoursText(now.whole), longest })
      : words.count(after.pieces, "{hours} in {count} piece of {longest}", "{hours} in {count} pieces, the longest {longest}", { hours, longest });

  return (
    <section className="pane left-pane" aria-labelledby="left-over">
      <header>
        <h2 id="left-over">Left over</h2>
        <p translate="no">{summary}</p>
        <Pop className="plain" title="How this is calculated" label="How this is calculated">
          <h2>How this is calculated</h2>
          <div className="how">
            <p>Only working hours on working days count. When meetings overlap, the time they share counts once.</p>
            <p>A free stretch counts when it is at least as long as you say. Then all of it counts.</p>
            <p>A meeting breaks up as many hours as would come back in one piece if it did not exist: its own time, and the gaps around it that are too short to use.</p>
            <p>Meetings are never made shorter than five minutes.</p>
          </div>
        </Pop>
      </header>
      <div className="scroll left">
        <div className="left-free">
          <NumberSlider label="One piece has at least" unit="minutes" value={settings.least} min={30} max={240} step={15} onChange={(least) => onDesk((before) => withSettings(before, { least }), "least")} />
          <fieldset className="blocks">
            <legend>Blocks that still fit</legend>
            {blocks.map(({ size, count }) => (
              <button key={size} type="button" translate="no" aria-pressed={settings.least === size} onClick={() => onDesk((before) => withSettings(before, { least: size }))}>
                <b>{words.number(count)}</b> {"\u00d7"} {words.hoursText(size)}
              </button>
            ))}
          </fieldset>
          <Weeks words={words} weeks={weeks} range={range} onWeek={(monday) => onDay(Math.max(rangeOf({ kind: "year", day: period.day })[0], monday))} />
        </div>
        <div className="left-if">
          <NumberSlider label="End every meeting earlier by" unit="minutes" value={whatIf.cut} min={0} max={45} step={5} onChange={(cut) => onDesk((before) => ({ ...before, whatIf: { ...before.whatIf, cut } }), "cut")} />
          {changed ? <Changes scene={scene} onDesk={onDesk} /> : <Breakers scene={scene} onDesk={onDesk} />}
        </div>
      </div>
    </section>
  );
}

type Part = Pick<LeftOverProps, "scene" | "onDesk">;

/** What the changes are worth in a year, and a way back from each of them. */
function Changes({ scene: { words, desk, findings, titleOf }, onDesk }: Part) {
  const { now, after } = findings.ofYear;
  // A changed meeting may not take place in this period, so its name comes from the calendars.
  const names = useMemo(() => new Map(desk.calendars.flatMap(({ meetings }) => meetings.map((one) => [keyOf(one.title), one] as const))), [desk.calendars]);
  return (
    <div className="changes">
      <p className="back" role="status" translate="no">
        <strong>{t("{hours} a year come back", { hours: words.hoursText(now.busy - after.busy) })}</strong> <span>{t("and {hours} more stay in one piece.", { hours: words.hoursText(after.whole - now.whole) })}</span>
      </p>
      <ul>
        {[...desk.whatIf.changes].map(([key, what]) => {
          const name = titleOf({ ...(names.get(key) ?? { title: key }), key });
          return (
            <li key={key}>
              <b data-user-content="">{name}</b> <span>{changeNames[what]}</span>
              <button type="button" className="round" aria-label={t("Put {name} back", { name })} title={t("Put {name} back", { name })} onClick={() => onDesk((before) => withChange(before, key, null))}>
                <X size={17} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" className="plain" onClick={() => onDesk((before) => ({ ...before, whatIf: asItIs }))}>
        Put everything back
      </button>
    </div>
  );
}

/** The meetings that cost the most free time, which is not the same as the longest ones. */
function Breakers({ scene: { words, findings, titleOf }, onDesk }: Part) {
  const list = useMemo(
    () =>
      findings.series
        .filter(({ breaks }) => breaks > 0)
        .sort((a, b) => b.breaks - a.breaks)
        .slice(0, 4),
    [findings.series],
  );
  const change = (key: string, what: Change) => onDesk((before) => withChange(before, key, what));
  if (!list.length) return null;
  return (
    <div className="breakers">
      <h3>These break up the most</h3>
      <ul>
        {list.map((one) => (
          <li key={one.key}>
            <b data-user-content="">{titleOf(one)}</b>
            <span translate="no">{words.hoursText(one.breaks)}</span>
            <button type="button" className="plain" translate="no" onClick={() => change(one.key, "out")}>
              <span>{t("Take out")}</span> <span className="sr">{titleOf(one)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
