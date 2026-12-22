// What the parts of the workspace need to know about the moment on screen.
import type { Period } from "@/time/clock";
import type { Words } from "@/words";
import type { Desk } from "./desk";
import type { Findings } from "./use-desk";

/** A meeting as far as its name goes. */
export type Named = { key: string; title: string; ours?: boolean };

export type Scene = {
  words: Words;
  /** The desk as the controls show it. The findings follow a moment later. */
  desk: Desk;
  period: Period;
  findings: Findings;
  /** "Week 12, 16 to 22 March 2026" */
  name: string;
  /** Titles are covered up. */
  hidden: boolean;
  /** The title, or a number in its place. */
  titleOf: (one: Named) => string;
  /** Series that have been taken out. */
  out: ReadonlySet<string>;
  picked: string | null;
};
