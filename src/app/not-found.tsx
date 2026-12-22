import { Article } from "@/reading/Article";

export const metadata = {
  title: { absolute: "Page not found | TimeMirror" },
  robots: { index: false },
};
export default function NotFound() {
  return (
    <Article title="Page not found">
      <section>
        <p>Nothing is planned at this address.</p>
        <a className="btn primary" href="/">
          Home
        </a>
      </section>
    </Article>
  );
}
