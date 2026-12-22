// A page to read: the title stands on the horizon and is mirrored in the
// lines that mean free time everywhere else. The text lies below.
// On a wide page the first sentence stands beside the title, on a narrow one
// it comes after the mirror image, so nothing gets between the two.
import type { ReactNode } from "react";
import "./reading.css";

export function Article({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  return (
    <article className="article">
      <h1>
        <span>{title}</span>
      </h1>
      <div className="reflection" aria-hidden="true">
        <span>{title}</span>
      </div>
      {lead ? <p className="article-lead">{lead}</p> : null}
      <div className="article-body">{children}</div>
    </article>
  );
}
