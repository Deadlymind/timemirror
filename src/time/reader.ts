// Hands files to the worker that reads them, and collects what it finds.
import type { Calendar } from "./calendar";
import { messages } from "./messages";
import type { News, Task } from "./reader.worker";

export type Progress = { name: string; done: number; all: number };
export type Problem = { name: string; message: string };
export type Found = { calendars: Calendar[]; problems: Problem[] };

/** What a file field accepts. */
export const calendarFiles = ".ics,.ical,.ifb,.zip,text/calendar";
/** In megabytes. */
export const largest = 40;
/** A worker that says nothing for this long is caught in a rule without an end. */
const patience = 60_000;

const titleOf = (name: string) => name.replace(/\.(ics|zip)$/i, "").trim() || name;

/** Reads iCalendar files, or ZIP archives of them. Repeats are followed to the end of next year. */
export async function readFiles(files: readonly File[], tell: (progress: Progress) => void, signal: AbortSignal): Promise<Found> {
  const problems: Problem[] = [];
  const good = files.filter((file) => {
    if (file.size <= largest * 1024 * 1024) return true;
    problems.push({ name: file.name, message: messages.large });
    return false;
  });
  const calendars: Calendar[] = [];
  if (!good.length) return { calendars, problems };
  const buffers = await Promise.all(good.map(async (file) => ({ name: file.name, bytes: await file.arrayBuffer() })));
  signal.throwIfAborted();

  const worker = new Worker(new URL("./reader.worker.ts", import.meta.url), { type: "module" });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await new Promise<void>((resolve, reject) => {
      const failed = () => reject(new Error("The reader stopped."));
      const wait = () => {
        clearTimeout(timer);
        timer = setTimeout(failed, patience);
      };
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      worker.addEventListener("error", failed);
      worker.addEventListener("messageerror", failed);
      worker.addEventListener("message", ({ data }: MessageEvent<News>) => {
        wait();
        if (data.kind === "progress") tell(data);
        else if (data.kind === "problem") problems.push({ name: data.name, message: data.message });
        else if (data.kind === "calendar") calendars.push({ ...data.reading, id: crypto.randomUUID(), on: true, name: data.reading.name || titleOf(data.name) });
        else resolve();
      });
      wait();
      const task: Task = { files: buffers, through: new Date().getFullYear() + 1 };
      worker.postMessage(task, buffers.map(({ bytes }) => bytes));
    });
  } finally {
    clearTimeout(timer);
    worker.terminate();
  }
  return { calendars, problems };
}
