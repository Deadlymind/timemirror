"use client";
// Above the line: the meetings of the period, as a list, in groups, or day by day.
import { ListChevronsDownUp, ListChevronsUpDown } from "lucide-react";
import { useMemo, useState } from "react";
import { t } from "@/i18n";
import { Find } from "./Bar";
import { Days } from "./Days";
import { type Desk, withChange } from "./desk";
import { Groups } from "./Groups";
import { Meetings } from "./Meetings";
import type { Scene } from "./scene";

type Tab = "meetings" | "groups" | "days";
const tabs: readonly { tab: Tab; name: string }[] = [
  { tab: "meetings", name: "Meetings" },
  { tab: "groups", name: "Groups" },
  { tab: "days", name: "Days" },
];

export type PlannedProps = {
  scene: Scene;
  filter: string;
  onFilter: (filter: string) => void;
  /** The list takes the whole height, and what is left over waits behind it. */
  tall: boolean;
  onTall: (tall: boolean) => void;
  onDesk: (change: (desk: Desk) => Desk, label?: string) => void;
  onPick: (key: string | null) => void;
  onPoint: (key: string | null) => void;
  onDay: (day: number) => void;
};

/** "23 events, 37% of working hours booked, 4 h 30 min outside working hours" */
function summaryOf({ words, findings }: Scene): string {
  const { series, matches, totals } = findings;
  if (matches) {
    const found = series.filter(({ key }) => matches(key));
    const times = found.reduce((sum, one) => sum + one.times, 0);
    return `${words.count(times, "{count} event", "{count} events")}, ${words.hoursText(found.reduce((sum, one) => sum + one.minutes, 0))}`;
  }
  const { meetings, capacity, now, overlap, outside, elsewhere } = totals;
  return [
    words.count(meetings, "{count} event", "{count} events"),
    t("{percent} of working hours booked", { percent: words.percent(capacity ? now.busy / capacity : 0) }),
    ...(overlap > 0 ? [t("{time} in overlapping bookings", { time: words.duration(overlap) })] : []),
    ...(outside > 0 ? [t("{time} outside working hours", { time: words.duration(outside) })] : []),
    ...(elsewhere > 0 ? [words.count(elsewhere, "{count} event on a free day", "{count} events on free days")] : []),
  ].join(", ");
}

export function Planned({ scene, filter, onFilter, tall, onTall, onDesk, onPick, onPoint, onDay }: PlannedProps) {
  const [tab, setTab] = useState<Tab>("meetings");
  const { words, desk, period, findings, titleOf, picked } = scene;
  const { days, series, shares, groupOf, matches, range } = findings;
  const Icon = tall ? ListChevronsDownUp : ListChevronsUpDown;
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
        <p translate="no">{summaryOf(scene)}</p>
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
        <button type="button" className="round tall" aria-pressed={tall} aria-label="Longer list" title={tall ? "Show what is left over again" : "Give the list the whole height"} onClick={() => onTall(!tall)}>
          <Icon size={21} strokeWidth={2} aria-hidden="true" />
        </button>
      </header>
      <div id="list" role="tabpanel" aria-labelledby={`tab-${tab}`} className="scroll">
        {tab === "meetings" ? (
          <>
            <Find filter={filter} onFilter={onFilter} />
            <Meetings
              words={words}
              series={series}
              matches={matches}
              starts={starts}
              whatIf={desk.whatIf}
              heads={desk.heads}
              rate={desk.rate}
              currency={desk.currency}
              titleOf={titleOf}
              picked={picked}
              onPick={onPick}
              onPoint={onPoint}
              onChange={(key, change) => onDesk((now) => withChange(now, key, change))}
              onHeads={(key, people) => onDesk((now) => ({ ...now, heads: new Map(now.heads).set(key, people) }), `heads ${key}`)}
            />
          </>
        ) : tab === "groups" ? (
          <Groups words={words} groups={desk.groups} shares={shares} series={series} groupOf={groupOf} calendars={desk.calendars} weeks={(range[1] - range[0]) / 7} onGroups={(groups, label) => onDesk((now) => ({ ...now, groups }), label)} />
        ) : (
          <Days words={words} days={days} settings={desk.settings} chosen={period.kind === "day" ? period.day : null} onDay={onDay} />
        )}
      </div>
    </section>
  );
}
