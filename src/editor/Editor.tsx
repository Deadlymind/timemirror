"use client";
// The workspace: the year across the top, the chosen days on the dial, and on
// both sides of its horizon what is planned and what is left over.
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Eye, EyeOff, FolderOpen, Redo2, Search, SlidersHorizontal, Undo2, X } from "lucide-react";
import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Dial, type Hover } from "@/dial/Dial";
import { Field } from "@/dial/Field";
import { t } from "@/i18n";
import { copy, fileName, readKey, removeKey, save, toast, useCommands, useIntake } from "@/kit";
import { pictureOf } from "@/report/picture";
import { periodName, Sheet } from "@/report/Sheet";
import type { Change } from "@/time/calendar";
import { asItIs } from "@/time/calendar";
import { isoDate, type Kind, mondayOf, monthOf, rangeOf, step, weekdayOf, weekOf, yearOf } from "@/time/clock";
import { daysTable, groupsTable, type Line } from "@/time/csv";
import { calendarFiles } from "@/time/reader";
import { DialMark, LeftMark, PlannedMark } from "@/ui/marks";
import { Pop } from "@/ui/Pop";
import { useLocale } from "@/use-locale";
import { called, shown, weight, wordsIn } from "@/words";
import { Days } from "./Days";
import { isSample, openingPeriod, readAddress, samplePeriod, sampleWith, withCalendars, withChange, withSettings } from "./desk";
import { Calendars, Hours } from "./Filters";
import { Groups } from "./Groups";
import { LeftOver } from "./LeftOver";
import { Meetings } from "./Meetings";
import { SaveMenu } from "./SaveMenu";
import { useDesk, useFindings } from "./use-desk";
import { useFiles } from "./use-files";
import "./editor.css";

type Tab = "meetings" | "groups" | "days";
type Panel = "dial" | "planned" | "left" | "filters";
const kinds: readonly { kind: Kind; name: string }[] = [
  { kind: "year", name: "Year" },
  { kind: "month", name: "Month" },
  { kind: "week", name: "Week" },
  { kind: "day", name: "Day" },
];
const tabs: readonly { tab: Tab; name: string }[] = [
  { tab: "meetings", name: "Meetings" },
  { tab: "groups", name: "Groups" },
  { tab: "days", name: "Days" },
];

