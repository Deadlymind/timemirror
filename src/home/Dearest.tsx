"use client";
// The meeting that costs the most. Every line is one person in one meeting.
import { type CSSProperties, useMemo, useState } from "react";
import { t } from "@/i18n";
import { currencies } from "@/time/money";
import { emsOf } from "@/ui/letters";
import { NumberField } from "@/ui/NumberSlider";
import { useLocale } from "@/use-locale";
import { shown, wordsIn } from "@/words";
import { sampleSeries } from "./use-sample";

const dearest = [...sampleSeries].sort((a, b) => b.now.personMinutes - a.now.personMinutes)[0];
const { times, minutes, personMinutes } = dearest.now;

/** Four blocks, so that a phone can stack them. */
function tally(times: number, people: number): { count: number; d: string }[] {
  const each = Math.ceil(times / 4);
  return [0, 1, 2, 3].map((part) => {
    const count = Math.min(each, times - part * each);
    let d = "";
    for (let row = 0; row < people; row += 1) for (let at = 0; at < count; at += 1) d += `M${at + 0.5} ${row + 0.14}v.72`;
    return { count: each, d };
  });
}

export function Dearest() {
  const words = wordsIn(useLocale());
  const [rate, setRate] = useState(45);
  const [currency, setCurrency] = useState("EUR");
  const parts = useMemo(() => tally(times, dearest.people), []);
  const hours = personMinutes / 60;
  const price = words.money(hours * rate, currency);
  return (
    <section className="dearest">
      <h2>The dearest meeting of the year</h2>
      {/* As large as it gets: the figure grows until it fills the line. */}
      <p className="price" role="status" translate="no" style={{ "--ems": Math.max(3.2, emsOf(price)).toFixed(2) } as CSSProperties}>
        <span>{shown(dearest)}</span>
        <strong>{price}</strong>
      </p>
      <div className="dearest-how">
        <p translate="no">
          {t("{people} people, {times} times, {length} each: {hours} hours of work.", {
            people: words.number(dearest.people),
            times: words.number(times),
            length: words.duration(Math.round(minutes / times)),
            hours: words.number(hours),
          })}
        </p>
        <div className="row">
          <label htmlFor="home-rate">One hour of one person costs</label>
          <NumberField id="home-rate" label="Cost of an hour" value={rate} min={0} max={10000} onChange={setRate} />
          <select className="select" aria-label="Currency" translate="no" value={currency} onChange={(event) => setCurrency(event.currentTarget.value)}>
            {currencies.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </div>
      </div>
      <figure>
        <div className="tally" dir="ltr" aria-hidden="true">
          {parts.map(({ count, d }, index) => (
            <svg key={["spring", "summer", "autumn", "winter"][index]} viewBox={`0 0 ${count} ${dearest.people}`} preserveAspectRatio="none" aria-hidden="true">
              <path d={d} />
            </svg>
          ))}
        </div>
        <figcaption>Every line is one person in one meeting.</figcaption>
      </figure>
    </section>
  );
}
