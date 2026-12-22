// Small drawings of the idea itself, for the panels on a phone.
import type { SVGProps } from "react";

const frame = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2 } as const satisfies SVGProps<SVGSVGElement>;

/** The dial with its horizon. */
export const DialMark = () => (
  <svg {...frame} aria-hidden="true">
    <circle cx={12} cy={12} r={8.6} />
    <path d="M1.4 12h21.2" />
  </svg>
);
/** Planned: solid, above the line. */
export const PlannedMark = () => (
  <svg {...frame} aria-hidden="true">
    <path d="M4.4 12.4a7.6 7.6 0 0 1 15.2 0z" fill="currentColor" stroke="none" />
    <path d="M1.4 14.6h21.2" />
  </svg>
);
/** Left over: lines, below the line. */
export const LeftMark = () => (
  <svg {...frame} aria-hidden="true">
    <path d="M1.4 8.6h21.2M4.2 12a8 8 0 0 0 15.6 0M8.2 12a4.2 4.2 0 0 0 7.6 0" />
  </svg>
);
/** A meeting that stands on the line in the colour of its hour, or the free time that takes its place below. */
export const FoldMark = ({ gone, colour }: { gone: boolean; colour: string }) => (
  <svg {...frame} className="fold-mark" aria-hidden="true">
    {gone ? <path d="M3 15h18M3 18.2h18M3 21.4h18" strokeWidth={1.5} /> : <path d="M3.9 2.9h16.2V12H3.9z" fill={colour} strokeWidth={1.8} />}
    <path d="M3 12h18" strokeWidth={1.8} />
  </svg>
);
