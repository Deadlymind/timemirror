"use client";
// The first screen: the dial with a week of the sample calendar. Turn it, and
// the weeks pass. Fold a meeting under the line, and its hours come back.
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useState } from "react";
import { Dial, type Hover } from "@/dial/Dial";
import { sky } from "@/dial/sky";
import { t } from "@/i18n";
import { totalsOf } from "@/time/analyse";
import { isoDate, type Range, rangeOf, step, weekdayOf, weekOf } from "@/time/clock";
import { sampleDay } from "@/time/sample";
import { FoldMark } from "@/ui/marks";
import { useLocale } from "@/use-locale";
import { shown, weight, wordsIn } from "@/words";
import { sampleRange, sampleSeries, useSample } from "./use-sample";

/** Meetings one could do without. The one with Robin stays. */
const offered = sampleSeries.filter(({ title }) => !/one-to-one|interview/i.test(title)).slice(0, 7);
const most = offered[0].minutes;
/** The colour of the hour in which a meeting usually falls. */
const colourOf = (hours: readonly number[]) => sky[hours.indexOf(Math.max(...hours))];

export function Hero({ out, onFold, onReset, onOpen }: { out: ReadonlySet<string>; onFold: (key: string, out: boolean) => void; onReset: () => void; onOpen: () => void }) {
  const words = wordsIn(useLocale());
  const [day, setDay] = useState(sampleDay);
  const [hover, setHover] = useState<Hover | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const { days, totals, load, settings } = useSample(out, 60);

  const range: Range = rangeOf({ kind: "week", day });
  const week = days.filter((one) => one.day >= range[0] && one.day < range[1] && weekdayOf(one.day) < 5);
  // A week can begin in the old year or end in the new one.
  const sum = totalsOf(week, settings);
  const turn = useCallback((next: number) => setDay(Math.min(sampleRange[1] - 1, Math.max(sampleRange[0], next))), []);
  const go = (by: number) => turn(step({ kind: "week", day }, by).day);

  const back = totals.now.busy - totals.after.busy;
  const more = totals.after.whole - totals.now.whole;
  const address = `/editor/#day=${isoDate(day)}${[...out].map((key) => `&out=${encodeURIComponent(key)}`).join("")}`;
  const changed = out.size > 0;
  const title = t("Week {number}", { number: words.number(weekOf(day)) });
  const lean = changed ? ({ fontVariationSettings: '"slnt" -12' } as const) : undefined;

  return (
    <section className="hero">
      <h1>Where does your time go?</h1>

      <div className="hero-dial">
        <Dial
          words={words}
          settings={settings}
          days={week}
          load={load}
          range={range}
          picked={hover?.key ?? picked}
          out={out}
          arrives
          label={t("Week of the year")}
          valueText={`${title}, ${words.range(range)}: ${t("{busy} in meetings, {whole} left in one piece", { busy: words.hoursText(sum.after.busy), whole: words.hoursText(sum.after.whole) })}`}
          onTurn={turn}
          onHover={setHover}
          onPick={(key) => onFold(key, !out.has(key))}
          onFold={onFold}
        >
          {hover ? (
            <>
              <p>
                <span className="says name">{shown(hover.entry.placed.meeting)}</span>
              </p>
              <p>
                <span className="says">
                  {words.weekday(weekdayOf(hover.day), "short")} {words.time(hover.entry.now[0])}
                  {"\u2013"}
                  {words.time(hover.entry.now[1])}
                </span>
                <span className="says quiet">{out.has(hover.key) ? t("Taken out. Click to put it back.") : t("Click to take it out")}</span>
              </p>
            </>
          ) : (
            <>
              <p>
                <span className="says">{t("in meetings")}</span>
                <span className="figure" style={{ fontWeight: weight(sum.after.busy / Math.max(1, sum.capacity)), ...lean }}>
                  {words.hours(sum.after.busy).value}
                  <small>{words.hours(0).unit}</small>
                </span>
              </p>
              <p>
                <span className="figure" style={{ fontWeight: weight(sum.after.whole / Math.max(1, sum.capacity)), ...lean }}>
                  {words.hours(sum.after.whole).value}
                  <small>{words.hours(0).unit}</small>
                </span>
                <span className="says">{t("left in one piece")}</span>
              </p>
            </>
          )}
        </Dial>
        <div className="hero-week">
          <p translate="no">
            <strong>{title}</strong>
            <span>{words.range(range)}</span>
          </p>
          <span>
            <button type="button" className="round" aria-label="Week before" onClick={() => go(-1)} disabled={range[0] <= sampleRange[0]}>
              <ChevronLeft size={26} strokeWidth={2} aria-hidden="true" />
            </button>
            <button type="button" className="round" aria-label="Week after" onClick={() => go(1)} disabled={range[1] >= sampleRange[1]}>
              <ChevronRight size={26} strokeWidth={2} aria-hidden="true" />
            </button>
          </span>
        </div>
        <p className="hero-hint">Drag the outer ring to turn the year.</p>
      </div>

      <div className="hero-below">
        <p className="lead">Above the line is what you planned, in the colours of the day. Below it is what that leaves you.</p>
        <div className="row">
          <button type="button" className="btn primary" onClick={onOpen}>
            Open your calendar
          </button>
          <a className="btn" href={address}>
            Open this week in the editor
          </a>
        </div>
        <fieldset className="outs">
          <legend className="sr">Which of these meetings could go?</legend>
          {/* The question turns into the answer, in the same place. */}
          <p className="back" role="status" translate="no" data-changed={changed ? "" : undefined}>
            {changed ? (
              <>
                <strong>{t("{hours} a year come back", { hours: words.hoursText(back) })}</strong>{" "}
                <span>
                  {t("and {hours} more stay in one piece.", { hours: words.hoursText(more) })}{" "}
                  <button type="button" onClick={onReset}>
                    {t("Put everything back")}
                  </button>
                </span>
              </>
            ) : (
              <>
                <strong>{t("Which of these could go?")}</strong> <span>{t("Take one out and see how many hours of the year come back.")}</span>
              </>
            )}
          </p>
          {offered.map((one) => {
            const gone = out.has(one.key);
            return (
              <button
                key={one.key}
                type="button"
                className="fold"
                aria-pressed={gone}
                onClick={() => onFold(one.key, !gone)}
                onPointerEnter={(event) => event.pointerType === "mouse" && setPicked(one.key)}
                onPointerLeave={() => setPicked(null)}
              >
                <FoldMark gone={gone} colour={colourOf(one.hours)} />
                <span translate="no" style={{ fontWeight: gone ? 300 : weight(one.minutes / most) }}>
                  {shown(one)}
                </span>
              </button>
            );
          })}
        </fieldset>
      </div>
    </section>
  );
}
