"use client";
// The workspace: the year across the top, the chosen days on the dial, and to
// the right of its horizon what is planned above and what is left over below.
import { SlidersHorizontal } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { t } from "@/i18n";
import { toast, useCommands, useIntake } from "@/kit";
import { periodName, Sheet } from "@/report/Sheet";
import { asItIs, type Calendar } from "@/time/calendar";
import { calendarFiles } from "@/time/reader";
import { DialMark, LeftMark, PlannedMark } from "@/ui/marks";
import { useLocale } from "@/use-locale";
import { shown, wordsIn } from "@/words";
import { Bar } from "./Bar";
import { DialPane } from "./DialPane";
import { olderOf, openingPeriod, withCalendars, withChange, withSettings } from "./desk";
import { Calendars, Hours } from "./Filters";
import { LeftOver } from "./LeftOver";
import { Planned } from "./Planned";
import type { Named, Scene } from "./scene";
import { useArrival } from "./use-arrival";
import { useDesk, useFindings } from "./use-desk";
import { useFiles } from "./use-files";
import { useReport } from "./use-report";
import { kinds, YearBand } from "./YearBand";
import "./editor.css";

const panels = [
  ["dial", "Dial", <DialMark key="dial" />],
  ["planned", "Planned", <PlannedMark key="planned" />],
  ["left", "Left over", <LeftMark key="left" />],
  ["filters", "Filters", <SlidersHorizontal key="filters" size={23} strokeWidth={2} aria-hidden="true" />],
] as const;

