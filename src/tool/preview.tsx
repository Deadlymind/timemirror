"use client";
import { Clock3 } from "lucide-react";
import { useMemo } from "react";
import { t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { calendarFormats } from "./presentation";
import { demo, initial, months, report } from "./report";
import "./preview.css";

// The original example image contains English text. Use the actual demo
// totals to show the same chart in the visitor's selected language.
export function CalendarPreview({ alt }: { alt: string }) {
  const lang = useLocale();
  if (lang === "en") {
    return (
      <img
        src="/example.jpg"
        alt={alt}
        width="1024"
        height="620"
        fetchPriority="high"
      />
    );
  }
  return <SampleChart lang={lang} />;
}

function SampleChart({ lang }: { lang: string }) {
  const sample = useMemo(() => {
    const { busy, count, capacity, overlap, buckets } = report(demo(), initial);
    return { busy, count, capacity, overlap, buckets };
  }, []);
  const format = calendarFormats(lang);
  const max = Math.max(1, ...sample.buckets);
  return (
    <div className="tm-example" translate="no" aria-hidden="true">
      <div className="tm-example-card">
        <div className="tm-example-label">
          <Clock3 aria-hidden="true" />
          {t("Scheduled time ·")} {format.period(initial.year, initial.month)}
        </div>
        <strong>{format.duration(sample.busy)}</strong>
        <div>{format.summary(sample)}</div>
        <div className="tm-example-bars">
          {months.map((month, index) => (
            <div key={month}>
              <div style={{ height: 12 * sample.buckets[index] / max + "cqi" }} />
              {t(month)}
            </div>
          ))}
        </div>
        <div>
          {t("{time} in overlapping bookings", { time: format.duration(sample.overlap) })}
        </div>
      </div>
    </div>
  );
}
