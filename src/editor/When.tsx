"use client";
// Which days are on screen, and the way to the next ones. It stands in the
// corners of the dial, and over the lists wherever they are read without it.
import { ChevronLeft, ChevronRight } from "lucide-react";
import { step } from "@/time/clock";
import { periodTitle } from "./period";
import type { Scene } from "./scene";

export function When({ scene: { words, period, desk }, onDay }: { scene: Scene; onDay: (day: number) => void }) {
  const [heading, detail] = periodTitle(words, period, desk.settings.weekStart);
  return (
    <div className="when">
      <p translate="no">
        <strong>{heading}</strong> <span>{detail}</span>
      </p>
      <span className="steps">
        <button type="button" className="round" aria-label="Back" onClick={() => onDay(step(period, -1).day)}>
          <ChevronLeft size={26} strokeWidth={2} aria-hidden="true" />
        </button>
        <button type="button" className="round" aria-label="Forward" onClick={() => onDay(step(period, 1).day)}>
          <ChevronRight size={26} strokeWidth={2} aria-hidden="true" />
        </button>
      </span>
    </div>
  );
}
