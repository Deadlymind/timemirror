// Reads calendars away from the page, so a file with ten years in it does not
// stop anyone from scrolling.
import { CalendarError, type Reading, readCalendar } from "./ical";
import { messages } from "./messages";
import { isZip, openZip, type Packed } from "./zip";

export type Task = { files: { name: string; bytes: ArrayBuffer }[]; through: number };
export type News =
  | { kind: "progress"; name: string; done: number; all: number }
  | { kind: "calendar"; name: string; reading: Reading }
  | { kind: "problem"; name: string; message: string }
  | { kind: "done" };

const say = (news: News) => self.postMessage(news);
/** A file, or one of the calendars in an archive, that cannot be used. */
const complain = (name: string, error: unknown) => say({ kind: "problem", name, message: error instanceof CalendarError ? error.message : messages.failed });

function decode(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** A calendar is one part, and an archive has one for each calendar in it. */
function partsOf(name: string, bytes: Uint8Array<ArrayBuffer>): Packed[] {
  if (!isZip(bytes)) return [{ name, bytes: async () => bytes }];
  const parts = openZip(bytes).filter((part) => /\.(ics|ical)$/i.test(part.name));
  if (!parts.length) throw new CalendarError(messages.archive);
  return parts;
}

self.addEventListener("message", async ({ data }: MessageEvent<Task>) => {
  for (const file of data.files) {
    let parts: Packed[] = [];
    try {
      parts = partsOf(file.name, new Uint8Array(file.bytes));
    } catch (error) {
      complain(file.name, error);
    }
    for (const { name, bytes } of parts) {
      const tell = (done: number, all: number) => say({ kind: "progress", name, done, all });
      try {
        tell(0, 0);
        say({ kind: "calendar", name, reading: readCalendar(decode(await bytes()), data.through, tell) });
      } catch (error) {
        complain(name, error);
      }
    }
  }
  say({ kind: "done" });
});
