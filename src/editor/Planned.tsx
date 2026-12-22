"use client";
// Above the line: the meetings of the period, as a list, in groups, or day by day.
import { useMemo, useState } from "react";
import { t } from "@/i18n";
import type { Amount } from "@/time/analyse";
import { Find } from "./Bar";
import { Days } from "./Days";
import { withChange } from "./desk";
import { Groups } from "./Groups";
import { Meetings } from "./Meetings";
import type { Pricing } from "./Price";
import type { Edit, Scene } from "./scene";
import { When } from "./When";

type Tab = "meetings" | "groups" | "days";
const tabs: readonly { tab: Tab; name: string }[] = [
  { tab: "meetings", name: "Meetings" },
  { tab: "groups", name: "Groups" },
  { tab: "days", name: "Days" },
];

type PlannedProps = {
  scene: Scene;
  price: Pricing;
  filter: string;
  onFilter: (filter: string) => void;
  onDesk: Edit;
  onPick: (key: string | null) => void;
  onPoint: (key: string | null) => void;
  /** Goes on to the same kind of period somewhere else. */
  onMove: (day: number) => void;
  /** Opens a single day. */
  onDay: (day: number) => void;
};

/** "18 events, 31% of working hours booked, 4 h 30 outside working hours", after the changes. */
function summaryOf({ words, findings }: Scene): string {
  const { matches, plan } = findings;
  const { totals, series, booked } = plan;
  const { capacity, missed, after } = totals;
  if (matches) {
    const found = series.filter(({ key }) => matches(key));
    const sum = (of: (amount: Amount) => number) => found.reduce((all, one) => all + of(one.after), 0);
    return `${words.count(
      sum(({ times }) => times),
      "{count} event",
      "{count} events",
    )}, ${words.duration(sum(({ minutes }) => minutes))}`;
  }
  return [
    words.count(after.meetings, "{count} event", "{count} events"),
    ...(capacity > 0 ? [t("{percent} of working hours booked", { percent: words.percent(booked.after) })] : []),
    ...(after.overlap > 0 ? [t("{time} in overlapping bookings", { time: words.duration(after.overlap) })] : []),
    ...(after.outside > 0 ? [t("{time} outside working hours", { time: words.duration(after.outside) })] : []),
    ...(after.free > 0 ? [t("{time} on free days", { time: words.duration(after.free) })] : []),
    ...(missed > 0 ? [words.count(missed, "{count} event left out on days off", "{count} events left out on days off")] : []),
  ].join(", ");
}

export function Planned({ scene, price, filter, onFilter, onDesk, onPick, onPoint, onMove, onDay }: PlannedProps) {
  const [tab, setTab] = useState<Tab>("meetings");
  const { period, findings } = scene;
  const { days, changed } = findings;
  // The entries of a day are in no order, so the earliest of each meeting is looked for.
  const starts = useMemo(() => {
    if (period.kind !== "day") return undefined;
    const first = new Map<string, number>();
    for (const { placed, now } of days[0]?.entries ?? []) first.set(placed.key, Math.min(now[0], first.get(placed.key) ?? now[0]));
    return first;
  }, [period.kind, days]);
  return (
    <section className="pane planned" aria-labelledby="planned">
      <header>
        <h2 id="planned">Planned</h2>
        <When scene={scene} onDay={onMove} />
        <p className="summary" translate="no" data-changed={changed ? "" : undefined}>
          {summaryOf(scene)}
        </p>
        <div role="tablist" aria-label="Lists" className="tabs">
          {tabs.map(({ tab: one, name }) => (
            <button
              key={one}
              id={`tab-${one}`}
              type="button"
              role="tab"
              aria-selected={tab === one}
              aria-controls="list"
              tabIndex={tab === one ? 0 : -1}
              onClick={() => setTab(one)}
              onKeyDown={(event) => {
                const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
                if (!by) return;
                const ahead = document.documentElement.dir === "rtl" ? -by : by;
                const next = tabs[(tabs.findIndex((entry) => entry.tab === tab) + ahead + tabs.length) % tabs.length].tab;
                setTab(next);
                document.getElementById(`tab-${next}`)?.focus();
              }}
            >
              {name}
            </button>
          ))}
        </div>
      </header>
      <div id="list" role="tabpanel" aria-labelledby={`tab-${tab}`} className="list">
        {tab === "meetings" ? (
          <>
            <Find filter={filter} onFilter={onFilter} />
            <Meetings
              scene={scene}
              price={price}
              starts={starts}
              onPick={onPick}
              onPoint={onPoint}
              onChange={(key, change) => onDesk((now) => withChange(now, key, change))}
              onHeads={(key, people) => onDesk((now) => ({ ...now, heads: new Map(now.heads).set(key, people) }), `heads ${key}`)}
            />
          </>
        ) : tab === "groups" ? (
          <Groups scene={scene} onGroups={(groups, label) => onDesk((now) => ({ ...now, groups }), label)} />
        ) : (
          <Days scene={scene} onDay={onDay} />
        )}
      </div>
    </section>
  );
}
