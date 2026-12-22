// The figures of a period, all of them worked out in this one place. The dial,
// the lists, the report and the tables read them from here, so none of them
// can say something else than the others. "now" is the calendar as it is, and
// "after" is what the visitor makes of it. Where only one figure has room, it
// is always the one after the changes.
import { type Day, type Series, seriesOf, type Totals, totalsOf, type When } from "./analyse";
import type { Placed, Settings } from "./calendar";
import { type Share, sharesOf } from "./groups";
import { costOf } from "./money";

type Questions = {
  settings: Settings;
  /** People in a meeting, where the visitor knows better than the file. */
  heads: ReadonlyMap<string, number>;
  /** The price of an hour of one person, 0 for none. */
  rate: number;
  /** The index of the group a meeting belongs to, or -1. */
  groupOf: (placed: Placed) => number;
  /** How many groups there are. */
  groups: number;
};

export type Plan = {
  totals: Totals;
  series: Series[];
  shares: Share[];
  /** The part of the working time that is booked, from 0 to 1. */
  booked: Record<When, number>;
  /** Minutes of all groups together, meetings before and after work and on free days included. */
  grouped: Record<When, number>;
  /** What the hours of everyone in the room cost. */
  cost: Record<When, number>;
};

export function planOf(days: readonly Day[], { settings, heads, rate, groupOf, groups }: Questions): Plan {
  const totals = totalsOf(days, settings);
  const series = seriesOf(days, settings, heads);
  const shares = sharesOf(days, groupOf, groups);
  const each = (figure: (when: When) => number): Record<When, number> => ({ now: figure("now"), after: figure("after") });
  return {
    totals,
    series,
    shares,
    booked: each((when) => (totals.capacity ? totals[when].busy / totals.capacity : 0)),
    grouped: each((when) => shares.reduce((sum, share) => sum + share[when].minutes, 0)),
    cost: each((when) => costOf(series.reduce((sum, one) => sum + one[when].personMinutes, 0), rate)),
  };
}
