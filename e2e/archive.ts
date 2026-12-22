import { deflateRawSync } from "node:zlib";

/** Builds a small archive by hand, so that no library has to be trusted. */
export function archive(files: { name: string; text: string; packed: boolean; locked?: boolean }[]): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const list: Uint8Array[] = [];
  let at = 0;
  for (const { name, text, packed, locked } of files) {
    const [title, plain] = [encoder.encode(name), encoder.encode(text)];
    const data = packed ? new Uint8Array(deflateRawSync(plain)) : plain;
    const head = new DataView(new ArrayBuffer(30));
    head.setUint32(0, 0x04034b50, true);
    head.setUint16(8, packed ? 8 : 0, true);
    head.setUint16(26, title.length, true);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(8, locked ? 1 : 0, true);
    entry.setUint16(10, packed ? 8 : 0, true);
    entry.setUint32(20, data.length, true);
    entry.setUint32(24, plain.length, true);
    entry.setUint16(28, title.length, true);
    entry.setUint32(42, at, true);
    parts.push(new Uint8Array(head.buffer), title, data);
    list.push(new Uint8Array(entry.buffer), title);
    at += 30 + title.length + data.length;
  }
  const size = list.reduce((sum, part) => sum + part.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, at, true);
  const all = [...parts, ...list, new Uint8Array(end.buffer)];
  const whole = new Uint8Array(all.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of all) {
    whole.set(part, offset);
    offset += part.length;
  }
  return whole;
}
