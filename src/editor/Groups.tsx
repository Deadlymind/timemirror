"use client";
// Kinds of meetings with their share and their budget. A rule is a word, a
// person, a colour or a calendar; the first group that fits takes the meeting.
// The group that is being changed stands on top, so its total moves in view.
import { ArrowUp, Plus, Trash2, X } from "lucide-react";
import { type CSSProperties, useEffect, useId, useMemo, useRef, useState } from "react";
import { t } from "@/i18n";
import { type By, type Group, overBudget, type Rule, type Share, suggest } from "@/time/groups";
import { NumberField } from "@/ui/NumberSlider";
import { Strip } from "@/ui/Strip";
import { called, said, shown, weight } from "@/words";
import type { Scene } from "./scene";

const ruleNames: Record<By, string> = { title: "Title contains", organiser: "Invited by", colour: "Colour or category is", calendar: "Calendar is" };
const buttonOf = (id: string) => `group-${id}`;

/** The hours of a group, its share of all of them, its colours and its budget. */
type Total = { hours: string; percent: string; strip: readonly number[]; most: number; budget?: string; over: boolean; style: CSSProperties; newHours?: ""; newPercent?: "" };

export function Groups({ scene, onGroups }: { scene: Scene; onGroups: (groups: readonly Group[], label?: string) => void }) {
  const { words, desk, findings } = scene;
  const { groups, calendars } = desk;
  const { plan, groupOf, range } = findings;
  const { shares, series, grouped } = plan;
  const [open, setOpen] = useState<string | null>(null);
  const most = Math.max(1, ...shares.map(({ now }) => now.minutes));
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

  const totalOf = (share: Share | undefined, group?: Group): Total => {
    const minutes = share?.after.minutes ?? 0;
    const percent = words.percent(grouped.after ? minutes / grouped.after : 0);
    const over = group && share ? overBudget(group, share.after, range[1] - range[0]) : undefined;
    return {
      hours: words.duration(minutes),
      percent,
      strip: share?.after.hours ?? [],
      most,
      budget: over === undefined ? undefined : over === 0 ? t("Exactly the budget") : over > 0 ? t("{hours} a week over the budget", { hours: words.duration(over) }) : t("{hours} a week under the budget", { hours: words.duration(-over) }),
      over: over !== undefined && over > 0,
      style: { fontWeight: weight(minutes / most) },
      newHours: share && share.now.minutes !== minutes ? "" : undefined,
      newPercent: share && words.percent(grouped.now ? share.now.minutes / grouped.now : 0) !== percent ? "" : undefined,
    };
  };

  const change = (id: string, part: Partial<Group>, label?: string) => onGroups(groups.map((group) => (group.id === id ? { ...group, ...part } : group)), label);
  const add = (name: string, rules: Rule[]) => {
    const id = crypto.randomUUID();
    onGroups([...groups, { id, name, rules, budget: 0 }]);
    setOpen(id);
  };
  const chosen = groups.findIndex(({ id }) => id === open);
  const group = groups[chosen];
  const close = () => {
    setOpen(null);
    if (group) document.getElementById(buttonOf(group.id))?.focus();
  };

  return (
    <div className="groups">
      {group ? (
        <Details
          key={group.id}
          group={group}
          total={totalOf(shares[chosen], group)}
          choices={choices}
          onChange={(part, label) => change(group.id, part, label)}
          onUp={chosen > 0 ? () => onGroups(groups.map((one, at) => (at === chosen - 1 ? group : at === chosen ? groups[chosen - 1] : one))) : undefined}
          onRemove={() => {
            onGroups(groups.filter(({ id }) => id !== group.id));
            setOpen(null);
          }}
          onClose={close}
        />
      ) : null}
      <ul>
        {groups.map((one, index) => (
          <li key={one.id} data-open={open === one.id ? "" : undefined}>
            <button type="button" id={buttonOf(one.id)} className="group" aria-expanded={open === one.id} onClick={() => (open === one.id ? close() : setOpen(one.id))}>
              <Row name={called(one) || t("Without a name")} total={totalOf(shares[index], one)} />
            </button>
          </li>
        ))}
        {rest && (rest.after.minutes > 0 || !groups.length) ? (
          <li>
            <div className="group">
              <Row name={t("In no group")} total={totalOf(rest)} />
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
                {word} <small>{words.duration(minutes)}</small>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Row({ name, total }: { name: string; total: Total }) {
  return (
    <>
      <span className="group-name" data-user-content="" style={total.style}>
        {name}
      </span>
      <Figures total={total} />
    </>
  );
}

const Figures = ({ total: { hours, percent, strip, most, budget, over, newHours, newPercent } }: { total: Total }) => (
  <>
    <span className="group-hours" data-changed={newHours} translate="no">
      {hours}
    </span>
    <span className="group-share" data-changed={newPercent} translate="no">
      {percent}
    </span>
    <Strip hours={strip} of={most} />
    {budget ? (
      <span className="group-budget" data-over={over ? "" : undefined} translate="no">
        {budget}
      </span>
    ) : null}
  </>
);

type DetailsProps = {
  group: Group;
  total: Total;
  choices: Record<Exclude<By, "title">, string[]>;
  onChange: (part: Partial<Group>, label?: string) => void;
  onUp?: () => void;
  onRemove: () => void;
  onClose: () => void;
};

function Details({ group, total, choices, onChange, onUp, onRemove, onClose }: DetailsProps) {
  const id = useId();
  const box = useRef<HTMLElement>(null);
  const [by, setBy] = useState<By>("title");
  const [text, setText] = useState("");
  // It opens above the button that was pressed, so the eyes and the keys are taken along.
  useEffect(() => {
    const target = box.current;
    if (!target?.contains(document.activeElement)) target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, []);
  const add = () => {
    const clean = text.trim();
    if (!clean) return;
    if (!group.rules.some((rule) => rule.by === by && rule.text === clean)) onChange({ rules: [...group.rules, { by, text: clean }] });
    setText("");
  };
  const list = by === "title" ? [] : choices[by];
  return (
    <section ref={box} className="group-details" tabIndex={-1} aria-label="The open group">
      <div className="group">
        <span className="group-name" style={total.style}>
          <input
            type="text"
            className="text"
            aria-label="Name"
            placeholder="Name of the group"
            maxLength={60}
            data-user-content=""
            // biome-ignore lint/a11y/noAutofocus: a new group has no name yet, and typing one is the next step
            autoFocus={!group.name}
            value={called(group)}
            onChange={(event) => onChange({ name: event.currentTarget.value, ours: false }, `name ${group.id}`)}
          />
        </span>
        <Figures total={total} />
      </div>
      {group.rules.length ? (
        <ul className="rules">
          {group.rules.map((rule) => (
            <li key={`${rule.by} ${rule.text}`}>
              <span>{ruleNames[rule.by]}</span> <b data-user-content="">{said(rule)}</b>
              <button type="button" className="round" aria-label={t("Remove the rule {text}", { text: said(rule) })} onClick={() => onChange({ rules: group.rules.filter((one) => one !== rule) })}>
                <X size={17} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p>Add a rule, and the meetings it fits move into this group.</p>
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
      <div className="budget">
        <label htmlFor={`${id}-budget`}>Budget, hours a week</label>
        <NumberField id={`${id}-budget`} label="Budget, hours a week" value={group.budget / 60} min={0} max={168} step={0.5} onChange={(hours) => onChange({ budget: Math.round(hours * 60) }, `budget ${group.id}`)} />
      </div>
      <div className="row">
        <button type="button" className="btn" onClick={onClose}>
          Done
        </button>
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
        <small>A meeting goes to the first group that fits.</small>
      </div>
    </section>
  );
}
