// What goes from one design to the other. The classic design keeps the language and the theme in this browser and
// nothing of a calendar, so the new one has no work to take over. Runs with both designs behind the real web server.
import { expect, type Page, test } from "@playwright/test";
import { button, listen, open, press, shows } from "./both/steps";
import { settle } from "./site";

const series = (title: string, from: string, until: string, rule: string) => ["BEGIN:VEVENT", `UID:${from}@example.com`, "DTSTAMP:20260101T000000Z", `DTSTART:${from}Z`, `DTEND:${until}Z`, `RRULE:${rule};UNTIL=20261231T000000Z`, `SUMMARY:${title}`, "END:VEVENT"];
/** Two meetings of a kite maker, all through the year. */
const kites = {
  name: "kites.ics",
  mimeType: "text/calendar",
  buffer: Buffer.from(
    [
      ...["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Test//EN", "X-WR-CALNAME:Kites"],
      ...series("Wind council", "20260105T100000", "20260105T103000", "FREQ=WEEKLY;BYDAY=MO,WE"),
      ...series("String supplier", "20260106T130000", "20260106T143000", "FREQ=WEEKLY;INTERVAL=2"),
      ...["END:VCALENDAR", ""],
    ].join("\r\n"),
  ),
};

/** Opens the calendar with a button of the page, in the dialog of the browser. A press before the page is awake does nothing. */
async function choose(page: Page, name: string): Promise<void> {
  const button = page.getByRole("button", { name, exact: true }).filter({ visible: true }).first();
  await expect(async () => {
    const [dialog] = await Promise.all([page.waitForEvent("filechooser", { timeout: 3000 }), button.click({ timeout: 3000 })]);
    await dialog.setFiles(kites);
  }).toPass({ timeout: 30_000 });
}
/** The most frequent events in the classic design, and the calendars that are open in the new one. */
const frequent = (page: Page) => page.locator(".tm-top");
const calendars = (page: Page) => page.locator(".calendars-button");

/** A visitor at work in the classic design: a calendar with its titles, shorter meetings and a longer day. */
async function work(page: Page): Promise<void> {
  await open(page, "/editor/", "classic");
  await settle(page);
  await choose(page, "Open calendar");
  await expect(page.getByText(/^Calendar imported/)).toBeVisible();
  await page.getByRole("button", { name: "Show titles" }).click();
  await expect(frequent(page)).toHaveText([/Wind council/, /String supplier/]);
  await page.getByLabel("Shorten each event").selectOption("30");
  await page.getByLabel(/^Start/).selectOption("480");
}

/** All that this browser keeps for the address, whatever its name. */
const kept = (page: Page): Promise<Record<string, string>> =>
  page.evaluate(async () => {
    const all: Record<string, string> = Object.fromEntries([...Object.entries(localStorage), ...Object.entries(sessionStorage)]);
    for (const { name } of await indexedDB.databases()) all[`database ${name}`] = "";
    return all;
  });

test("the classic design keeps language and theme and nothing else, and the new one leaves both letter by letter", async ({ page }) => {
  const faults = listen(page);
  await work(page);
  await page.getByRole("button", { name: "Toggle theme" }).click();
  await page.locator("header .ld-lang:not(.ld-design) select").selectOption("de");
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await page.waitForTimeout(1500);
  const classic = await kept(page);
  expect(classic).toEqual({ "loadout.language": "de", theme: "dark" });
  const same = async () => {
    const now = await kept(page);
    for (const [name, value] of Object.entries(classic)) expect(now[name], name).toBe(value);
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
    await expect(page.locator("html")).toHaveClass(/dark/);
  };

  // Work in the new design, which keeps it under names of its own.
  const change = page.getByLabel("Was wäre, wenn: Wind council");
  await open(page, "/editor/", "new");
  await settle(page);
  await same();
  await choose(page, "Kalender öffnen");
  await expect(calendars(page)).toHaveText("Kites");
  await change.selectOption("out");
  await page.waitForTimeout(1200);
  await page.goto("/privacy/");
  await expect(page.getByText("In diesem Browser ist ein Kalender gespeichert.")).toBeVisible();
  await same();

  // Back in the classic design nothing of it shows up, and nothing of it gets lost.
  await press(page, "new");
  await page.goto("/editor/");
  await expect(page.getByText(/^Beispielkalender/)).toBeVisible();
  await same();
  await open(page, "/editor/", "new");
  await expect(calendars(page)).toHaveText("Kites");
  await expect(change).toHaveValue("out");
  await same();
  expect(faults).toEqual([]);
});

test("a calendar stays open in the classic design while the new one opens beside it", async ({ page, context }) => {
  const faults = listen(page);
  await work(page);
  const opened = context.waitForEvent("page");
  await button(page, "classic").filter({ visible: true }).first().click();
  const beside = await opened;
  await shows(beside, "new");
  expect(new URL(beside.url()).pathname).toBe("/editor/");
  await expect(calendars(beside)).toContainText("Work, Private");
  await beside.close();

  await shows(page, "classic");
  await expect(frequent(page)).toHaveText([/Wind council/, /String supplier/]);
  await expect(page.getByLabel("Shorten each event")).toHaveValue("30");
  await expect(page.getByLabel(/^Start/)).toHaveValue("480");
  expect(faults).toEqual([]);
});
