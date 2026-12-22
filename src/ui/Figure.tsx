// How long something takes, as a large figure with small units.
import type { CSSProperties } from "react";
import type { Words } from "@/words";
import { emsOf } from "./letters";

/** The size of a unit beside its figure. The style sheet has the same number. */
export const unitSize = 0.46;

/** The parts with the space between them, and how wide they are together, in ems of the figure. */
export function figureOf(words: Words, minutes: number): { parts: { text: string; unit?: boolean }[]; wide: number } {
  const parts = words.parts(minutes).map(({ text, unit }, index, { length }) => (unit ? { text: `\u00a0${text}${index < length - 1 ? "\u00a0" : ""}`, unit } : { text }));
  return { parts, wide: parts.reduce((sum, { text, unit }) => sum + emsOf(text) * (unit ? unitSize : 1), 0) };
}

export function Figure({ words, minutes, style }: { words: Words; minutes: number; style?: CSSProperties }) {
  const { parts, wide } = figureOf(words, minutes);
  return (
    <span className="figure" style={{ ...style, "--wide": wide.toFixed(2) } as CSSProperties}>
      {parts.map(({ text, unit }) => (unit ? <small key={text}>{text}</small> : text))}
    </span>
  );
}
