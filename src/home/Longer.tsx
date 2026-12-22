"use client";
// What a meeting takes, and what it breaks: the reflection is longer than the thing.
import { type CSSProperties, useState } from "react";
import { t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { shown, wordsIn } from "@/words";
import { sampleSeries } from "./use-sample";

const list = [...sampleSeries].sort((a, b) => b.now.breaks - a.now.breaks).slice(0, 7);
const tallest = Math.max(...list.map(({ now }) => now.breaks));

export function Longer() {
  const words = wordsIn(useLocale());
  const [key, setKey] = useState(list[0].key);
  const one = list.find((series) => series.key === key) ?? list[0];
  return (
    <section className="longer">
      <div className="longer-say">
        <h2>A meeting is longer than it looks</h2>
        <p>Half an hour in the middle of the morning also spoils the gap before it and the gap after it. The solid part is the time spent in the meeting. The lines are the free time that would come back in one piece without it.</p>
        <p className="longer-one" role="status" translate="no">
          {t("{name} takes {hours} a year. Without it, {whole} come back in one piece.", { name: shown(one), hours: words.duration(one.now.minutes), whole: words.duration(one.now.breaks) })}
        </p>
      </div>
      <ul className="piers" translate="no">
        {list.map((series) => (
          <li key={series.key} style={{ "--own": series.now.minutes / tallest, "--breaks": series.now.breaks / tallest } as CSSProperties}>
            <button type="button" aria-pressed={series.key === key} onClick={() => setKey(series.key)}>
              <span className="pier-name">{shown(series)}</span>
              <span className="pier-own">
                <b>{words.duration(series.now.minutes)}</b>
              </span>
              <span className="pier-breaks">
                <b>{words.duration(series.now.breaks)}</b>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
