"use client";
// The row of tools: what is open, what counts as work, and the way out.
import { CalendarDays, Clock, Eye, EyeOff, FolderOpen, Redo2, Search, Undo2 } from "lucide-react";
import type { ReactNode } from "react";
import { t } from "@/i18n";
import { Pop } from "@/ui/Pop";
import { called } from "@/words";
import { SaveMenu } from "./SaveMenu";
import type { Scene } from "./scene";
import type { Report } from "./use-report";

export function Find({ filter, onFilter, main }: { filter: string; onFilter: (filter: string) => void; main?: boolean }) {
  return (
    <div className="find">
      <Search size={19} strokeWidth={2} aria-hidden="true" />
      <input type="search" data-search-field={main ? "" : undefined} aria-label="Filter titles" placeholder="Filter titles" value={filter} onChange={(event) => onFilter(event.currentTarget.value)} />
    </div>
  );
}

export type BarProps = {
  scene: Scene;
  report: Report;
  filter: string;
  onFilter: (filter: string) => void;
  onHidden: (hidden: boolean) => void;
  onOpen: () => void;
  undo?: () => void;
  redo?: () => void;
  calendars: ReactNode;
  hours: ReactNode;
};

export function Bar({ scene, report, filter, onFilter, onHidden, onOpen, undo, redo, calendars, hours }: BarProps) {
  const { words, desk, findings, hidden } = scene;
  const names = desk.calendars
    .filter(({ on }) => on)
    .map(called)
    .join(", ");
  return (
    <div className="bar" role="group" aria-label="Workspace">
      <button type="button" className="btn open" onClick={onOpen}>
        <FolderOpen size={20} strokeWidth={2} aria-hidden="true" />
        <span>Open calendar</span>
      </button>
      <Pop
        className="btn quiet calendars-button"
        title="Calendars"
        label={
          <>
            <CalendarDays size={20} strokeWidth={2} aria-hidden="true" />
            {names && findings.sample ? (
              <>
                <span className="long" data-user-content="">
                  {t("Sample: {names}", { names })}
                </span>
                <span className="short">Sample</span>
              </>
            ) : (
              <span data-user-content="">{names || t("No calendar")}</span>
            )}
          </>
        }
      >
        <h2>Calendars</h2>
        {calendars}
      </Pop>
      <Pop
        className="btn quiet hours-button"
        title="Working hours"
        label={
          <>
            <Clock size={20} strokeWidth={2} aria-hidden="true" />
            <span translate="no">
              {words.time(desk.settings.from)}
              {"\u2013"}
              {words.time(desk.settings.until)}
            </span>
          </>
        }
      >
        <h2>What counts as work</h2>
        {hours}
      </Pop>
      <Find filter={filter} onFilter={onFilter} main />
      <button type="button" className="round" aria-pressed={hidden} aria-label="Hide titles" title={hidden ? "Show the titles again" : "Hide titles"} onClick={() => onHidden(!hidden)}>
        {hidden ? <EyeOff size={21} strokeWidth={2} aria-hidden="true" /> : <Eye size={21} strokeWidth={2} aria-hidden="true" />}
      </button>
      <span className="bar-end">
        <button type="button" className="round" aria-label="Undo" title={undo ? "Undo" : "Nothing to undo"} onClick={undo} disabled={!undo}>
          <Undo2 size={21} strokeWidth={2} aria-hidden="true" />
        </button>
        <button type="button" className="round" aria-label="Redo" title={redo ? "Redo" : "Nothing to redo"} onClick={redo} disabled={!redo}>
          <Redo2 size={21} strokeWidth={2} aria-hidden="true" />
        </button>
        <SaveMenu report={report} empty={findings.empty} />
      </span>
    </div>
  );
}
