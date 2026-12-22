"use client";
// Below the line: what is left in one piece, and what would be left if some
// meetings were shorter, rarer or gone.
import { X } from "lucide-react";
import { useMemo } from "react";
import { t } from "@/i18n";
import type { Series, Sum, Totals, Week } from "@/time/analyse";
import type { Change, WhatIf } from "@/time/calendar";
import type { Range } from "@/time/clock";
import { NumberSlider } from "@/ui/NumberSlider";
import { shown, type Words } from "@/words";
import { changeNames } from "./Meetings";

export type LeftOverProps = {
  words: Words;
  totals: Totals;
  /** What the change is worth over the whole year. */
  ofYear: Totals;
  weeks: readonly Week[];
  range: Range;
  least: number;
  whatIf: WhatIf;
  changed: boolean;
  series: readonly Series[];
  hidden: boolean;
  onLeast: (minutes: number) => void;
  onCut: (minutes: number) => void;
  onChange: (key: string, change: Change | null) => void;
  onReset: () => void;
  onWeek: (monday: number) => void;
};

export function LeftOver({ words, totals, ofYear, weeks, range, least, whatIf, changed, series, hidden, onLeast, onCut, onChange, onReset, onWeek }: LeftOverProps) {
  const breakers = useMemo(() => [...series].filter(({ breaks }) => breaks > 0).sort((a, b) => b.breaks - a.breaks).slice(0, 4), [series]);
  const names = useMemo(() => new Map(series.map((one) => [one.key, shown(one)])), [series]);
  const back = ofYear.now.busy - ofYear.after.busy;
  const more = ofYear.after.whole - ofYear.now.whole;
  const titled = (key: string, index: number) => (hidden ? t("Meeting {number}", { number: words.number(index + 1) }) : (names.get(key) ?? key));

  const line = (label: string, pick: (sum: Sum) => string) => {
    const [before, after] = [pick(totals.now), pick(totals.after)];
    return (
      <div>
        <dt>{label}</dt>
        <dd translate="no">
          {changed && before !== after ? (
            <>
              <s>{before}</s> <em>{after}</em>
            </>
          ) : (
            <b>{after}</b>
          )}
        </dd>
      </div>
    );
  };

  return (
    <div className="left">
      <div className="left-controls">
        <NumberSlider label="One piece has at least" unit="minutes" value={least} min={30} max={240} step={15} onChange={onLeast} />
        <NumberSlider label="End every meeting earlier by" unit="minutes" value={whatIf.cut} min={0} max={45} step={5} onChange={onCut} />
      </div>
      <dl className="left-figures">
        {line("Left in one piece", ({ whole }) => words.hoursText(whole))}
        {line("Pieces", ({ pieces }) => words.number(pieces))}
        {line("Longest piece", ({ longest }) => words.duration(longest))}
        {line("In meetings", ({ busy }) => words.hoursText(busy))}
      </dl>
      <Weeks words={words} weeks={weeks} range={range} onWeek={onWeek} />
      {changed ? (
        <div className="left-changes">
          <p className="back" role="status" translate="no">
            <strong>{t("{hours} a year come back", { hours: words.hoursText(back) })}</strong>
            <span>{t("and {hours} more stay in one piece.", { hours: words.hoursText(more) })}</span>
          </p>
          <ul>
            {[...whatIf.changes].map(([key, change], index) => (
              <li key={key}>
                <b data-user-content="">{titled(key, index)}</b> <span>{changeNames[change]}</span>
                <button type="button" className="round" aria-label={t("Put {name} back", { name: titled(key, index) })} onClick={() => onChange(key, null)}>
                  <X size={17} strokeWidth={2.2} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="plain" onClick={onReset}>
            Put everything back
          </button>
        </div>
      ) : breakers.length ? (
        <div className="left-breakers">
          <h3>These break up the most</h3>
          <ul>
            {breakers.map((one, index) => (
              <li key={one.key}>
                <b data-user-content="">{titled(one.key, index)}</b>
                <span translate="no">{words.hoursText(one.breaks)}</span>
                <button type="button" className="plain" onClick={() => onChange(one.key, "out")} aria-label={t("Take out {name}", { name: titled(one.key, index) })}>
                  {t("Take out")}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

/** Week by week over the year: meetings above, whole pieces below. A pale column shows how it was before the change. */
function Weeks({ words, weeks, range, onWeek }: { words: Words; weeks: readonly Week[]; range: Range; onWeek: (monday: number) => void }) {
  const most = Math.max(60, ...weeks.map(({ capacity }) => capacity));
  const height = 60;
  const tall = (minutes: number) => (minutes / most) * height;
  const chosen = weeks.findIndex(({ monday }) => monday >= range[0] - 6 && monday < range[1]);
  const wide = Math.max(1, weeks.filter(({ monday }) => monday + 6 >= range[0] && monday < range[1]).length);
  return (
    <figure className="weeks">
      <figcaption>Week by week: meetings above, free pieces below</figcaption>
      {/* The year above does the same with the keys; this is a shortcut for the hand. */}
      <svg
        viewBox={`0 ${-height * 0.8} ${weeks.length} ${height * 1.8}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={t("Hours in one piece per week, from {least} to {most}", {
          least: words.hoursText(Math.min(...weeks.filter(({ capacity }) => capacity > 0).map(({ after }) => after.whole), most)),
          most: words.hoursText(Math.max(0, ...weeks.map(({ after }) => after.whole))),
        })}
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          onWeek(weeks[Math.min(weeks.length - 1, Math.max(0, Math.floor(((event.clientX - box.left) / box.width) * weeks.length)))].monday);
        }}
      >
        {chosen >= 0 ? <rect className="weeks-chosen" x={chosen} y={-height * 0.8} width={wide} height={height * 1.8} /> : null}
        {weeks.map(({ monday, now, after }, index) => (
          <g key={monday}>
            <rect className="was" x={index + 0.14} width={0.72} y={-tall(now.busy)} height={tall(now.busy)} />
            <rect className="busy" x={index + 0.14} width={0.72} y={-tall(after.busy)} height={tall(after.busy)} />
            <rect className="whole" x={index + 0.14} width={0.72} y={0} height={tall(after.whole)} />
            <rect className="then" x={index + 0.14} width={0.72} y={tall(Math.min(now.whole, after.whole))} height={tall(Math.max(0, after.whole - now.whole))} />
          </g>
        ))}
        <path d={`M0 0H${weeks.length}`} className="weeks-line" />
      </svg>
    </figure>
  );
}
