"use client";
// Below the line. What is free: how long a piece has to be, and how many
// blocks still fit. Beside it what would come back if meetings were shorter,
// rarer or gone.
import { X } from "lucide-react";
import { useMemo } from "react";
import { t } from "@/i18n";
import { asItIs } from "@/time/calendar";
import { blocksIn } from "@/time/pieces";
import { Gain } from "@/ui/Gain";
import { NumberSlider } from "@/ui/NumberSlider";
import { Pop } from "@/ui/Pop";
import { withChange, withSettings } from "./desk";
import { changeNames } from "./Meetings";
import type { Edit, Scene } from "./scene";
import { When } from "./When";

/** The blocks people plan with, in minutes. */
const sizes = [60, 90, 120] as const;

/** "21 h in 12 pieces, the longest 4 h", or what became of them. */
function summaryOf({ words, findings }: Scene): string {
  const { now, after } = findings.plan.totals;
  if (!after.pieces) return t("Nothing in one piece");
  const longest = words.duration(after.longest);
  const hours = words.duration(after.whole);
  if (after.whole !== now.whole) return t("{hours} instead of {before}, the longest piece {longest}", { hours, before: words.duration(now.whole), longest });
  return words.count(after.pieces, "{hours} in {count} piece of {longest}", "{hours} in {count} pieces, the longest {longest}", { hours, longest });
}

export function LeftOver({ scene, onDesk, onMove }: { scene: Scene; onDesk: Edit; onMove: (day: number) => void }) {
  const { words, desk, findings, titleOf } = scene;
  const { days, ofYear, changes, changed } = findings;
  const { settings, whatIf } = desk;

  const blocks = useMemo(() => {
    const free = days.flatMap((day) => [...day.after.pieces, ...day.after.crumbs]);
    return sizes.map((size) => ({ size, count: blocksIn(free, size) }));
  }, [days]);

  return (
    <section className="pane left-pane" aria-labelledby="left-over">
      <header>
        <h2 id="left-over">Left over</h2>
        <When scene={scene} onDay={onMove} />
        <p className="summary" translate="no" data-changed={changed ? "" : undefined}>
          {summaryOf(scene)}
        </p>
      </header>
      <div className="left">
        <div className="left-free">
          <NumberSlider label="One piece has at least" unit="minutes" value={settings.least} min={30} max={240} step={15} onChange={(least) => onDesk((before) => withSettings(before, { least }), "least")} />
          <fieldset className="blocks">
            <legend>Blocks that still fit</legend>
            {blocks.map(({ size, count }) => (
              <button key={size} type="button" translate="no" aria-pressed={settings.least === size} onClick={() => onDesk((before) => withSettings(before, { least: size }))}>
                <b>{words.number(count)}</b> {"\u00d7"} {words.duration(size)}
              </button>
            ))}
          </fieldset>
          <Pop className="plain" title="How this is calculated" label="How this is calculated">
            <h2>How this is calculated</h2>
            <div className="how">
              <p>Only working hours on working days count. When meetings overlap, the time they share counts once.</p>
              <p>A free stretch counts when it is at least as long as you say. Then all of it counts.</p>
              <p>A meeting breaks up as many hours as would come back in one piece if it did not exist: its own time, and the gaps around it that are too short to use.</p>
              <p>Meetings are never made shorter than five minutes.</p>
            </div>
          </Pop>
        </div>
        <div className="left-if">
          <NumberSlider label="End every meeting earlier by" unit="minutes" value={whatIf.cut} min={0} max={45} step={5} onChange={(cut) => onDesk((before) => ({ ...before, whatIf: { ...before.whatIf, cut } }), "cut")} />
          <div role="status">
            {changed ? (
              <Gain words={words} totals={ofYear} several={whatIf.cut > 0 || changes.length > 1} />
            ) : (
              <p className="left-hint">In the list you can also take a meeting out, halve it or hold it every other time. Here you read what a year of that is worth.</p>
            )}
          </div>
          {changed ? (
            <div className="changes">
              {changes.length ? (
                <ul>
                  {changes.map((one) => {
                    const name = titleOf(one);
                    return (
                      <li key={one.key}>
                        <b data-user-content="">{name}</b> <span>{changeNames[one.change]}</span>
                        <button type="button" className="round" aria-label={t("Put {name} back", { name })} title={t("Put {name} back", { name })} onClick={() => onDesk((before) => withChange(before, one.key, null))}>
                          <X size={17} strokeWidth={2.2} aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
              <button type="button" className="plain" onClick={() => onDesk((before) => ({ ...before, whatIf: asItIs }))}>
                Put everything back
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
