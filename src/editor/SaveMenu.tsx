"use client";
import { ClipboardCopy, FileSpreadsheet, Image, Printer } from "lucide-react";
import { SendMenu } from "@/kit";
import type { Line } from "@/time/csv";
import { closePop, Pop } from "@/ui/Pop";
import type { Report } from "./use-report";

export function SaveMenu({ report, empty, changed }: { report: Report; empty: boolean; changed: boolean }) {
  const { busy, titles, setTitles, line, setLine } = report;
  const item = (run: () => void) => () => {
    closePop();
    run();
  };
  const label = busy ? (
    "Drawing the report"
  ) : (
    <>
      <span className="wide-only">Save report</span>
      <span className="narrow-only">Save</span>
    </>
  );
  return (
    <Pop className="btn primary save" label={label} title="Save report" disabled={empty || busy} why={empty ? "Switch a calendar on first" : undefined} sheet="saves">
      {changed ? <p className="saves-note">All of these show the calendar after your changes.</p> : null}
      <button type="button" className="save-item" onClick={item(report.picture)}>
        <Image size={24} strokeWidth={1.9} aria-hidden="true" />
        <span>
          <b>Save as a picture</b>
          <small>The dial, the year and the groups on one page</small>
        </span>
      </button>
      <button type="button" className="save-item" onClick={item(report.copyPicture)}>
        <ClipboardCopy size={24} strokeWidth={1.9} aria-hidden="true" />
        <span>
          <b>Copy the picture</b>
          <small>To paste it into a message or a slide</small>
        </span>
      </button>
      <button type="button" className="save-item" onClick={item(report.print)}>
        <Printer size={24} strokeWidth={1.9} aria-hidden="true" />
        <span>
          <b>Print or save as PDF</b>
          <small>Opens the print dialog of your browser</small>
        </span>
      </button>
      <label className="check">
        <input type="checkbox" checked={titles} onChange={() => setTitles(!titles)} />
        <span>
          Show the titles of meetings
          <small>Off, nobody can see what the meetings were about.</small>
        </span>
      </label>
      <hr />
      <button type="button" className="save-item" onClick={item(report.groups)}>
        <FileSpreadsheet size={24} strokeWidth={1.9} aria-hidden="true" />
        <span>
          <b>Hours per group as CSV</b>
          <small>Your own hours for a time sheet or an invoice, evenings and free days included</small>
        </span>
      </button>
      <label className="line">
        <span>One line for each</span>
        <select value={line} onChange={(event) => setLine(event.currentTarget.value as Line)}>
          <option value="day">day</option>
          <option value="month">month</option>
          <option value="all">group</option>
        </select>
      </label>
      <button type="button" className="save-item" onClick={item(report.days)}>
        <FileSpreadsheet size={24} strokeWidth={1.9} aria-hidden="true" />
        <span>
          <b>Days as CSV</b>
          <small>Daily totals before and after, without titles</small>
        </span>
      </button>
      <SendMenu like={{ name: "calendar-report.png", type: "image/png" }} make={report.files} className="btn" />
    </Pop>
  );
}
