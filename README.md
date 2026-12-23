![A working week on the day dial: meetings above the horizon, the time that is left below it](.github/screenshot.jpg)

# TimeMirror

Where does your time go? TimeMirror reads a calendar file and puts a week on a dial. Above the horizon stand the meetings, each hour in its own colour from dawn to night. Below it lies the mirror image, the time that is left. A bundle of lines is free time in one piece, a single short line is a gap too short to use.

**[Open TimeMirror](https://timemirror.deadlymind.com)**, or see the [other free tools](https://deadlymind.com/en/loadout).

## What it can do

- **Turn the year.** Drag the outer ring or use the arrow keys, and the weeks go by. The year also runs across the top of the editor, one thin column for each day. Look at a single day, a week, or the typical week of a month or a year.
- **Find time in one piece.** Say how long a free stretch must be to count, and see how many blocks of 1, 1.5 and 2 hours still fit. Every meeting shows how many hours it breaks up: its own time, and the gaps around it that become too short.
- **Ask what if.** Drag a meeting under the line, make it half as long, hold it every other time, or end everything ten minutes earlier. The app says how many hours a year come back, and every figure, the groups, the report and the tables follow. Every step can be undone, and nothing in your calendar changes.
- **Sort meetings into groups** by a word in the title, by organiser, by colour or by calendar. Each group has its share of the hours and, if you like, a budget.
- **Count what meetings cost** from the number of people and the price of an hour.
- **Open several calendars at once**, also the ZIP file that Google Calendar exports. A meeting that stands in two of them counts once.
- **Respect your week:** working hours, a break, working days, a week that begins on Monday, Sunday or Saturday, and days off taken from the calendar.
- **Save a report** as a picture or print it as a PDF, without titles unless you ask for them. Save the hours of each group as CSV for an invoice, or the daily totals.

There is a sample calendar to play with, a dark theme, a phone layout with everything the large one has, keyboard control throughout, and an interface in 20 languages including Arabic and Urdu.

## Two designs

Two designs of this app live at the same address: the classic one, which visitors see first, and this new one. The button in the header changes between them, and a cookie remembers the choice. The branch `new-design` holds the finished state of the new design, [`main`](https://github.com/Deadlymind/timemirror/tree/main) the classic one. `.github/workflows/publish.yml` on `main` builds both and publishes them together, and `src/design/` explains how the change works.

## Privacy

The file is read, measured and drawn in the browser. There is no account, no server, no upload and no analytics. The calendars you opened last and your settings stay in the storage of the browser until you clear them on the privacy page. The one cookie there is remembers the design if you change it. The site works without a connection once it has been opened.

## How it is built

A static site in Next.js, React and strict TypeScript. The parts worth reading:

- **`src/time`, the engine.** It knows nothing about the screen. Days are whole numbers and times are minutes, so a day is a list of intervals. Working hours minus the joined intervals gives the free pieces. What a meeting breaks up is not a rule of thumb: the engine takes it out, measures the days again and compares.
- **`src/time/plan.ts`, the one place for figures.** The dial, the lists, the groups, the report and the tables all read the same sums, each of them once for the calendar as it is and once with the changes.
- **`src/time/ical.ts`, the reader.** Works in a Web Worker. It first sifts out the lines that matter, then reads every entry on its own, so a broken one is skipped and counted instead of failing the whole file. [ical.js](https://github.com/kewisch/ical.js) takes the lines apart. `repeat.ts` writes out repeats, and `zones.ts` finds the clock behind a name: the ones browsers know, the ones Windows uses, "GMT+0200", or the rules in the file. `zip.ts` opens ZIP archives with the browser's own decompression.
- **`src/dial`, the picture.** One function says at which angle a minute lies. The night is folded up at both ends and the working day gets 1.7 times the room. All shapes are collected into path strings by colour, so a year of 365 days is a few dozen SVG paths. The pages and the report are drawn by the same functions.
- **Colour is time.** Eight colours, one for every third hour, are mixed to 24 in OKLab. They paint the meetings, and the home page runs through the same day from section to section.
- **Weight is hours.** The typeface, Afacad Flux, is variable. Names and figures get heavier with the hours behind them, and lean when they show something that has not happened yet.
- **`src/report`, the sheet.** The report is one SVG. For the picture, the font files that hold its letters are put inside it before a canvas turns it into a PNG.

## Development

Use Node.js 26 and run:

```sh
npm ci
npm run dev        # http://localhost:3000
npm run check      # lint, types, unit tests and the static build
npm run e2e        # browser tests against the built site, in the Chrome of this computer
```

The unit tests lie beside the engine in `src`. The browser tests in `e2e` open files, change, undo, save, check the bytes of what was saved, and go through every page on desktop, tablet and phone, in light and dark, with an accessibility check.

`npm run build` writes the site to `out/`, which any static host can serve. On a push to `main`, GitHub Actions builds both designs and publishes them as one release.
