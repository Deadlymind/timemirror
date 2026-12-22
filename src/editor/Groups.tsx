"use client";
// Kinds of meetings with their share and their budget. A rule is a word, a
// person, a colour or a calendar; the first group that fits takes the meeting.
import { ArrowUp, Plus, Trash2, X } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { t } from "@/i18n";
import type { Series } from "@/time/analyse";
import type { Calendar, Placed } from "@/time/calendar";
import type { By, Group, Rule, Share } from "@/time/groups";
import { suggest } from "@/time/groups";
import { NumberField } from "@/ui/NumberSlider";
import { Strip } from "@/ui/Strip";
import { called, shown, weight, type Words } from "@/words";

export const ruleNames: Record<By, string> = { title: "Title contains", organiser: "Invited by", colour: "Colour or category is", calendar: "Calendar is" };

export type GroupsProps = {
  words: Words;
  groups: readonly Group[];
  shares: readonly Share[];
  series: readonly Series[];
  groupOf: (placed: Placed) => number;
  calendars: readonly Calendar[];
  /** Weeks in the period, to hold the hours against the budget. */
  weeks: number;
  onGroups: (groups: readonly Group[], label?: string) => void;
};

export function Groups({ words, groups, shares, series, groupOf, calendars, weeks, onGroups }: GroupsProps) {
  const [open, setOpen] = useState<string | null>(null);
  const whole = shares.reduce((sum, { minutes }) => sum + minutes, 0);
  const most = Math.max(1, ...shares.map(({ minutes }) => minutes));
  const rest = shares.at(-1);
  const ideas = useMemo(() => suggest(series, groupOf, shown), [series, groupOf]);
  const choices = useMemo(() => {
    const unique = (list: (string | undefined)[]) => [...new Set(list.filter((one): one is string => Boolean(one)))].sort((a, b) => a.localeCompare(b));
    return {
      organiser: unique(calendars.flatMap(({ meetings }) => meetings.map(({ organiser }) => organiser))).slice(0, 200),
      colour: unique(calendars.flatMap(({ meetings }) => meetings.map(({ colour }) => colour))).slice(0, 200),
      calendar: calendars.map(called),
    };
  }, [calendars]);

  const change = (id: string, part: Partial<Group>, label?: string) => onGroups(groups.map((group) => (group.id === id ? { ...group, ...part } : group)), label);
  const add = (name: string, rules: Rule[]) => {
    const id = crypto.randomUUID();
    onGroups([...groups, { id, name, rules, budget: 0 }]);
    setOpen(id);
  };

  return (
    <div className="groups">
      <ul>
        {groups.map((group, index) => {
          const share = shares[index];
          const minutes = share?.minutes ?? 0;
          const perWeek = minutes / Math.max(1, weeks);
          const over = group.budget > 0 ? perWeek - group.budget : 0;
          const name = called(group);
          return (
            <li key={group.id} data-open={open === group.id ? "" : undefined}>
              <button type="button" className="group" aria-expanded={open === group.id} onClick={() => setOpen(open === group.id ? null : group.id)}>
                <span className="group-name" data-user-content="" style={{ fontWeight: weight(minutes / most) }}>
                  {name || t("Without a name")}
                </span>
                <span className="group-hours" translate="no">
                  {words.hoursText(minutes)}
                </span>
                <span className="group-share" translate="no">
                  {words.percent(whole ? minutes / whole : 0)}
                </span>
                <Strip hours={share?.hours ?? []} of={most} />
                {group.budget > 0 ? (
                  <span className="group-budget" data-over={Math.round(over) > 0 ? "" : undefined} translate="no">
                    {Math.round(over) === 0
                      ? t("Exactly the budget")
                      : over > 0
                        ? t("{hours} a week over the budget", { hours: words.duration(Math.round(over)) })
                        : t("{hours} a week under the budget", { hours: words.duration(Math.round(-over)) })}
                  </span>
                ) : null}
              </button>
              {open === group.id ? <Details group={group} index={index} choices={choices} onChange={(part, label) => change(group.id, part, label)} onUp={index > 0 ? () => onGroups(groups.map((one, at) => (at === index - 1 ? group : at === index ? groups[index - 1] : one))) : undefined} onRemove={() => onGroups(groups.filter(({ id }) => id !== group.id))} /> : null}
            </li>
          );
        })}
        {rest && (rest.minutes > 0 || !groups.length) ? (
          <li>
            <div className="group">
              <span className="group-name" style={{ fontWeight: weight(rest.minutes / most) }}>
                In no group
              </span>
              <span className="group-hours" translate="no">
                {words.hoursText(rest.minutes)}
              </span>
              <span className="group-share" translate="no">
                {words.percent(whole ? rest.minutes / whole : 0)}
              </span>
              <Strip hours={rest.hours} of={most} />
            </div>
          </li>
        ) : null}
      </ul>
      <div className="row">
        <button type="button" className="btn" onClick={() => add("", [])}>
          <Plus size={19} strokeWidth={2} aria-hidden="true" />
          Add a group
        </button>
      </div>
      {ideas.length ? (
        <div className="ideas">
          <p>Words that hold many hours and are in no group yet:</p>
          <div className="row" translate="no">
            {ideas.map(({ word, minutes }) => (
              <button key={word} type="button" className="idea" onClick={() => add(word, [{ by: "title", text: word }])}>
                <Plus size={16} strokeWidth={2.2} aria-hidden="true" />
                {word} <small>{words.hoursText(minutes)}</small>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Details({ group, index, choices, onChange, onUp, onRemove }: { group: Group; index: number; choices: Record<Exclude<By, "title">, string[]>; onChange: (part: Partial<Group>, label?: string) => void; onUp?: () => void; onRemove: () => void }) {
  const id = useId();
  const [by, setBy] = useState<By>("title");
  const [text, setText] = useState("");
  const add = () => {
    const clean = text.trim();
    if (!clean) return;
    if (!group.rules.some((rule) => rule.by === by && rule.text === clean)) onChange({ rules: [...group.rules, { by, text: clean }] });
    setText("");
  };
  const list = by === "title" ? [] : choices[by];
  return (
    <div className="group-details">
      <div className="fields">
        <label>
          <span>Name</span>
          <input
            type="text"
            className="text"
            maxLength={60}
            data-user-content=""
            // biome-ignore lint/a11y/noAutofocus: a new group has no name yet, and typing one is the next step
            autoFocus={!group.name}
            value={called(group)}
            onChange={(event) => onChange({ name: event.currentTarget.value, ours: false }, `name ${group.id}`)}
          />
        </label>
        <div className="budget">
          <label htmlFor={`${id}-budget`}>Budget, hours a week</label>
          <NumberField id={`${id}-budget`} label="Budget, hours a week" value={group.budget / 60} min={0} max={168} step={0.5} onChange={(hours) => onChange({ budget: Math.round(hours * 60) }, `budget ${group.id}`)} />
        </div>
      </div>
      {group.rules.length ? (
        <ul className="rules">
          {group.rules.map((rule) => (
            <li key={`${rule.by} ${rule.text}`}>
              <span>{ruleNames[rule.by]}</span> <b data-user-content="">{rule.text}</b>
              <button type="button" className="round" aria-label={t("Remove the rule {text}", { text: rule.text })} onClick={() => onChange({ rules: group.rules.filter((one) => one !== rule) })}>
                <X size={17} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="none">Add a rule, and the meetings it fits move into this group.</p>
      )}
      <form
        className="new-rule"
        onSubmit={(event) => {
          event.preventDefault();
          add();
        }}
      >
        <select
          aria-label="Kind of rule"
          value={by}
          onChange={(event) => {
            setBy(event.currentTarget.value as By);
            setText("");
          }}
        >
          {(Object.keys(ruleNames) as By[]).map((one) => (
            <option key={one} value={one}>
              {ruleNames[one]}
            </option>
          ))}
        </select>
        {by === "calendar" || (by === "colour" && list.length) ? (
          <select aria-label="Value of the rule" data-user-content="" value={text} onChange={(event) => setText(event.currentTarget.value)}>
            <option value="">{t("Choose one")}</option>
            {list.map((one) => (
              <option key={one} value={one}>
                {one}
              </option>
            ))}
          </select>
        ) : (
          <>
            <input type="text" className="text" aria-label="Value of the rule" list={list.length ? `${id}-list` : undefined} maxLength={80} value={text} onChange={(event) => setText(event.currentTarget.value)} />
            <datalist id={`${id}-list`} data-user-content="">
              {list.map((one) => (
                <option key={one} value={one} />
              ))}
            </datalist>
          </>
        )}
        <button type="submit" className="btn">
          Add rule
        </button>
      </form>
      <div className="row">
        {onUp ? (
          <button type="button" className="plain" onClick={onUp}>
            <ArrowUp size={18} strokeWidth={2} aria-hidden="true" />
            Move up
          </button>
        ) : null}
        <button type="button" className="plain" onClick={onRemove}>
          <Trash2 size={18} strokeWidth={2} aria-hidden="true" />
          Remove group
        </button>
        {index === 0 ? <small>A meeting goes to the first group that fits.</small> : null}
      </div>
    </div>
  );
}
