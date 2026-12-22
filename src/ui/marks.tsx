// Small drawings of the idea itself, for the panels on a phone.
import type { SVGProps } from "react";

const frame = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, "aria-hidden": true } as const satisfies SVGProps<SVGSVGElement>;

/** The dial with its horizon. */
export const DialMark = () => (
  <svg {...frame}>
    <circle cx={12} cy={12} r={8.6} />
    <path d="M1.4 12h21.2" />
  </svg>
);
/** Planned: solid, above the line. */
export const PlannedMark = () => (
  <svg {...frame}>
    <path d="M4.4 12.4a7.6 7.6 0 0 1 15.2 0z" fill="currentColor" stroke="none" />
    <path d="M1.4 14.6h21.2" />
  </svg>
);
/** Left over: lines, below the line. */
export const LeftMark = () => (
  <svg {...frame}>
    <path d="M1.4 8.6h21.2M4.2 12a8 8 0 0 0 15.6 0M8.2 12a4.2 4.2 0 0 0 7.6 0" />
  </svg>
);
