// Reads calendars away from the page, so a file with ten years in it does not
// stop anyone from scrolling.
import { CalendarError, type Reading, readCalendar } from "./ical";
import { messages } from "./messages";
import { isZip, openZip } from "./zip";

export type Task = { files: { name: string; bytes: ArrayBuffer }[]; through: number };
export type News =
  | { kind: "progress"; name: string; done: number; all: number }
  | { kind: "calendar"; name: string; reading: Reading }
  | { kind: "problem"; name: string; message: string }
  | { kind: "done" };

const say = (news: News) => self.postMessage(news);

function decode(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

self.addEventListener("message", async ({ data }: MessageEvent<Task>) => {
  for (const file of data.files) {
    try {
      const bytes = new Uint8Array(file.bytes);
      let parts = [{ name: file.name, bytes: async () => bytes }];
      if (isZip(bytes)) {
        parts = openZip(bytes).filter(({ name }) => /\.ics$/i.test(name));
        if (!parts.length) throw new CalendarError(messages.other);
      }
      // In a ZIP with several calendars, an empty one is no reason to complain.
      let good = 0;
      let last: unknown;
      for (const part of parts) {
        try {
          say({ kind: "progress", name: part.name, done: 0, all: 0 });
          const reading = readCalendar(decode(await part.bytes()), data.through, (done, all) => say({ kind: "progress", name: part.name, done, all }));
          say({ kind: "calendar", name: part.name, reading });
          good += 1;
        } catch (error) {
          last = error;
        }
      }
      if (!good) throw last;
    } catch (error) {
      say({ kind: "problem", name: file.name, message: error instanceof CalendarError ? error.message : messages.failed });
    }
  }
  say({ kind: "done" });
});
