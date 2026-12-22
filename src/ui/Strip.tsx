// A bar made of the hours it stands for: as long as they take, in their colours.
import { lit } from "@/dial/sky";

export function Strip({ hours, of, lines = false }: { hours: readonly number[]; of: number; lines?: boolean }) {
  let x = 0;
  return (
    <svg className={lines ? "strip lines" : "strip"} viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
      {hours.map((minutes, hour) => {
        const width = (minutes / Math.max(1, of)) * 100;
        if (width <= 0) return null;
        const from = x;
        x += width;
        // biome-ignore lint/suspicious/noArrayIndexKey: the index is the hour of the day
        return <rect key={hour} x={from.toFixed(2)} width={(width + 0.05).toFixed(2)} height="10" fill={lit[hour]} />;
      })}
    </svg>
  );
}
