import { Article } from "@/reading/Article";
import { places } from "@/reading/places";
import { pageMetadata } from "../product";

export const metadata = pageMetadata("/faq/", "FAQ", "Which calendar files open, why an event may be missing, and how to share a report without the titles of your meetings.");

const answers = [
  ["What does the calendar measure?", "It shows how much time your events take up. When events overlap, the time they share counts only once."],
  ["Which files can I open?", "iCalendar files, which end in .ics, up to 40 MB each, and the ZIP file from Google Calendar. You can open several at once."],
  ["Why is an event missing?", "Entries for a whole day, cancelled and declined meetings, and entries marked as free are left out. So are entries without a length and those longer than 31 days. The calendar list says how many entries were skipped."],
  ["Can I show the report to others?", "Yes. It contains no titles unless you tick them, so it shows how much time went to meetings and not what they were about."],
  ["How do I get hours for an invoice?", "Make a group for each client with a word from the titles, an organiser or a colour. Then save the hours per group as CSV, with one line for each day, month or group. With a price per hour the amount stands beside them."],
  ["Does it change my calendar?", "No. You work with a copy. What you take out here still stands in your calendar until you cancel it there."],
  ["Does it work without the internet?", "Yes, once you have opened it. You can also install it from the address bar of your browser."],
  ["What does this browser remember?", "The calendars you opened last with all your settings, your language and your theme. You can clear the saved work on the privacy page."],
] as const;

export default function Page() {
  return (
    <Article title="FAQ">
      <section className="answers">
        {answers.slice(0, 2).map(([question, answer]) => (
          <details key={question} open>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
        <details open>
          <summary>Where do I find my calendar file?</summary>
          <dl>
            {places.map(({ name, steps }) => (
              <div key={name}>
                <dt translate="no">{name}</dt>
                <dd>{steps}</dd>
              </div>
            ))}
          </dl>
        </details>
        {answers.slice(2).map(([question, answer]) => (
          <details key={question} open>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
        <a className="btn primary" href="/editor/">
          Open the editor
        </a>
      </section>
    </Article>
  );
}
