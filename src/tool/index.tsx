"use client";
import { useMemo, useRef, useState } from "react";
import { rtl, t } from "@/i18n";
import { useLocale } from "@/use-locale";
import {
  Upload,
  Download,
  CalendarDays,
  Clock3,
  ArrowDownRight,
  Focus,
  TimerReset,
} from "lucide-react";
import {
  demo,
  initial,
  report,
  csv,
  months,
  meetingYears,
  type Settings,
  type Range,
} from "./report";
import { CalendarError, download } from "./files";
import { calendarFormats, type ImportInfo } from "./presentation";
import "./tool.css";
const boundaries = Array.from({ length: 49 }, (_, i) => i * 30);
function Track({
  ranges,
  opts,
  time,
  projected = false,
}: {
  ranges: Range[];
  opts: Settings;
  time: (minutes: number) => string;
  projected?: boolean;
}) {
  return (
    <span className={projected ? "tm-track tm-after" : "tm-track"}>
      {ranges.map(([a, b]) => (
        <i
          key={a}
          title={time(a) + " – " + time(b)}
          style={{
            left: (100 * (a - opts.from)) / (opts.until - opts.from) + "%",
            width: (100 * (b - a)) / (opts.until - opts.from) + "%",
          }}
        />
      ))}
    </span>
  );
}
export default function TimeMirror() {
  const lang = useLocale();
  const format = useMemo(() => calendarFormats(lang), [lang]);
  const { time, duration } = format;
  const [events, set] = useState(demo),
    [opts, choose] = useState(initial),
    [note, describe] = useState<ImportInfo | null>(null),
    [problem, warn] = useState(""),
    [busy, loading] = useState(false),
    [hide, mask] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  function change(v: Partial<Settings>) {
    choose({ ...opts, ...v });
  }
  const years = useMemo(() => meetingYears(events), [events]);
  const builtInKeys = useMemo(
    () => [...new Set(events.filter((e) => e.builtIn).map((e) => e.name))],
    [events],
  );
  function filterTitles(search: string) {
    const term = search.trim().toLocaleLowerCase(lang);
    const matchedKeys = term
      ? builtInKeys.filter((key) => t(key).toLocaleLowerCase(lang).includes(term))
      : undefined;
    change({ search, matchedKeys });
  }
  const data = useMemo(
    () => report(events, opts, lang === "en" ? undefined : t),
    [events, opts, lang],
  );
  const bars = months.map((key, i) => {
    const label = t(key);
    return { key, label, title: label + " · " + duration(data.buckets[i]) };
  });
  const max = Math.max(1, ...data.buckets);
  const current = data.rows.filter((r) => r.meetings.length > 0);
  async function open(f?: File) {
    if (!f || busy) return;
    loading(true);
    warn("");
    try {
      if (f.size > 8 * 1024 * 1024)
        throw new CalendarError("Choose an .ics file no larger than 8 MB.");
      const { readCalendar } = await import("./import");
      const now = new Date().getFullYear(),
        limit = now + 1;
      const { meetings, ignored, recurring } = readCalendar(
        await f.text(),
        limit,
      );
      const yearList = meetingYears(meetings);
      const year = yearList.find((y) => y <= now) ?? yearList.at(-1) ?? now;
      set(meetings);
      choose({ ...initial, year });
      mask(true);
      describe({
        count: meetings.length,
        through: recurring ? limit : undefined,
        ignored,
      });
    } catch (e) {
      warn(
        e instanceof CalendarError
          ? e.message
          : "Could not open calendar. Export it as an iCalendar file.",
      );
    } finally {
      loading(false);
    }
  }
  return (
    <div
      className="timemirror stack"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        void open(e.dataTransfer.files[0]);
      }}
    >
      <div className="row tm-head">
        <div>
          <h1>Where does your time go?</h1>
          <p className="muted">
            Explore your calendar and see what shorter meetings could change.
          </p>
        </div>
        <input
          hidden
          type="file"
          ref={file}
          accept=".ics,text/calendar"
          onChange={(e) => {
            void open(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          className="btn primary"
          translate="no"
          disabled={busy}
          onClick={() => file.current?.click()}
        >
          <Upload />
          {busy ? t("Reading…") : t("Open calendar")}
        </button>
        <button
          type="button"
          className="btn"
          disabled={busy}
          onClick={() =>
            download(t("calendar-report") + ".csv", csv(data, t), "text/csv;charset=utf-8")
          }
        >
          <Download />
          Export CSV
        </button>
      </div>
      {problem && <p role="alert" translate="no">{t(problem)}</p>}
      <section className="panel tm-filters">
        <div className="row">
          <span className="row" aria-live="polite" translate="no">
            <CalendarDays />
            {note ? format.notice(note) : t("Sample calendar · Drop an .ics file here")}
          </span>
          {note && (
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => {
                set(demo());
                describe(null);
                choose(initial);
                mask(false);
                warn("");
              }}
            >
              Clear &amp; use sample
            </button>
          )}
        </div>
        <div className="row">
          <label>
            Year
            <select
              className="field"
              value={opts.year}
              onChange={(e) => change({ year: +e.target.value })}
            >
              {years.map((y) => (
                <option key={y} value={y}>{format.number(y)}</option>
              ))}
            </select>
          </label>
          <label>
            Month
            <select
              className="field"
              value={opts.month}
              onChange={(e) => change({ month: +e.target.value })}
            >
              <option value="-1">Full year</option>
              {bars.map(({ key, label }, i) => (
                <option key={key} value={i} translate="no">
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Start
            <select
              className="field"
              value={opts.from}
              onChange={(e) => change({ from: +e.target.value })}
            >
              {boundaries
                .filter((n) => n < opts.until)
                .map((n) => (
                  <option value={n} key={n}>
                    {time(n)}
                  </option>
                ))}
            </select>
          </label>
          <label>
            End
            <select
              className="field"
              value={opts.until}
              onChange={(e) => change({ until: +e.target.value })}
            >
              {boundaries
                .filter((n) => n > opts.from)
                .map((n) => (
                  <option value={n} key={n}>
                    {time(n)}
                  </option>
                ))}
            </select>
          </label>
          <label className="tm-search">
            Filter titles
            <input
              type="search"
              autoComplete="off"
              placeholder="All events"
              className="field"
              value={opts.search}
              onChange={(e) => filterTitles(e.target.value)}
            />
          </label>
          <label className="row">
            <input
              type="checkbox"
              checked={opts.weekends}
              onChange={(e) => change({ weekends: e.target.checked })}
            />
            Include weekends
          </label>
        </div>
      </section>
      <div className="tm-grid">
        <section className="panel tm-feature">
          <div className="tm-kicker" translate="no">
            <Clock3 /> {t("Scheduled time ·")} {format.period(opts.year, opts.month)}
          </div>
          <h2 aria-live="polite" translate="no">{duration(data.busy)}</h2>
          <p translate="no">{format.summary(data)}</p>
          <div className="tm-months">
            {bars.map(({ key, label, title }, i) => (
              <button
                type="button"
                key={key}
                translate="no"
                title={title}
                aria-label={title}
                aria-pressed={opts.month === i}
                onKeyDown={(event) => {
                  const button = event.currentTarget;
                  const step = getComputedStyle(button).direction === "rtl" ? -1 : 1;
                  let next = i;
                  switch (event.key) {
                    case "ArrowRight": next += step; break;
                    case "ArrowLeft": next -= step; break;
                    case "Home": next = 0; break;
                    case "End": next = months.length - 1; break;
                    default: return;
                  }
                  event.preventDefault();
                  button.parentElement?.querySelectorAll("button")[
                    (next + months.length) % months.length
                  ].focus();
                }}
                onClick={() => change({ month: opts.month === i ? -1 : i })}
              >
                <i style={{ height: (100 * data.buckets[i]) / max + "%" }} />
                {label}
              </button>
            ))}
          </div>
          <div className="tm-foot">
            <span translate="no">
              {t("{time} in overlapping bookings", { time: duration(data.overlap) })}
            </span>
            <button type="button" onClick={() => change({ month: -1 })}>
              Show full year
            </button>
          </div>
        </section>
        <section className="panel tm-sim stack">
          <div className="tm-kicker">
            <TimerReset /> Schedule simulator
          </div>
          <div className="row">
            <label>
              Shorten each event
              <select
                className="field"
                value={opts.cut}
                onChange={(e) => change({ cut: +e.target.value })}
              >
                {[0, 5, 10, 15, 20, 25, 30, 45].map((n) => (
                  <option key={n} value={n} translate="no">
                    {format.number(n)} {t("min")}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Minimum focus block
              <select
                className="field"
                value={opts.focus}
                onChange={(e) => change({ focus: +e.target.value })}
              >
                {[30, 45, 60, 90, 120, 180].map((n) => (
                  <option key={n} value={n} translate="no">
                    {format.number(n)} {t("min")}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="tm-metric">
            <ArrowDownRight />
            <div>
              <strong translate="no">{duration(data.saved)}</strong>
              <p>Time recovered</p>
            </div>
          </div>
          <div className="tm-metric">
            <Focus />
            <div>
              <strong translate="no">+{duration(data.extra)}</strong>
              <p>Additional time in focus blocks</p>
            </div>
          </div>
          <p className="muted">
            The simulator shortens events without reducing them below five
            minutes. If a free period meets your minimum, the whole period
            counts as focus time.
          </p>
        </section>
      </div>
      <div className="tm-grid">
        <section className="panel tm-days">
          <h2>Day by day</h2>
          <p className="muted">
            Compare how much of each workday is booked before and after
            shortening events.
          </p>
          <div className="tm-legend">
            <span>Current</span>
            <span>Shorter</span>
          </div>
          <div className="tm-scale">
            <span>{time(opts.from)}</span>
            <span>{time((opts.from + opts.until) / 2)}</span>
            <span>{time(opts.until)}</span>
          </div>
          <div className="tm-scroll">
            {current.length ? (
              current.map((r) => {
                const dt = new Date(r.d * 60000);
                return (
                  <details key={r.d}>
                    <summary>
                      <span translate="no">{format.day(dt)}</span>
                      <span className="tm-pair">
                        <Track ranges={r.before.blocks} opts={opts} time={time} />
                        <Track ranges={r.after.blocks} opts={opts} time={time} projected />
                      </span>
                      <b translate="no">{duration(r.before.busy)}</b>
                    </summary>
                    <div className="tm-detail">
                      <strong translate="no">
                        {t("Longest gap ·")} {duration(r.before.longest)}
                        {rtl() ? " ← " : " → "}{duration(r.after.longest)}
                      </strong>
                      {r.meetings.map((event, i) => (
                        <p key={i}>
                          <bdi dir="ltr">
                            {time(Math.max(0, event.start - r.d))} –{" "}
                            {time(Math.min(1440, event.end - r.d))}
                          </bdi>{" · "}
                          {hide ? (
                            <span translate="no">
                              {t("Event {number}", { number: format.number(i + 1) })}
                            </span>
                          ) : <bdi data-user-content="">{event.name}</bdi>}
                        </p>
                      ))}
                    </div>
                  </details>
                );
              })
            ) : (
              <p>No events in this selection. Adjust your filters.</p>
            )}
          </div>
        </section>
        <div className="stack">
          <section className="panel stack">
            <div className="row">
              <h2>Frequent events</h2>
              <button type="button" className="btn" translate="no" onClick={() => mask(!hide)}>
                {hide ? t("Show titles") : t("Hide titles")}
              </button>
            </div>
            {data.top.map(([name, count], i) => (
              <div key={i} className="tm-top">
                <span dir="auto" translate="no" data-user-content={hide ? undefined : ""}>
                  {hide ? t("Title {number}", { number: format.number(i + 1) }) : name}
                </span>
                <b>{format.number(count)}×</b>
              </div>
            ))}
            {!data.top.length && <p className="muted">No matching events.</p>}
          </section>
          <section className="panel tm-notes">
            <h3>How this is calculated</h3>
            <p translate="no">
              {t(
                "Overlapping time counts only once. Free periods of at least {minutes} minutes currently add up to {time}, including workdays without events. The CSV contains daily totals without event titles.",
                { minutes: format.number(opts.focus), time: duration(data.focus) },
              )}
            </p>
            <p>
              Use one .ics file up to 8 MB. Events appear in your device’s local
              time. Unknown time zones are treated as local. The import skips
              all-day events, cancelled events and events marked as free. It
              also skips events with no duration or lasting more than 31 days.
              Events through the end of next year are included.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
