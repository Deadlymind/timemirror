// Reads the files of a ZIP archive. Google hands out calendars that way, one
// file for each calendar. Unpacking is the browser's own.

export type Packed = { name: string; bytes: () => Promise<Uint8Array<ArrayBuffer>> };

class ZipError extends Error {}

const END = 0x06054b50;
const ENTRY = 0x02014b50;
const LOCAL = 0x04034b50;
/** More than this out of one archive is not a calendar. */
const LIMIT = 200 * 1024 * 1024;

export const isZip = (bytes: Uint8Array): boolean => bytes.length > 21 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] < 9;

async function unpack(data: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const reader = stream.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > LIMIT) {
      await reader.cancel();
      throw new ZipError("too large");
    }
    parts.push(value);
  }
  const whole = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    whole.set(part, at);
    at += part.length;
  }
  return whole;
}

export function openZip(bytes: Uint8Array<ArrayBuffer>): Packed[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // The table of contents is announced at the very end, behind a comment of up to 64 KB.
  let end = bytes.length - 22;
  const lowest = Math.max(0, end - 65_535);
  while (end >= lowest && view.getUint32(end, true) !== END) end -= 1;
  if (end < lowest) throw new ZipError("no table of contents");
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const files: Packed[] = [];
  for (let index = 0; index < count; index += 1) {
    if (at + 46 > bytes.length || view.getUint32(at, true) !== ENTRY) throw new ZipError("damaged");
    const flags = view.getUint16(at + 8, true);
    const method = view.getUint16(at + 10, true);
    const size = view.getUint32(at + 20, true);
    const [nameSize, extraSize, noteSize] = [28, 30, 32].map((offset) => view.getUint16(at + offset, true));
    const start = view.getUint32(at + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameSize));
    at += 46 + nameSize + extraSize + noteSize;
    const last = name.split("/").at(-1) ?? "";
    // Folders have no name of their own here. A Mac adds a shadow of every file, "__MACOSX/._name".
    if (!last || last.startsWith("._")) continue;
    files.push({
      name: last,
      bytes: async () => {
        if (flags & 1) throw new ZipError("locked");
        if (start + 30 > bytes.length || view.getUint32(start, true) !== LOCAL) throw new ZipError("damaged");
        const from = start + 30 + view.getUint16(start + 26, true) + view.getUint16(start + 28, true);
        const data = bytes.subarray(from, from + size);
        if (method === 0) return data;
        if (method === 8) return unpack(data);
        throw new ZipError("unknown packing");
      },
    });
  }
  return files;
}
