// A page to read: the title stands on the horizon, the text lies below it.
import type { ReactNode } from "react";
import "./reading.css";

export function Article({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  return (
    <article className="article">
      <header>
        <h1>{title}</h1>
        {lead ? <p>{lead}</p> : null}
      </header>
      <div className="article-body">{children}</div>
    </article>
  );
}
