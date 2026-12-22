"use client";
// The dial of the guide: a week in February to turn while reading.
import { useState } from "react";
import { Dial } from "@/dial/Dial";
import { useSample } from "@/home/use-sample";
import { t } from "@/i18n";
import { totalsOf } from "@/time/analyse";
import { dayOf, rangeOf, weekdayOf, weekOf, yearOf } from "@/time/clock";
import { sampleYear } from "@/time/sample";
import { useLocale } from "@/use-locale";
import { weight, wordsIn } from "@/words";

const none: ReadonlySet<string> = new Set();

export function ExampleDial() {
  const words = wordsIn(useLocale());
  const [day, setDay] = useState(dayOf(sampleYear, 9, 6));
  const { days, load, settings } = useSample(none, 60);
  const range = rangeOf({ kind: "week", day });
  const week = days.filter((one) => one.day >= range[0] && one.day < range[1] && weekdayOf(one.day) < 5);
  const { now, capacity } = totalsOf(week, settings);
  return (
    <Dial
      words={words}
      settings={settings}
      days={week}
      load={load}
      range={range}
      out={none}
      label={t("Week of the year")}
      valueText={`${t("Week {number}", { number: words.number(weekOf(day)) })}, ${words.range(range)}`}
      onTurn={(next) => yearOf(next) === sampleYear && setDay(next)}
    >
      <p>
        <span className="says">{t("in meetings")}</span>
        <span className="figure" style={{ fontWeight: weight(now.busy / Math.max(1, capacity)) }}>
          {words.hours(now.busy).value}
          <small>{words.hours(0).unit}</small>
        </span>
      </p>
      <p>
        <span className="figure" style={{ fontWeight: weight(now.whole / Math.max(1, capacity)) }}>
          {words.hours(now.whole).value}
          <small>{words.hours(0).unit}</small>
        </span>
        <span className="says">{t("left in one piece")}</span>
      </p>
    </Dial>
  );
}
