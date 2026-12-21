"use client";
import { useMemo, useRef, useState } from "react";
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
  report,
  csv,
  months,
  meetingYears,
  weekday,
  time,
  duration,
  type Settings,
  type Range,
} from "./report";
import { download } from "./files";
import "./tool.css";
const initial: Settings = {
  year: 2025,
  month: -1,
  from: 540,
  until: 1020,
  weekends: false,
  cut: 15,
  focus: 90,
  search: "",
};
const boundaries = Array.from({ length: 49 }, (_, i) => i * 30);
function Track({
  ranges,
  opts,
  projected = false,
}: {
  ranges: Range[];
  opts: Settings;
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
  const [events, set] = useState(demo),
    [opts, choose] = useState(initial),
    [note, describe] = useState(""),
    [problem, warn] = useState(""),
    [busy, loading] = useState(false),
    [hide, mask] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  function change(v: Partial<Settings>) {
    choose({ ...opts, ...v });
  }
  const years = useMemo(() => meetingYears(events), [events]);
  const data = useMemo(() => report(events, opts), [events, opts]);
  const max = Math.max(1, ...data.buckets);
  const current = data.rows.filter((r) => r.meetings.length > 0);
  async function open(f?: File) {
    if (!f || busy) return;
    loading(true);
    warn("");
    try {
      if (f.size > 8 * 1024 * 1024)
        throw Error("Choose an .ics calendar under 8 MB.");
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
      describe(
        "Calendar imported · " +
          meetings.length +
          " timed events" +
          (recurring ? " · repeats through " + limit : "") +
          (ignored ? " · " + ignored + " entries skipped" : ""),
      );
    } catch (e) {
      warn(
        e instanceof Error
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
          disabled={busy}
          onClick={() => file.current?.click()}
        >
          <Upload />
          {busy ? "Reading…" : "Open calendar"}
        </button>
        <button
          type="button"
          className="btn"
          disabled={busy}
          onClick={() =>
            download("calendar-report.csv", csv(data), "text/csv;charset=utf-8")
          }
        >
          <Download />
          Export CSV
        </button>
      </div>
      {problem && <p role="alert">{problem}</p>}
      <section className="panel tm-filters">
        <div className="row">
          <span className="row" aria-live="polite">
            <CalendarDays />
            {note || "Sample calendar · Drop an .ics file here"}
          </span>
          {note && (
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => {
                set(demo());
                describe("");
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
                <option key={y}>{y}</option>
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
              {months.map((m, i) => (
                <option key={m} value={i}>
                  {m}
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
              onChange={(e) => change({ search: e.target.value })}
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
          <div className="tm-kicker">
            <Clock3 /> Scheduled time ·{" "}
            {opts.month === -1 ? "Full year" : months[opts.month]} {opts.year}
          </div>
          <h2 aria-live="polite">{duration(data.busy)}</h2>
          <p>
            {data.count} events ·{" "}
            {Math.round((100 * data.busy) / data.capacity)}% of working hours
            booked
          </p>
          <div className="tm-months">
            {months.map((m, i) => (
              <button
                type="button"
                key={m}
                title={m + " · " + duration(data.buckets[i])}
                aria-label={m + " · " + duration(data.buckets[i])}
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
                {m}
              </button>
            ))}
          </div>
          <div className="tm-foot">
            <span>{duration(data.overlap)} in overlapping bookings</span>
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
                  <option key={n} value={n}>
                    {n} min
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
                  <option key={n} value={n}>
                    {n} min
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="tm-metric">
            <ArrowDownRight />
            <div>
              <strong>{duration(data.saved)}</strong>
              <p>Time recovered</p>
            </div>
          </div>
          <div className="tm-metric">
            <Focus />
            <div>
              <strong>+{duration(data.extra)}</strong>
              <p>Additional time in focus blocks</p>
            </div>
          </div>
          <p className="muted">
            End events earlier, keeping at least five minutes. A whole gap
            counts toward focus once it reaches your minimum.
          </p>
        </section>
      </div>
      <div className="tm-grid">
        <section className="panel tm-days">
          <h2>Day by day</h2>
          <p className="muted">
            Booked time in your working hours. Compare each day before and
            after.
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
                      <span>
                        {weekday[(dt.getUTCDay() + 6) % 7]} {dt.getUTCDate()}{" "}
                        {months[dt.getUTCMonth()]}
                      </span>
                      <span className="tm-pair">
                        <Track ranges={r.before.blocks} opts={opts} />
                        <Track ranges={r.after.blocks} opts={opts} projected />
                      </span>
                      <b>{duration(r.before.busy)}</b>
                    </summary>
                    <div className="tm-detail">
                      <strong>
                        Longest gap · {duration(r.before.longest)} →{" "}
                        {duration(r.after.longest)}
                      </strong>
                      {r.meetings.map((event, i) => (
                        <p key={i}>
                          {time(Math.max(0, event.start - r.d))} –{" "}
                          {time(Math.min(1440, event.end - r.d))} ·{" "}
                          {hide ? "Event " + (i + 1) : <span data-user-content="">{event.name}</span>}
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
              <button type="button" className="btn" onClick={() => mask(!hide)}>
                {hide ? "Show titles" : "Hide titles"}
              </button>
            </div>
            {data.top.map(([name, count], i) => (
              <div key={i} className="tm-top">
                <span data-user-content={hide ? undefined : ""}>{hide ? "Title " + (i + 1) : name}</span>
                <b>{count}×</b>
              </div>
            ))}
            {!data.top.length && <p className="muted">No matching events.</p>}
          </section>
          <section className="panel tm-notes">
            <h3>How this is calculated</h3>
            <p>
              Overlaps count once. Free gaps of {opts.focus} minutes or more
              currently total {duration(data.focus)}, including workdays without
              events. The CSV contains daily totals without event titles.
            </p>
            <p>
              Use one .ics file up to 8 MB. Events use your device’s local
              clock. Unknown time zones are treated as local. All-day,
              cancelled, transparent, zero-length and over-31-day events are
              skipped. The import includes dates up to the end of next year.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
