// Finds the place for a title on the block of its meeting. Long meetings carry
// it along the ring. Short ones are narrow, so there it runs along the ray.
import { broken } from "../ui/letters";

/** Sizes in units of the drawing: for a dial with room, a small one, and one on a phone. */
export const nameSizes = { roomy: [26, 23, 21], tight: [32, 28, 26, 24], tiny: [38, 34, 31] } as const;
export type Room = keyof typeof nameSizes;

export type Placed = {
  size: number;
  /** Distance from one line to the next. */
  step: number;
  /** It runs along the ray and not along the ring. */
  turned: boolean;
  lines: string[];
};

const LEADING = 0.98;
const isCut = (line: string) => line.endsWith("…");
/** How much of a title can be read. A word that is cut counts for little. */
const readable = (lines: readonly string[]) => lines.reduce((sum, line) => sum + line.length * (isCut(line) ? 0.3 : 1), 0);

/** Where the lines of a title along the ring have their feet. */
export const feetOf = (outer: number, size: number, line: number): number => outer - 8 - size * 0.76 - line * size * LEADING;

function lay(title: string, [a, b]: readonly [number, number], [inner, outer]: readonly [number, number], size: number): Placed {
  const step = size * LEADING;
  const arc = (r: number) => (((b - a) * Math.PI) / 180) * r;
  const rows = (room: number) => Math.max(0, Math.floor(room / step));
  const along = broken(
    title,
    Array.from({ length: rows(outer - inner - 12) }, (_, line) => (arc(feetOf(outer, size, line)) - 14) / size),
  );
  const across = broken(
    title,
    Array.from({ length: rows(arc(inner)) }, () => (outer - inner - 16) / size),
  );
  const turned = readable(across) > readable(along);
  return { size, step, turned, lines: turned ? across : along };
}

/** The largest size at which the whole title fits, or as much of it as there is room for. Null when that is nothing. */
export function place(title: string, angles: readonly [from: number, until: number], ring: readonly [inner: number, outer: number], room: Room): Placed | null {
  const tries = nameSizes[room].map((size) => lay(title, angles, ring, size));
  const best = tries.find(({ lines }) => lines.length && !lines.some(isCut)) ?? tries.reduce((most, one) => (readable(one.lines) > readable(most.lines) ? one : most));
  return best.lines.length ? best : null;
}
