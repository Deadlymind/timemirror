// What the changes are worth in a year. Two sums that must not be added up:
// the hours of the meetings themselves, and how much more of the free time is
// then in one piece. So each of them has a sentence of its own.
import type { ReactNode } from "react";
import { t } from "@/i18n";
import type { Totals } from "@/time/analyse";
import type { Words } from "@/words";

type GainProps = {
  words: Words;
  /** The whole year. */
  totals: Totals;
  /** More than one meeting is different. */
  several: boolean;
  /** What stands behind the sentences, such as a way back. */
  children?: ReactNode;
};

function sentences(words: Words, { now, after }: Totals, several: boolean): readonly [string, string] {
  const back = now.busy - after.busy;
  const more = after.whole - now.whole;
  if (back > 0) {
    const first = t("{hours} a year come back.", { hours: words.duration(back) });
    const hours = words.duration(more);
    if (more > back) return [first, several ? t("Time in one piece grows by {hours}, because the gaps around the meetings close.", { hours }) : t("Time in one piece grows by {hours}, because the gaps around the meeting close.", { hours })];
    return [first, more > 0 ? t("Time in one piece grows by {hours}.", { hours }) : t("The gaps are still too short to count as one piece.")];
  }
  const outside = now.outside + now.free - after.outside - after.free;
  return [t("Nothing comes back in your working hours."), outside > 0 ? t("{hours} a year come back outside of them.", { hours: words.duration(outside) }) : t("These meetings do not take place this year.")];
}

export function Gain({ words, totals, several, children }: GainProps) {
  const [first, second] = sentences(words, totals, several);
  return (
    <p className="back" translate="no">
      <strong>{first}</strong>{" "}
      <span>
        {second} {children}
      </span>
    </p>
  );
}