export function Editor() {
  const lang = useLocale();
  const words = wordsIn(lang);
  const { desk, set, reset, undo, redo, canUndo, canRedo, period, setPeriod, draft, startOver, untouched } = useDesk();
  const [filter, setFilter] = useState("");
  const [hidden, setHidden] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  /** The row of the list under the pointer. */
  const [pointed, setPointed] = useState<string | null>(null);
  const [tall, setTall] = useState(false);
  /** What a phone shows, one at a time. */
  const [panel, setPanel] = useState<(typeof panels)[number][0]>("dial");

  const findings = useFindings(desk, period, filter);
  const { series, changed, sample } = findings;
  const name = periodName(words, period, findings.range);
  const report = useReport({ findings, name });

  /** Without titles, a meeting is known by its place in the list by hours. */
  const numbers = useMemo(() => (hidden ? new Map([...series].sort((a, b) => b.minutes - a.minutes).map(({ key }, index) => [key, index + 1])) : undefined), [hidden, series]);
  const titleOf = useCallback(
    (one: Named) => {
      if (!numbers) return shown(one);
      const number = numbers.get(one.key);
      return number ? t("Meeting {number}", { number: words.number(number) }) : t("Another meeting");
    },
    [numbers, words],
  );
  const out = useMemo(() => new Set([...desk.whatIf.changes].filter(([, change]) => change === "out").map(([key]) => key)), [desk.whatIf]);
  const scene: Scene = { words, desk, period, findings, name, hidden, titleOf, out, picked };

  const goTo = (day: number) => setPeriod({ ...period, day });
  const takeOut = (key: string, gone: boolean) => set((now) => withChange(now, key, gone ? "out" : null));
  const putBack = () => set((now) => ({ ...now, whatIf: asItIs }));
  const openSample = useCallback(() => {
    startOver();
    setPicked(null);
    setFilter("");
  }, [startOver]);

  const { progress, open, cancel } = useFiles(lang, (calendars) => {
    const older = olderOf(desk, calendars);
    set((now) => withCalendars(now, calendars, older));
    setPeriod(openingPeriod(calendars, period.kind === "day" ? "day" : "week"));
    setPicked(null);
    setFilter("");
    return older.length ? () => set((now) => ({ ...now, calendars: [...older, ...now.calendars] })) : undefined;
  });
  const intake = useIntake({ accept: calendarFiles, multiple: true, dropText: t("Drop to open the calendar"), onFiles: (files) => void open(files) });

  useArrival({ ready: draft.ready, desk, set, reset, setPeriod, onFiles: open });
  const { refused } = draft;
  useEffect(() => {
    if (refused) toast.warning(t("This browser does not keep your work."), { id: "refused", description: t("Save the report before you close the tab.") });
  }, [refused]);

  const [work, view, away] = [t("Work"), t("View"), t("Report")];
  useCommands([
    { id: "open", title: t("Open calendar"), group: work, keys: "mod+o", run: intake.pick },
    { id: "undo", title: t("Undo"), group: work, keys: "mod+z", run: undo, when: canUndo },
    { id: "redo", title: t("Redo"), group: work, keys: ["mod+shift+z", "mod+y"], run: redo, when: canRedo },
    { id: "take-out", title: t("Take out the chosen meeting"), group: work, keys: "delete", run: () => picked && takeOut(picked, true), when: picked !== null && !out.has(picked) },
    { id: "put-back", title: t("Put everything back"), group: work, run: putBack, when: changed },
    { id: "sample", title: t("Open the sample"), group: work, run: openSample, when: !untouched },
    { id: "picture", title: t("Save as a picture"), group: away, keys: "mod+s", run: report.picture, when: !report.busy && !findings.empty },
    { id: "copy-picture", title: t("Copy the picture"), group: away, run: report.copyPicture, when: !findings.empty },
    { id: "print", title: t("Print or save as PDF"), group: away, run: report.print, when: !findings.empty },
    { id: "csv-days", title: t("Days as CSV"), group: away, run: report.days },
    { id: "csv-groups", title: t("Hours per group as CSV"), group: away, run: report.groups },
    ...kinds.map(({ kind, show }) => ({ id: `show-${kind}`, title: t(show), group: view, run: () => setPeriod({ ...period, kind }), when: period.kind !== kind })),
    { id: "titles", title: hidden ? t("Show titles") : t("Hide titles"), group: view, run: () => setHidden(!hidden) },
    { id: "deselect", title: t("Let go of the meeting"), group: view, keys: "escape", run: () => setPicked(null), when: picked !== null, onlyKeys: true },
  ]);

  const calendars = <Calendars words={words} calendars={desk.calendars} sample={sample} onCalendars={(next: readonly Calendar[]) => set((now) => ({ ...now, calendars: next }))} onOpen={intake.pick} onSample={openSample} />;
  const hours = (
    <Hours
      words={words}
      settings={desk.settings}
      daysOff={findings.ofYear.daysOff}
      rate={desk.rate}
      currency={desk.currency}
      onSettings={(part) => set((now) => withSettings(now, part))}
      onRate={(rate) => set((now) => ({ ...now, rate }), "rate")}
      onCurrency={(currency) => set((now) => ({ ...now, currency }))}
    />
  );

  return (
    <div className="desk" data-panel={panel}>
      {intake.field}
      <h1 className="sr">Editor</h1>
      <Bar scene={scene} report={report} filter={filter} onFilter={setFilter} onHidden={setHidden} onOpen={intake.pick} undo={canUndo ? undo : undefined} redo={canRedo ? redo : undefined} calendars={calendars} hours={hours} />

      {progress ? (
        <div className="reading" role="status">
          <span translate="no">{progress.all ? t("Reading {name}: {done} of {all}", { name: progress.name, done: words.number(progress.done), all: words.number(progress.all) }) : t("Reading {name}", { name: progress.name })}</span>
          <progress max={progress.all || undefined} value={progress.all ? progress.done : undefined} aria-label="Reading…" />
          <button type="button" className="plain" onClick={cancel}>
            Cancel
          </button>
        </div>
      ) : null}

      <YearBand scene={scene} onPeriod={setPeriod} />
      <div className="plane" data-tall={tall ? "" : undefined}>
        <DialPane scene={scene} pointed={pointed} onDay={goTo} onPick={setPicked} onOut={takeOut} />
        <Planned scene={scene} filter={filter} onFilter={setFilter} tall={tall} onTall={setTall} onDesk={set} onPick={setPicked} onPoint={setPointed} onDay={(day) => setPeriod({ kind: "day", day })} />
        <LeftOver scene={scene} onDesk={set} onDay={(day) => setPeriod({ kind: "week", day })} />
        {/* On a wide screen these are sheets of the bar. */}
        <section className="pane filters-pane" aria-label="Filters">
          <h2>Calendars</h2>
          {calendars}
          <label className="check">
            <input type="checkbox" checked={hidden} onChange={() => setHidden(!hidden)} />
            <span>Hide titles</span>
          </label>
          <h2>What counts as work</h2>
          {hours}
        </section>
      </div>

      <nav className="deck" aria-label="Panels">
        {panels.map(([one, title, mark]) => (
          <button
            key={one}
            type="button"
            aria-pressed={panel === one}
            onClick={() => {
              setPanel(one);
              window.scrollTo({ top: 0, behavior: "instant" });
            }}
          >
            {mark}
            <span>{title}</span>
          </button>
        ))}
      </nav>

      <div ref={report.place} className="print" aria-hidden="true">
        {report.printing ? <Sheet words={words} findings={findings} period={period} titles={report.titles} /> : null}
      </div>
    </div>
  );
}
