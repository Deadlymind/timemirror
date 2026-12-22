// A page to read: the title stands on the horizon and is mirrored in the
// lines that mean free time everywhere else. The text lies below.
import type { ReactNode } from "react";
import "./reading.css";

export function Article({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  return (
    <article className="article">
      <header>
        <h1>{title}</h1>
        {lead ? <p>{lead}</p> : null}
      </header>
      <div className="reflection" aria-hidden="true">
        <span>{title}</span>
      </div>
      <div className="article-body">{children}</div>
    </article>
  );
}
