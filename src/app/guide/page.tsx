import { Article } from "@/reading/Article";
import { ExampleDial } from "@/reading/ExampleDial";
import { Stretch } from "@/reading/Stretch";
import { pageMetadata } from "../product";

export const metadata = pageMetadata("/guide/", "How it works", "How to read the day dial, what counts as unbroken time, and how to get from a calendar file to a report.");

const steps = [
  "Open your calendar file. You can open several calendars; a meeting that stands in two of them counts once.",
  "Set your working hours, your break, your working days and the first day of your week.",
  "Look for the heavy weeks in the year and click one.",
  "Sort the meetings by what they break up. That is often not the longest one.",
  "Try what happens when a meeting is half as long, takes place every other time, or goes.",
  "Save the report as a picture, print it, or take the hours of each group into a spreadsheet. All of them show the calendar after your changes.",
];
const keys = [
  ["Turn the dial by a week", "Left and right arrow"],
  ["Turn it by four weeks", "Page up and page down"],
  ["First and last week of the year", "Home and End"],
  ["Take out the chosen meeting", "Delete"],
  ["Search the titles", "/"],
  ["Undo", "Ctrl or ⌘ and Z"],
  ["Save the report", "Ctrl or ⌘ and S"],
  ["All commands", "Ctrl or ⌘ and K"],
] as const;

/** A made-up Monday, in hours: a call, an early one, one after lunch and a long one. */
const rest = [
  [12, 13],
  [15, 16.25],
] as const;
const early = [9.75, 10.25] as const;

export default function Page() {
  return (
    <Article title="How it works" lead="A day runs over the dial from left to right, like the sun. What you planned stands above the line. What it leaves you lies below.">
      <section className="reading-dial">
        <div className="reading-figure">
          <ExampleDial />
        </div>
        <div>
          <h2>Reading the dial</h2>
          <dl>
            <div>
              <dt>The outer ring is the year</dt>
              <dd>Every day is a ray, as long as its meetings. Drag the ring, or use the arrow keys, and the weeks go by.</dd>
            </div>
            <div>
              <dt>The coloured rim is the clock</dt>
              <dd>Dawn is on the left, noon at the top, night on the right. Your working hours get more room than the others. The white hand shows what time it is now.</dd>
            </div>
            <div>
              <dt>Every ring inside is a day</dt>
              <dd>The first day of the week is on the outside. A solid block is a meeting, in the colour of its hour.</dd>
            </div>
            <div>
              <dt>Below the line is the mirror</dt>
              <dd>A bundle of lines is free time in one piece. A single short line is a gap that is too short to use.</dd>
            </div>
          </dl>
        </div>
      </section>
      <section>
        <h2>From a calendar to a report</h2>
        <ol className="way">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <a className="btn primary" href="/editor/">
          Open the editor
        </a>
      </section>
      <section>
        <h2>How it is measured</h2>
        <dl className="examples">
          <div>
            <dt>In meetings</dt>
            <dd>The time that is taken inside your working hours. When meetings overlap, the time they share counts once.</dd>
            <dd className="example">
              <Stretch meetings={[early, ...rest]} />
            </dd>
          </div>
          <div>
            <dt>In one piece</dt>
            <dd>A free stretch inside your working hours that is long enough. You decide how long that is, from 30 minutes to four hours. If a stretch is long enough, all of it counts.</dd>
            <dd className="example">
              <Stretch meetings={rest} />
            </dd>
          </div>
          <div>
            <dt>Breaks up</dt>
            <dd>The hours that would come back in one piece if the meeting did not exist: its own time, and the gaps around it that are too short to use.</dd>
            <dd className="example">
              <Stretch meetings={[early]} />
              <Stretch meetings={[]} />
            </dd>
          </div>
        </dl>
        <dl className="measures">
          <div>
            <dt>Days off</dt>
            <dd>Entries that last all day and are marked as busy, such as holidays, take the day out of your working time. Other notes for the whole day are ignored.</dd>
          </div>
          <div>
            <dt>Left out</dt>
            <dd>Cancelled meetings, invitations you declined, entries marked as free, and entries without a length or longer than 31 days. The calendar list says how many there were. It also names a series that repeats every few minutes, which is a reminder and not a meeting.</dd>
          </div>
          <div>
            <dt>Time zones</dt>
            <dd>Every meeting appears in the time of your device, also when the file uses another time zone. If nobody knows a zone, its name stands in the calendar list, and its meetings stay at the time written in the file.</dd>
          </div>
          <div>
            <dt>Repeated meetings</dt>
            <dd>They are followed to the end of next year. Dates that were moved or cancelled one by one are taken into account.</dd>
          </div>
        </dl>
      </section>
      <section>
        <h2>With the keyboard</h2>
        <table className="keys">
          <tbody>
            {keys.map(([does, press]) => (
              <tr key={does}>
                <th scope="row">{does}</th>
                <td>{press}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </Article>
  );
}
