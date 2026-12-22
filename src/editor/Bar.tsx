"use client";
// The row of tools: what is open, what counts as work, and the way out.
import { CalendarDays, Clock, EllipsisVertical, FolderOpen, Redo2, RotateCcw, Search, Undo2 } from "lucide-react";
import type { ReactNode } from "react";
import { t } from "@/i18n";
import { closePop, Pop } from "@/ui/Pop";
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

type BarProps = {
  scene: Scene;
  report: Report;
  filter: string;
  onFilter: (filter: string) => void;
  onOpen: () => void;
  /** Missing while there is nothing to undo, redo or put back. */
  undo?: () => void;
  redo?: () => void;
  putBack?: () => void;
  onHidden: (hidden: boolean) => void;
  /** Shows the sample, or the calendar of the visitor again. */
  onSample?: () => void;
  calendars: ReactNode;
  hours: ReactNode;
};

export function Bar({ scene, report, filter, onFilter, onOpen, undo, redo, putBack, onHidden, onSample, calendars, hours }: BarProps) {
  const { words, desk, findings, hidden } = scene;
  const names = desk.calendars
    .filter(({ on }) => on)
    .map(called)
    .join(", ");
  return (
    <section className="bar" aria-label="Workspace">
      <button type="button" className="btn open" onClick={onOpen}>
        <FolderOpen size={20} strokeWidth={2} aria-hidden="true" />
        Open calendar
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
      <span className="bar-end">
        <button type="button" className="round" aria-label="Undo" title={undo ? "Undo" : "Nothing to undo"} onClick={undo} disabled={!undo}>
          <Undo2 size={21} strokeWidth={2} aria-hidden="true" />
        </button>
        <Pop
          className="round more-button"
          title="More"
          sheet="mores"
          label={
            <>
              <EllipsisVertical size={21} strokeWidth={2} aria-hidden="true" />
              <span className="sr">More</span>
            </>
          }
        >
          <button type="button" className="more-item" title={redo ? undefined : "Nothing to redo"} onClick={redo} disabled={!redo}>
            <Redo2 size={21} strokeWidth={2} aria-hidden="true" />
            Redo
          </button>
          <button type="button" className="more-item" title={putBack ? undefined : "Nothing has been changed"} onClick={putBack} disabled={!putBack}>
            <RotateCcw size={21} strokeWidth={2} aria-hidden="true" />
            Put everything back
          </button>
          <label className="check">
            <input type="checkbox" checked={hidden} onChange={() => onHidden(!hidden)} />
            <span>
              Hide titles
              <small>Every meeting is shown as a number.</small>
            </span>
          </label>
          {onSample ? (
            <button
              type="button"
              className="more-item"
              onClick={() => {
                closePop();
                onSample();
              }}
            >
              <CalendarDays size={21} strokeWidth={2} aria-hidden="true" />
              {findings.sample ? "Back to your calendar" : "Open the sample"}
            </button>
          ) : null}
        </Pop>
        <SaveMenu report={report} empty={findings.empty} changed={findings.changed} />
      </span>
    </section>
  );
}
