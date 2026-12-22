"use client";
import { removeKey } from "@/kit";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="lost">
      <h1>We couldn’t display this workspace.</h1>
      <p>Try again. If it fails twice, clear the saved work of this browser and open your calendar file once more.</p>
      <div className="row">
        <button className="btn primary" type="button" onClick={reset}>
          Try again
        </button>
        <button className="btn" type="button" onClick={() => void removeKey("editor").finally(reset)}>
          Clear saved work
        </button>
      </div>
    </section>
  );
}
