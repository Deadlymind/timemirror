"use client";
// Opens calendar files: reads them in a worker, shows how far it is, and says
// what came of it. Whatever was left out is named, each thing on its own line.
import { useCallback, useEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { toast } from "@/kit";
import type { Calendar } from "@/time/calendar";
import { messages } from "@/time/messages";
import { type Progress, readFiles } from "@/time/reader";
import { closePop } from "@/ui/Pop";
import { called, wordsIn } from "@/words";
import { notesOn } from "./notes";

/** Long enough to read a few lines. */
const slowly = 20_000;

/** `onCalendars` puts them on the desk. When they took the place of older ones, it hands back a way to keep both. */
export function useFiles(lang: string, onCalendars: (calendars: Calendar[]) => (() => void) | undefined) {
  const [progress, setProgress] = useState<Progress | null>(null);
  const work = useRef<AbortController | null>(null);
  const take = useRef(onCalendars);
  useEffect(() => {
    take.current = onCalendars;
  });
  useEffect(() => () => work.current?.abort(), []);

  const open = useCallback(
    async (files: readonly File[]) => {
      // A sheet would lie over everything that is said here.
      closePop();
      work.current?.abort();
      const mine = new AbortController();
      work.current = mine;
      setProgress({ name: files[0]?.name ?? "", done: 0, all: 0 });
      try {
        const { calendars, problems } = await readFiles(files, (now) => work.current === mine && setProgress(now), mine.signal);
        const failed = problems.map(({ name, message }) => t("{name} was not opened. {reason}", { name, reason: t(message) }));
        if (calendars.length) {
          const keep = take.current(calendars);
          const notes = [...calendars.flatMap((one) => notesOn(wordsIn(lang), one, calendars.length > 1)), ...failed];
          toast.success(t("Opened {name}", { name: calendars.map(called).join(", ") }), {
            id: "opened",
            description: keep ? t("It took the place of the older one with this name.") : undefined,
            more: <Lines of={notes} />,
            action: keep ? { label: t("Keep both"), onClick: keep } : undefined,
            duration: notes.length > 1 || keep ? slowly : undefined,
          });
        } else if (problems.length === 1) toast.error(t("{name} was not opened.", { name: problems[0].name }), { id: "opened", description: t(problems[0].message), duration: slowly });
        else if (failed.length) toast.error(t("None of these calendars could be opened."), { id: "opened", more: <Lines of={failed} />, duration: slowly });
      } catch {
        if (!mine.signal.aborted) toast.error(t("The calendar could not be read."), { id: "opened", description: t(messages.failed), duration: slowly });
      } finally {
        if (work.current === mine) {
          work.current = null;
          setProgress(null);
        }
      }
    },
    [lang],
  );
  const cancel = useCallback(() => {
    work.current?.abort();
    work.current = null;
    setProgress(null);
  }, []);
  return { progress, open, cancel };
}

const Lines = ({ of }: { of: readonly string[] }) => (
  <ul className="notes">
    {of.map((one) => (
      <li key={one}>{one}</li>
    ))}
  </ul>
);