export function Editor() {
  const lang = useLocale();
  const words = wordsIn(lang);
  const { desk, set, reset, undo, redo, canUndo, canRedo, period, setPeriod, draft, startOver, untouched } = useDesk();
  const [tab, setTab] = useState<Tab>("meetings");
  const [panel, setPanel] = useState<Panel>("dial");
  const [filter, setFilter] = useState("");
  const [hidden, setHidden] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [pointed, setPointed] = useState<string | null>(null);
  const [hover, setHover] = useState<Hover | null>(null);
  const [overDay, setOverDay] = useState<number | null>(null);
  const [titles, setTitles] = useState(false);
  const [line, setLine] = useState<Line>("day");
  const [drawing, setDrawing] = useState(false);
  const [printing, setPrinting] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);

  const findings = useFindings(desk, period, filter);
  const { range, years, days, load, totals, ofYear, series, weeks, typical, rings, shares, groupOf, matches, changed, sample } = findings;
  const { settings, whatIf } = desk;
  const [from, until] = range;
  const year = yearOf(period.day);
  const single = period.kind === "day";
  const name = periodName(words, period, range);
  const heading = { year: words.year(year), month: words.month(monthOf(period.day)), week: t("Week {number}", { number: words.number(weekOf(period.day)) }), day: words.weekday(weekdayOf(period.day)) }[period.kind];
  const out = new Set([...whatIf.changes].filter(([, change]) => change === "out").map(([key]) => key));
  const titleOf = (key: string, meeting: { title: string; ours?: boolean }) => (hidden ? t("Meeting {number}", { number: words.number(1 + [...series].sort((a, b) => b.minutes - a.minutes).findIndex((one) => one.key === key)) }) : shown(meeting));

  // ---- Moving through the year ----
  const go = useCallback((day: number) => setPeriod((now) => ({ ...now, day })), [setPeriod]);
  const move = (by: number) => setPeriod(step(period, by));
  /** The same date a year later or earlier. */
  const leap = (by: number) => setPeriod({ ...period, day: step({ kind: "year", day: period.day }, by).day });
  const show = (kind: Kind, day = period.day) => setPeriod({ kind, day });

  // ---- Changes ----
  const change = (key: string, what: Change | null) => set((now) => withChange(now, key, what));
  const toggleOut = (key: string) => change(key, out.has(key) ? null : "out");
  const putBack = () => set((now) => ({ ...now, whatIf: asItIs }));

  const { progress, open, cancel } = useFiles(lang, (calendars) => {
    set((now) => withCalendars(now, calendars));
    setPeriod(openingPeriod(calendars, single ? "day" : "week"));
    setPicked(null);
    setFilter("");
  });
  const intake = useIntake({ accept: calendarFiles, multiple: true, dropText: t("Drop to open the calendar"), onFiles: (files) => void open(files) });

  // ---- What the home page handed over, once the draft is back ----
  const arrived = useRef(false);
  useEffect(() => {
    if (!draft.ready || arrived.current) return;
    arrived.current = true;
    const address = readAddress(location.hash);
    if (address) {
      history.replaceState(history.state, "", location.pathname + location.search);
      const takeOver = () => {
        const next = sampleWith(address.out);
        if (address.out.length) reset(next);
        else startOver();
        setPeriod({ kind: "week", day: address.day ?? samplePeriod.day });
      };
      // The work of the visitor is worth more than the example.
      if (isSample(desk)) takeOver();
      else toast(t("Your own calendar is still here."), { description: t("The link was for the sample calendar."), action: { label: t("Open the sample"), onClick: takeOver } });
    }
    readKey<File[]>("incoming")
      .then(async (files) => {
        if (!files?.length) return;
        await removeKey("incoming");
        await open(files);
      })
      .catch(() => undefined);
  }, [draft.ready, desk, open, reset, setPeriod, startOver]);

  // ---- Out of the app ----
  const file = (ending: string) => fileName(`${t("calendar-report")} ${isoDate(from)}`, ending);
  /** Puts the report on the page, hands over its drawing, and takes it away again. */
  const drawn = async () => {
    flushSync(() => setPrinting(true));
    const svg = sheet.current?.querySelector<SVGSVGElement>("svg.sheet");
    if (!svg) throw new Error("no report");
    try {
      return await pictureOf(svg);
    } finally {
      setPrinting(false);
    }
  };
  const failed = () => toast.error(t("The picture could not be made."), { description: t("Print the report instead, it needs no picture.") });
  const outs = {
    picture: () => {
      setDrawing(true);
      drawn()
        .then((blob) => save(blob, file("png")), failed)
        .finally(() => setDrawing(false));
    },
    copyPicture: () => void copy(drawn(), t("Copied the picture")),
    print: () => {
      flushSync(() => setPrinting(true));
      window.print();
    },
    days: () => save(new Blob([daysTable(days, t)], { type: "text/csv" }), file("csv")),
    groups: () => {
      const { groups } = findings.desk;
      const text = groupsTable(shares, (group) => (group < 0 ? t("In no group") : called(groups[group]) || t("Without a name")), line, name, t, { rate: desk.rate, currency: desk.currency });
      save(new Blob([text], { type: "text/csv" }), fileName(`${t("Hours per group")} ${isoDate(from)}`, "csv"));
    },
    file: async () => [new File([await drawn()], file("png"), { type: "image/png" })],
  };
  // The print command of the browser prints the report as well.
  useEffect(() => {
    const before = () => flushSync(() => setPrinting(true));
    const after = () => setPrinting(false);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);

  const [work, view, report] = [t("Work"), t("View"), t("Report")];
  useCommands([
    { id: "open", title: t("Open calendar"), group: work, keys: "mod+o", run: intake.pick },
    { id: "undo", title: t("Undo"), group: work, keys: "mod+z", run: undo, when: canUndo },
    { id: "redo", title: t("Redo"), group: work, keys: ["mod+shift+z", "mod+y"], run: redo, when: canRedo },
    { id: "take-out", title: t("Take out the chosen meeting"), group: work, keys: "delete", run: () => picked && change(picked, "out"), when: picked !== null && !out.has(picked) },
    { id: "put-back", title: t("Put everything back"), group: work, run: putBack, when: changed },
    { id: "sample", title: t("Open the sample"), group: work, run: startOver, when: !untouched },
    { id: "picture", title: t("Save as a picture"), group: report, keys: "mod+s", run: outs.picture, when: !drawing },
    { id: "copy-picture", title: t("Copy the picture"), group: report, run: outs.copyPicture },
    { id: "print", title: t("Print or save as PDF"), group: report, run: outs.print },
    { id: "csv-days", title: t("Days as CSV"), group: report, run: outs.days },
    { id: "csv-groups", title: t("Hours per group as CSV"), group: report, run: outs.groups },
    ...kinds.map(({ kind, name: title }) => ({ id: `show-${kind}`, title: t("Show the {period}", { period: t(title).toLocaleLowerCase(lang) }), group: view, run: () => show(kind), when: period.kind !== kind })),
    { id: "titles", title: hidden ? t("Show titles") : t("Hide titles"), group: view, run: () => setHidden(!hidden) },
    { id: "deselect", title: t("Let go of the meeting"), group: view, keys: "escape", run: () => setPicked(null), when: picked !== null, onlyKeys: true },
  ]);

  // ---- Words for the figures ----
  const dayText = (day: number) => {
    const one = load.days[day - load.days[0].day];
    return one ? `${words.day(day)}: ${one.works ? t("{busy} in meetings, {whole} left in one piece", { busy: words.hoursText(one.busy), whole: words.hoursText(one.whole) }) : t("not a working day")}` : words.day(day);
  };
  const booked = totals.capacity ? totals.now.busy / totals.capacity : 0;
  const matched = matches ? series.filter(({ key }) => matches(key)) : null;
  const summary = matched
    ? `${words.count(matched.reduce((sum, one) => sum + one.times, 0), "{count} event", "{count} events")}, ${words.hoursText(matched.reduce((sum, one) => sum + one.minutes, 0))}`
    : [
        words.count(totals.meetings, "{count} event", "{count} events"),
        t("{percent} of working hours booked", { percent: words.percent(booked) }),
        ...(totals.overlap > 0 ? [t("{time} in overlapping bookings", { time: words.duration(totals.overlap) })] : []),
        ...(totals.outside > 0 ? [t("{time} outside working hours", { time: words.duration(totals.outside) })] : []),
      ].join(", ");
  const chosen = picked ? series.find(({ key }) => key === picked) : undefined;
  const settingsText = `${words.time(settings.from)}\u2013${words.time(settings.until)}`;
  const names = desk.calendars.filter(({ on }) => on).map(called).join(", ");

  const calendarsPane = (
    <Calendars
      words={words}
      calendars={desk.calendars}
      sample={sample}
      onCalendars={(calendars) => set((now) => ({ ...now, calendars }))}
      onOpen={intake.pick}
      onSample={() => {
        startOver();
        setPicked(null);
      }}
    />
  );
  const hoursPane = (
    <Hours
      words={words}
      settings={settings}
      daysOff={ofYear.daysOff}
      rate={desk.rate}
      currency={desk.currency}
      onSettings={(part) => set((now) => withSettings(now, part))}
      onRate={(rate) => set((now) => ({ ...now, rate }), "rate")}
      onCurrency={(currency) => set((now) => ({ ...now, currency }))}
    />
  );
  const lean: CSSProperties | undefined = changed ? { fontVariationSettings: '"slnt" -12' } : undefined;

  return (
    <div className="desk" data-panel={panel}>
      {intake.field}
      <h1 className="sr">Editor</h1>

      <div className="bar" role="toolbar" aria-label="Workspace">
        <button type="button" className="btn open" onClick={intake.pick}>
          <FolderOpen size={20} strokeWidth={2} aria-hidden="true" />
          <span>Open calendar</span>
        </button>
        <Pop
          className="btn quiet calendars-button"
          title="Calendars"
          label={
            <>
              <CalendarDays size={20} strokeWidth={2} aria-hidden="true" />
              <span data-user-content="">{names || t("No calendar")}</span>
            </>
          }
        >
          <h2>Calendars</h2>
          {calendarsPane}
        </Pop>
        <Pop
          className="btn quiet hours-button"
          title="Working hours"
          label={
            <>
              <Clock size={20} strokeWidth={2} aria-hidden="true" />
              <span translate="no">{settingsText}</span>
            </>
          }
        >
          <h2>What counts as work</h2>
          {hoursPane}
        </Pop>
        <div className="find">
          <Search size={19} strokeWidth={2} aria-hidden="true" />
          <input type="search" data-search-field="" aria-label="Filter titles" placeholder="Filter titles" value={filter} onChange={(event) => setFilter(event.currentTarget.value)} />
        </div>
        <button type="button" className="round" aria-pressed={hidden} aria-label={hidden ? "Show titles" : "Hide titles"} title={hidden ? "Show titles" : "Hide titles"} onClick={() => setHidden(!hidden)}>
          {hidden ? <EyeOff size={21} strokeWidth={2} aria-hidden="true" /> : <Eye size={21} strokeWidth={2} aria-hidden="true" />}
        </button>
        <span className="bar-end">
          <button type="button" className="round" aria-label="Undo" title="Undo" onClick={undo} disabled={!canUndo}>
            <Undo2 size={21} strokeWidth={2} aria-hidden="true" />
          </button>
          <button type="button" className="round" aria-label="Redo" title="Redo" onClick={redo} disabled={!canRedo}>
            <Redo2 size={21} strokeWidth={2} aria-hidden="true" />
          </button>
          <SaveMenu outs={outs} titles={titles} onTitles={setTitles} line={line} onLine={setLine} busy={drawing} disabled={findings.empty} />
        </span>
      </div>

      {progress ? (
        <div className="reading" role="status">
          <span translate="no">{progress.all ? t("Reading {name}: {done} of {all}", { name: progress.name, done: words.number(progress.done), all: words.number(progress.all) }) : t("Reading {name}", { name: progress.name })}</span>
          <progress max={progress.all || undefined} value={progress.all ? progress.done : undefined} aria-label="Reading…" />
          <button type="button" className="plain" onClick={cancel}>
            Cancel
          </button>
        </div>
      ) : null}

      <section className="band" aria-label="The year">
        <div className="band-side">
          <p className="band-year">
            <button type="button" className="round" aria-label="Year before" onClick={() => leap(-1)} disabled={year <= Math.min(...years, year)}>
              <ChevronLeft size={22} strokeWidth={2} aria-hidden="true" />
            </button>
            <strong translate="no">{words.year(year)}</strong>
            <button type="button" className="round" aria-label="Year after" onClick={() => leap(1)} disabled={year >= Math.max(...years, year)}>
              <ChevronRight size={22} strokeWidth={2} aria-hidden="true" />
            </button>
          </p>
          <fieldset className="kinds">
            <legend className="sr">Show</legend>
            {kinds.map(({ kind, name: title }) => (
              <button key={kind} type="button" aria-pressed={period.kind === kind} onClick={() => show(kind)}>
                {title}
              </button>
            ))}
          </fieldset>
        </div>
        <div className="band-field">
          <Field
            words={words}
            load={load}
            chosen={range}
            day={period.day}
            label={t("Day of the year")}
            textOf={dayText}
            onPick={(day) => (period.kind === "year" ? show("week", day) : go(day))}
            onPoint={setOverDay}
            onMonth={(day) => show("month", day)}
            monthLabel={(day) => t("Show {month}", { month: words.monthYear(day) })}
          />
          <p className="band-day" aria-hidden="true" translate="no">
            {overDay === null ? "" : dayText(overDay)}
          </p>
        </div>
      </section>

      <div className="plane">
        <section className="dial-pane" aria-label="The dial">
          <div className="corner start" translate="no">
            <strong>{heading}</strong>
            <span>{typical ? t("A typical week") : words.range(range)}</span>
          </div>
          <div className="corner end">
            <button type="button" className="round" aria-label="Back" onClick={() => move(-1)}>
              <ChevronLeft size={26} strokeWidth={2} aria-hidden="true" />
            </button>
            <button type="button" className="round" aria-label="Forward" onClick={() => move(1)}>
              <ChevronRight size={26} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
          <Dial
            words={words}
            settings={settings}
            days={rings}
            habits={typical}
            open={single ? rings.findIndex(({ day }) => day === period.day) : -1}
            load={load}
            range={range}
            picked={hover?.key ?? pointed ?? picked}
            matches={matches}
            out={out}
            titleOf={single ? (entry) => titleOf(entry.placed.key, entry.placed.meeting) : undefined}
            label={name}
            valueText={`${name}: ${t("{busy} in meetings, {whole} left in one piece", { busy: words.hoursText(totals.after.busy), whole: words.hoursText(totals.after.whole) })}`}
            onTurn={(day) => go(period.kind === "week" ? mondayOf(day) : day)}
            onHover={setHover}
            onPick={(key) => setPicked(picked === key ? null : key)}
            onFold={(key, gone) => change(key, gone ? "out" : null)}
          >
            {hover ? (
              <>
                <p>
                  <span className="says name">{titleOf(hover.key, hover.entry.placed.meeting)}</span>
                </p>
                <p>
                  <span className="says">
                    {words.weekday(weekdayOf(hover.day), "short")} {words.time(hover.entry.now[0])}
                    {"\u2013"}
                    {words.time(hover.entry.now[1])}
                  </span>
                  {hover.entry.placed.meeting.organiser && !hidden ? <span className="says quiet">{hover.entry.placed.meeting.organiser}</span> : null}
                </p>
              </>
            ) : (
              <>
                <p>
                  <span className="says">{t("in meetings")}</span>
                  <span className="figure" style={{ fontWeight: weight(totals.after.busy / Math.max(1, totals.capacity)), ...lean }}>
                    {words.hours(totals.after.busy).value}
                    <small>{words.hours(0).unit}</small>
                  </span>
                </p>
                <p>
                  <span className="figure" style={{ fontWeight: weight(totals.after.whole / Math.max(1, totals.capacity)), ...lean }}>
                    {words.hours(totals.after.whole).value}
                    <small>{words.hours(0).unit}</small>
                  </span>
                  <span className="says">{t("left in one piece")}</span>
                </p>
              </>
            )}
          </Dial>
          {chosen ? (
            <div className="chosen">
              <b data-user-content="">{titleOf(chosen.key, chosen)}</b>
              <span translate="no">
                {words.count(chosen.times, "{count} time", "{count} times")}, {words.hoursText(chosen.minutes)}
              </span>
              <button type="button" className="btn" onClick={() => toggleOut(chosen.key)}>
                {out.has(chosen.key) ? "Put back" : "Take out"}
              </button>
              <button type="button" className="round" aria-label="Close" onClick={() => setPicked(null)}>
                <X size={20} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </section>

        <section className="pane planned" aria-labelledby="planned">
          <header>
            <h2 id="planned">Planned</h2>
            <p translate="no">{summary}</p>
            <div role="tablist" aria-label="Lists" className="tabs">
              {tabs.map(({ tab: one, name: title }) => (
                <button
                  key={one}
                  id={`tab-${one}`}
                  type="button"
                  role="tab"
                  aria-selected={tab === one}
                  aria-controls="list"
                  tabIndex={tab === one ? 0 : -1}
                  onClick={() => setTab(one)}
                  onKeyDown={(event) => {
                    const by = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
                    if (!by) return;
                    const next = tabs[(tabs.findIndex((entry) => entry.tab === tab) + by + tabs.length) % tabs.length].tab;
                    setTab(next);
                    document.getElementById(`tab-${next}`)?.focus();
                  }}
                >
                  {title}
                </button>
              ))}
            </div>
          </header>
          <div id="list" role="tabpanel" aria-labelledby={`tab-${tab}`} className="scroll">
            {tab === "meetings" ? (
              <Meetings
                words={words}
                series={series}
                matches={matches}
                whatIf={whatIf}
                heads={desk.heads}
                rate={desk.rate}
                currency={desk.currency}
                hidden={hidden}
                picked={picked}
                onPick={setPicked}
                onPoint={setPointed}
                onChange={change}
                onHeads={(key, people) => set((now) => ({ ...now, heads: new Map(now.heads).set(key, people) }), `heads ${key}`)}
              />
            ) : tab === "groups" ? (
              <Groups words={words} groups={desk.groups} shares={shares} series={series} groupOf={groupOf} calendars={desk.calendars} weeks={(until - from) / 7} onGroups={(groups, label) => set((now) => ({ ...now, groups }), label)} />
            ) : (
              <Days words={words} days={days} settings={settings} chosen={single ? period.day : null} onDay={(day) => show("day", day)} />
            )}
          </div>
        </section>

        <section className="pane left-pane" aria-labelledby="left-over">
          <header>
            <h2 id="left-over">Left over</h2>
          </header>
          <div className="scroll">
            <LeftOver
              words={words}
              totals={totals}
              ofYear={ofYear}
              weeks={weeks}
              range={range}
              least={settings.least}
              whatIf={whatIf}
              changed={changed}
              series={series}
              hidden={hidden}
              onLeast={(least) => set((now) => withSettings(now, { least }), "least")}
              onCut={(cut) => set((now) => ({ ...now, whatIf: { ...now.whatIf, cut } }), "cut")}
              onChange={change}
              onReset={putBack}
              onWeek={(monday) => show("week", Math.max(rangeOf({ kind: "year", day: period.day })[0], monday))}
            />
            <details className="how">
              <summary>How this is calculated</summary>
              <p>Only working hours on working days count. When meetings overlap, the time they share counts once. A free stretch counts when it is at least as long as you say above; then all of it counts.</p>
              <p>A meeting breaks up as many hours as would come back in one piece if it did not exist: its own time, and the gaps around it that are too short to use. Meetings are never made shorter than five minutes.</p>
            </details>
          </div>
        </section>

        <section className="pane filters-pane" aria-label="Filters">
          <div className="scroll">
            <h2>Calendars</h2>
            {calendarsPane}
            <h2>What counts as work</h2>
            {hoursPane}
          </div>
        </section>
      </div>

      <nav className="deck" aria-label="Panels">
        {(
          [
            ["dial", "Dial", <DialMark key="dial" />],
            ["planned", "Planned", <PlannedMark key="planned" />],
            ["left", "Left over", <LeftMark key="left" />],
            ["filters", "Filters", <SlidersHorizontal key="filters" size={23} strokeWidth={2} aria-hidden="true" />],
          ] as const
        ).map(([one, title, mark]) => (
          <button key={one} type="button" aria-pressed={panel === one} onClick={() => setPanel(one)}>
            {mark}
            <span>{title}</span>
          </button>
        ))}
      </nav>

      <div ref={sheet} className="print" aria-hidden="true">
        {printing ? <Sheet words={words} findings={findings} period={period} titles={titles} /> : null}
      </div>
    </div>
  );
}
