"use client";
import { ClipboardCopy, FileSpreadsheet, Image, Printer } from "lucide-react";
import { SendMenu } from "@/kit";
import type { Line } from "@/time/csv";
import { closePop, Pop } from "@/ui/Pop";

export type Outs = {
  picture: () => void;
  copyPicture: () => void;
  print: () => void;
  days: () => void;
  groups: () => void;
  file: () => Promise<File[]>;
};

export function SaveMenu({ outs, titles, onTitles, line, onLine, busy, disabled }: { outs: Outs; titles: boolean; onTitles: (titles: boolean) => void; line: Line; onLine: (line: Line) => void; busy: boolean; disabled: boolean }) {
  const item = (run: () => void) => () => {
    closePop();
    run();
  };
  return (
    <Pop className="btn primary save" label={busy ? "Drawing the report" : "Save report"} title="Save report" disabled={disabled || busy} sheet="saves">
      <button type="button" className="save-item" onClick={item(outs.picture)}>
        <Image size={24} strokeWidth={1.9} aria-hidden="true" />
        <span>
          <b>Save as a picture</b>
          <small>The dial, the year and the groups on one page</small>
        </span>
      </button>
      <button type="button" className="save-item" onClick={item(outs.copyPicture)}>
        <ClipboardCopy size={24} strokeWidth={1.9} aria-hidden="true" />
        <span>
          <b>Copy the picture</b>
          <small>To paste it into a message or a slide</small>
        </span>
      </button>
      <button type="button" className="save-item" onClick={item(outs.print)}>
        <Printer size={24} strokeWidth={1.9} aria-hidden="true" />
        <span>
          <b>Print or save as PDF</b>
          <small>Opens the print dialog of your browser</small>
        </span>
      </button>
      <label className="check">
        <input type="checkbox" checked={titles} onChange={() => onTitles(!titles)} />
        <span>
          Show the titles of meetings
          <small>Off, nobody can see what the meetings were about.</small>
        </span>
      </label>
      <hr />
      <button type="button" className="save-item" onClick={item(outs.groups)}>
        <FileSpreadsheet size={24} strokeWidth={1.9} aria-hidden="true" />
        <span>
          <b>Hours per group as CSV</b>
          <small>For a time sheet or an invoice</small>
        </span>
      </button>
      <label className="line">
        <span>One line for each</span>
        <select value={line} onChange={(event) => onLine(event.currentTarget.value as Line)}>
          <option value="day">day</option>
          <option value="month">month</option>
          <option value="all">group</option>
        </select>
      </label>
      <button type="button" className="save-item" onClick={item(outs.days)}>
        <FileSpreadsheet size={24} strokeWidth={1.9} aria-hidden="true" />
        <span>
          <b>Days as CSV</b>
          <small>Daily totals before and after, without titles</small>
        </span>
      </button>
      <SendMenu like={{ name: "calendar-report.png", type: "image/png" }} make={outs.file} className="btn" />
    </Pop>
  );
}
