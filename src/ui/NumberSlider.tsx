"use client";
// A slider with a field beside it, for people who know the number.
import { type CSSProperties, useEffect, useId, useState } from "react";
import { t } from "@/i18n";
import { useLocale } from "@/use-locale";

export type NumberSliderProps = {
  /** English texts; they are translated here. */
  label: string;
  unit?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  /** Keep the label for screen readers only. */
  quiet?: boolean;
};

export function NumberSlider({ label, unit, value, min, max, step, onChange, quiet }: NumberSliderProps) {
  useLocale();
  const id = useId();
  return (
    <div className="slider">
      <label htmlFor={id} className={quiet ? "sr" : undefined}>
        {label}
      </label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} style={{ "--fill": `${((value - min) / (max - min)) * 100}%` } as CSSProperties} aria-valuetext={unit ? `${value} ${t(unit)}` : undefined} onChange={(event) => onChange(event.currentTarget.valueAsNumber)} />
      <NumberField label={label} value={value} min={min} max={max} step={step} onChange={onChange} />
      {unit ? <span className="unit">{unit}</span> : null}
    </div>
  );
}

/** Takes what is typed as soon as it makes sense, and tidies up on leaving. */
export function NumberField({ id, label, value, min, max, step = 1, onChange, className = "" }: Omit<NumberSliderProps, "unit" | "quiet" | "step"> & { id?: string; step?: number; className?: string }) {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    // A new value from elsewhere, such as undo, replaces what stands in the field.
    setText((now) => (now !== null && Number(now) === value ? now : null));
  }, [value]);
  const take = (typed: string) => {
    setText(typed);
    const next = Number(typed);
    if (typed.trim() && Number.isFinite(next) && next >= min && next <= max) onChange(next);
  };
  return (
    <input
      id={id}
      type="number"
      inputMode="decimal"
      className={`number ${className}`}
      aria-label={label}
      min={min}
      max={max}
      step={step}
      value={text ?? value}
      onChange={(event) => take(event.currentTarget.value)}
      onBlur={() => {
        const typed = Number(text);
        if (text?.trim() && Number.isFinite(typed)) onChange(Math.min(max, Math.max(min, typed)));
        setText(null);
      }}
    />
  );
}
