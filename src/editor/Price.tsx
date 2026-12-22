"use client";
// What an hour of one person costs. Nobody but the visitor knows, so there is
// no price until one has been set.
import { useId } from "react";
import { currencies } from "@/time/money";
import { NumberField } from "@/ui/NumberSlider";

export type Pricing = {
  rate: number;
  currency: string;
  onRate: (rate: number) => void;
  onCurrency: (currency: string) => void;
};

export function Price({ rate, currency, onRate, onCurrency }: Pricing) {
  // This stands on the page more than once.
  const id = useId();
  return (
    <div className="money">
      <label htmlFor={id}>One hour of one person costs</label>
      <div className="row">
        <NumberField id={id} label="Cost of an hour" value={rate} min={0} max={100_000} onChange={onRate} />
        <select aria-label="Currency" translate="no" value={currency} onChange={(event) => onCurrency(event.currentTarget.value)}>
          {currencies.map((code) => (
            <option key={code} value={code}>
              {code}
            </option>
          ))}
        </select>
      </div>
      <small>Zero hides all costs.</small>
    </div>
  );
}
