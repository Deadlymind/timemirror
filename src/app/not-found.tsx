export const metadata = {
  title: { absolute: "Page not found | TimeMirror" },
  robots: { index: false },
};
export default function NotFound() {
  return (
    <section className="lost">
      <h1>Page not found</h1>
      <p>Nothing is planned at this address.</p>
      <a className="btn primary" href="/">
        Home
      </a>
    </section>
  );
}
