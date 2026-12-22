"use client";
// The same year, unrolled: a column for each day. The slider decides how long
// a free stretch has to be to count, and the lines below go out one by one.
import { useDeferredValue, useState } from "react";
import { Field } from "@/dial/Field";
import { t } from "@/i18n";
import { isoDate, rangeOf } from "@/time/clock";
import { sampleDay } from "@/time/sample";
import { NumberSlider } from "@/ui/NumberSlider";
import { useLocale } from "@/use-locale";
import { wordsIn } from "@/words";
import { sampleRange, useSample } from "./use-sample";

export function Year({ out }: { out: ReadonlySet<string> }) {
  const words = wordsIn(useLocale());
  const [least, setLeast] = useState(60);
  const [day, setDay] = useState(sampleDay + 1);
  const [point, setPoint] = useState<number | null>(null);
  const { load, totals } = useSample(out, useDeferredValue(least));
  const textOf = (one: number) => {
    const { busy, whole, works } = load.days[one - sampleRange[0]];
    return `${words.day(one)}: ${works ? t("{busy} in meetings, {whole} left in one piece", { busy: words.hoursText(busy), whole: words.hoursText(whole) }) : t("not a working day")}`;
  };
  return (
    <section className="year">
      <div className="year-head">
        <h2>A column for every day of the year</h2>
        <p>Meetings stand above the line in the colour of their hour. The thin lines below are free time in one piece, the kind you can use.</p>
      </div>
      <Field words={words} load={load} chosen={rangeOf({ kind: "day", day })} day={day} label={t("Day of the year")} textOf={textOf} onPick={setDay} onPoint={setPoint} />
      <div className="year-foot">
        <p className="year-day" translate="no">
          {textOf(point ?? day)}{" "}
          <a href={`/editor/#day=${isoDate(day)}`}>{t("Open this week in the editor")}</a>
        </p>
        <div className="year-least">
          <NumberSlider label="One piece has at least" unit="minutes" value={least} min={30} max={240} step={15} onChange={setLeast} />
        </div>
        <p className="year-sum" role="status" translate="no">
          <strong style={{ fontWeight: Math.round(250 + 650 * (totals.after.whole / totals.capacity)) }}>{words.hoursText(totals.after.whole)}</strong>
          <span>{t("of {hours} working hours are left in such pieces.", { hours: words.number(totals.capacity / 60) })}</span>
        </p>
      </div>
    </section>
  );
}
