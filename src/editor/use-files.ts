"use client";
// Opens calendar files: reads them in a worker, shows how far it is, and says
// what came of it.
import { useCallback, useEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { toast } from "@/kit";
import type { Calendar } from "@/time/calendar";
import { messages } from "@/time/messages";
import { type Progress, readFiles } from "@/time/reader";
import { called, wordsIn } from "@/words";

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
      work.current?.abort();
      const mine = new AbortController();
      work.current = mine;
      setProgress({ name: files[0]?.name ?? "", done: 0, all: 0 });
      try {
        const { calendars, problems } = await readFiles(files, (now) => work.current === mine && setProgress(now), mine.signal);
        if (calendars.length) {
          const keep = take.current(calendars);
          const words = wordsIn(lang);
          const meetings = calendars.reduce((sum, one) => sum + one.meetings.length, 0);
          const skipped = calendars.reduce((sum, one) => sum + one.skipped, 0);
          const said = [words.count(meetings, "{count} timed event", "{count} timed events")];
          if (skipped) said.push(words.count(skipped, "{count} entry skipped", "{count} entries skipped"));
          toast.success(t("Opened {name}", { name: calendars.map(called).join(", ") }), {
            id: "opened",
            description: keep ? `${said.join(", ")}. ${t("It took the place of the older one with this name.")}` : said.join(", "),
            action: keep ? { label: t("Keep both"), onClick: keep } : undefined,
          });
        }
        for (const { name, message } of problems) toast.error(t("{name} was not opened.", { name }), { id: `problem-${name}`, description: t(message) });
      } catch {
        if (!mine.signal.aborted) toast.error(t("The calendar could not be read."), { description: t(messages.failed) });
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
