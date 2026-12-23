import { Article } from "@/reading/Article";
import { places } from "@/reading/places";
import { pageMetadata } from "../product";

export const metadata = pageMetadata("/faq/", "FAQ", "Which calendar files open, why an event may be missing, and how to share a report without the titles of your meetings.");

const first = [
  ["What does the calendar measure?", "It shows how much time your events take up. When events overlap, the time they share counts only once."],
  ["Which files can I open?", "iCalendar files, which end in .ics, up to 40 MB each, and the ZIP file from Google Calendar. You can open several at once."],
] as const;
const others = [
  ["Why is an event missing?", "Cancelled meetings, invitations you declined and entries marked as free are left out. So are entries without a length and those longer than 31 days. The calendar list says how many there were."],
  ["What happens to entries that last the whole day?", "If they are marked as busy, such as a holiday, the day counts as a day off and leaves your working time. Other notes for the whole day are ignored."],
  ["Can I show the report to others?", "Yes. It contains no titles unless you tick them, so it shows how much time went to meetings and not what they were about."],
  ["How do I get hours for an invoice?", "Make a group for each client with a word from the titles, an organiser or a colour. Then save the hours per group as CSV, with one line for each day, month or group. Evenings, weekends and free days are in it too. With a price for the hour, the amount for your own hours stands beside them."],
  ["Why do the report and the table show different amounts?", "The report adds up the hours of everyone in the room, because that is what a meeting costs. The table of hours per group is made for an invoice, so it counts your own hours only."],
  ["Does it change my calendar?", "No. You work with a copy. What you take out here still stands in your calendar until you cancel it there."],
  ["Does it work without the internet?", "Yes, once you have opened it. You can also install it from the address bar of your browser."],
  ["What does this browser remember?", "The calendars you opened last with all your settings, your language, your theme and the design you chose. You can clear the saved work on the privacy page."],
] as const;

const Answer = ([question, answer]: readonly [string, string]) => (
  <div key={question}>
    <dt>{question}</dt>
    <dd>{answer}</dd>
  </div>
);

/** Every question stands on a line of its own, and its answer lies below it. */
export default function Page() {
  return (
    <Article title="FAQ">
      <dl className="answers">
        {first.map(Answer)}
        <div className="across">
          <dt>Where do I find my calendar file?</dt>
          <dd>
            {places.map(({ name, steps }) => (
              <p key={name}>
                <b translate="no">{name}</b>
                <span>{steps}</span>
              </p>
            ))}
          </dd>
        </div>
        {others.map(Answer)}
      </dl>
      <a className="btn primary" href="/editor/">
        Open the editor
      </a>
    </Article>
  );
}
