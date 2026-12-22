"use client";
// Everything that leaves the app: the picture, the print, and the tables.
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { t } from "@/i18n";
import { copy, fileName, save, toast } from "@/kit";
import { pictureOf } from "@/report/picture";
import { isoDate } from "@/time/clock";
import { daysTable, groupsTable, type Line } from "@/time/csv";
import { called } from "@/words";
import type { Scene } from "./scene";

export function useReport({ findings, name }: Pick<Scene, "findings" | "name">) {
  /** Show the titles of meetings in the report. */
  const [titles, setTitles] = useState(false);
  /** What a line of the table of groups stands for. */
  const [line, setLine] = useState<Line>("day");
  const [busy, setBusy] = useState(false);
  const [printing, setPrinting] = useState(false);
  /** The place on the page where the report is drawn. */
  const place = useRef<HTMLDivElement>(null);
  const from = isoDate(findings.range[0]);
  const file = (ending: string) => fileName(`${t("calendar-report")} ${from}`, ending);

  /** Puts the report on the page, hands over its drawing, and takes it away again. */
  const drawn = async () => {
    flushSync(() => setPrinting(true));
    const svg = place.current?.querySelector<SVGSVGElement>("svg.sheet");
    if (!svg) throw new Error("no report");
    try {
      return await pictureOf(svg);
    } finally {
      setPrinting(false);
    }
  };
  const failed = () => toast.error(t("The picture could not be made."), { description: t("Print the report instead, it needs no picture.") });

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

  const table = (text: string) => new Blob([text], { type: "text/csv" });
  return {
    titles,
    setTitles,
    line,
    setLine,
    busy,
    printing,
    place,
    picture: () => {
      setBusy(true);
      drawn()
        .then((blob) => save(blob, file("png")), failed)
        .finally(() => setBusy(false));
    },
    copyPicture: () => void copy(drawn(), t("Copied the picture")),
    print: () => {
      flushSync(() => setPrinting(true));
      window.print();
    },
    files: async () => [new File([await drawn()], file("png"), { type: "image/png" })],
    days: () => save(table(daysTable(findings.days, t)), file("csv")),
    groups: () => {
      const { groups, rate, currency } = findings.desk;
      const nameOf = (group: number) => (group < 0 ? t("In no group") : called(groups[group]) || t("Without a name"));
      save(table(groupsTable(findings.plan.shares, nameOf, line, name, t, { rate, currency })), fileName(`${t("Hours per group")} ${from}`, "csv"));
    },
  };
}
export type Report = ReturnType<typeof useReport>;
