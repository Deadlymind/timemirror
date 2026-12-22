"use client";
// Where the file is. Everybody has to look for it once.
import { places } from "@/reading/places";

export function Where({ onOpen }: { onOpen: () => void }) {
  return (
    <section className="where">
      <h2>Your calendar is one file away</h2>
      <dl>
        {places.map(({ name, steps }) => (
          <div key={name}>
            <dt translate="no">{name}</dt>
            <dd>{steps}</dd>
          </div>
        ))}
      </dl>
      <div className="where-open">
        <button type="button" className="btn primary" onClick={onOpen}>
          Open your calendar
        </button>
        <p>The file is read in this tab and never leaves your device.</p>
      </div>
    </section>
  );
}
