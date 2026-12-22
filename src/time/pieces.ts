// What a day is made of: the time that is taken, and the pieces between.

/** Minutes from `from` up to, but not including, `until`. */
export type Span = readonly [from: number, until: number];

export const byStart = (a: Span, b: Span): number => a[0] - b[0];

/** What is left of `spans` once `others` are cut out of them. */
export function without(spans: readonly Span[], others: readonly Span[]): Span[] {
  let left: Span[] = [...spans];
  for (const [from, until] of others) {
    left = left.flatMap(([a, b]): Span[] => {
      if (until <= a || from >= b) return [[a, b]];
      return [...(from > a ? [[a, from] as Span] : []), ...(until < b ? [[until, b] as Span] : [])];
    });
  }
  return left;
}

/** Sorted spans in which those that touch or overlap have become one. */
export function join(spans: readonly Span[]): Span[] {
  const joined: [number, number][] = [];
  for (const [from, until] of [...spans].sort(byStart)) {
    if (until <= from) continue;
    const last = joined.at(-1);
    if (last && from <= last[1]) last[1] = Math.max(last[1], until);
    else joined.push([from, until]);
  }
  return joined;
}

export type Measure = {
  /** Minutes taken inside the working hours. Time that overlaps counts once. */
  busy: number;
  /** Minutes inside the working hours that are booked again and again. */
  overlap: number;
  /** Minutes taken outside the working hours. Here too, time that overlaps counts once. */
  outside: number;
  /** Free stretches that are long enough to count. */
  pieces: Span[];
  /** Free stretches that are too short to count. */
  crumbs: Span[];
  /** Minutes in `pieces`. */
  whole: number;
  /** The longest free stretch, whether it counts or not. */
  longest: number;
};

/** Holds a day against its working hours. `least` is the shortest stretch that counts as one piece. */
export function measure(spans: readonly Span[], windows: readonly Span[], least: number): Measure {
  const joined = join(spans);
  const pieces: Span[] = [];
  const crumbs: Span[] = [];
  let busy = 0;
  let whole = 0;
  let longest = 0;
  for (const [opens, closes] of windows) {
    let at = opens;
    const free = (until: number) => {
      const length = until - at;
      if (length <= 0) return;
      longest = Math.max(longest, length);
      if (length >= least) {
        pieces.push([at, until]);
        whole += length;
      } else crumbs.push([at, until]);
    };
    for (const [from, until] of joined) {
      if (until <= opens) continue;
      if (from >= closes) break;
      const start = Math.max(from, opens);
      const end = Math.min(until, closes);
      free(start);
      busy += end - start;
      at = end;
    }
    free(closes);
  }
  const booked = spans.reduce((sum, span) => sum + inside(span, windows), 0);
  return { busy, overlap: booked - busy, outside: lengthOf(joined) - busy, pieces, crumbs, whole, longest };
}

/** How many blocks of `size` minutes still fit into free stretches, without moving a meeting. */
export const blocksIn = (free: readonly Span[], size: number): number => free.reduce((sum, [from, until]) => sum + Math.floor((until - from) / size), 0);

export const lengthOf = (spans: readonly Span[]): number => spans.reduce((sum, [from, until]) => sum + until - from, 0);

/** The part of `span` that lies inside the windows, in minutes. */
export const inside = ([from, until]: Span, windows: readonly Span[]): number =>
  windows.reduce((sum, [opens, closes]) => sum + Math.max(0, Math.min(until, closes) - Math.max(from, opens)), 0);
