// The journeys of TimeMirror: turning the dial, taking meetings out, opening
// calendars, and getting reports and tables back out.
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { archive } from "./archive";
import { overflow, settle, shoot, sizes, standIn, untranslated, watch } from "./site";

const event = (title: string, day: string, from: string, until: string, ...more: string[]) => ["BEGIN:VEVENT", `UID:${title}-${day}-${from}@example.com`, "DTSTAMP:20260101T000000Z", `DTSTART:${day}T${from}00Z`, `DTEND:${day}T${until}00Z`, `SUMMARY:${title}`, ...more, "END:VEVENT"].join("\r\n");
const calendar = (name: string, ...events: string[]) => ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Test//EN", `X-WR-CALNAME:${name}`, ...events, "END:VCALENDAR", ""].join("\r\n");
/** A year of a kite maker. */
const kites = calendar(
  "Kites",
  event("Wind council", "20260105", "1000", "1030", "RRULE:FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20261231T000000Z", "ORGANIZER;CN=Pilar:mailto:pilar@example.com", "ATTENDEE:mailto:a@example.com", "ATTENDEE:mailto:b@example.com"),
  event("String supplier", "20260106", "1300", "1430", "RRULE:FREQ=WEEKLY;INTERVAL=2;UNTIL=20261231T000000Z"),
  event("Secret prototype", "20260108", "0900", "1100"),
  ["BEGIN:VEVENT", "UID:day@example.com", "DTSTART;VALUE=DATE:20260109", "DTEND;VALUE=DATE:20260110", "SUMMARY:Holiday", "TRANSP:OPAQUE", "END:VEVENT"].join("\r\n"),
);
const file = (name: string, text: string | Uint8Array, mimeType = "text/calendar") => ({ name, mimeType, buffer: Buffer.from(text) });

const visit = async (page: Page, path: "/" | "/editor/", extra?: number) => {
  await page.goto(path);
  await settle(page, extra);
};
/** Presses a button that asks for a file, and picks it in the dialog of the browser. */
const choose = async (page: Page, button: Locator, ...files: ReturnType<typeof file>[]) => {
  const [dialog] = await Promise.all([page.waitForEvent("filechooser"), button.click()]);
  await dialog.setFiles(files);
};
const field = (page: Page) => page.locator('input[type="file"]').first();
const open = async (page: Page, ...files: ReturnType<typeof file>[]) => {
  await field(page).setInputFiles(files);
  await expect(page.locator(".reading")).toBeHidden({ timeout: 20_000 });
};
const menu = (page: Page) => page.getByRole("button", { name: "More", exact: true });
/** The rows of a table, without the mark at its start. */
const rowsOf = (bytes: Buffer) => bytes.toString("utf8").slice(1).trim().split("\r\n");
/** Everything the report says, as it would be printed. */
const reported = async (page: Page) => {
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  const texts = await page.locator(".print svg.sheet text").allTextContents();
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  return texts.map((text) => text.replaceAll("\u00a0", " "));
};
/** By how much a table is wider than the room it has. */
const spill = (page: Page) => page.locator("#list").evaluate((list) => Math.round(Math.max(0, ...[...list.querySelectorAll("table")].map((one) => one.getBoundingClientRect().width - list.getBoundingClientRect().width))));
/** The week on the dial. */
const when = (page: Page) => page.locator(".dial-pane .when");
const downloaded = async (page: Page, start: () => Promise<unknown>) => {
  const [download] = await Promise.all([page.waitForEvent("download"), start()]);
  return { name: download.suggestedFilename(), bytes: readFileSync((await download.path()) as string) };
};
const accessible = async (page: Page) => {
  // A row that has gone halfway under the bar would count as too small to press. At the top of the page nothing lies under it.
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  return violations.filter(({ impact }) => impact === "serious" || impact === "critical").map(({ id, nodes }) => `${id}: ${nodes[0]?.target.join(" ")} ${nodes[0]?.any[0]?.message ?? ""}`);
};
/** Drags around the middle of the dial, by an angle in degrees. */
const turn = async (page: Page, dial: Locator, by: number) => {
  await dial.scrollIntoViewIfNeeded();
  const box = await dial.boundingBox();
  if (!box) throw new Error("no dial");
  const at = (degrees: number) => [box.x + box.width / 2 + box.width * 0.44 * Math.cos((degrees * Math.PI) / 180), box.y + box.height / 2 + box.height * 0.44 * Math.sin((degrees * Math.PI) / 180)] as const;
  await page.mouse.move(...at(-60));
  await page.mouse.down();
  for (let step = 1; step <= 10; step += 1) await page.mouse.move(...at(-60 + (by * step) / 10));
  await page.mouse.up();
};

test.describe("home", () => {
  test("turns the dial with keys, buttons and the hand", async ({ page }) => {
    const problems = watch(page);
    await visit(page, "/");
    const dial = page.getByRole("slider", { name: "Week of the year" });
    await expect(dial).toHaveAttribute("aria-valuetext", /^Week 12, 16 to 22 March: 14\sh\s45 in meetings, 21\sh left/);
    await dial.focus();
    await page.keyboard.press("ArrowRight");
    await expect(dial).toHaveAttribute("aria-valuetext", /^Week 13,/);
    await page.keyboard.press("PageDown");
    await expect(dial).toHaveAttribute("aria-valuetext", /^Week 9,/);
    await page.keyboard.press("End");
    await expect(dial).toHaveAttribute("aria-valuetext", /^Week 53,/);
    await page.keyboard.press("Home");
    await expect(dial).toHaveAttribute("aria-valuetext", /^Week 1,/);
    await page.getByRole("button", { name: "Week after" }).click();
    await expect(dial).toHaveAttribute("aria-valuetext", /^Week 2,/);
    // A quarter turn against the clock is a quarter of the year.
    await turn(page, page.locator(".hero .dial"), -90);
    await expect(dial).toHaveAttribute("aria-valuetext", /^Week 1[4-6],/);
    expect(problems).toEqual([]);
  });

  test("takes a meeting out, by name and by dragging it under the line, and hands it to the editor", async ({ page }) => {
    await visit(page, "/", 1200);
    const status = page.locator('.hero .outs [role="status"]');
    const names = page.getByRole("group", { name: "Which of these meetings could go?" });
    await names.getByRole("button", { name: "Daily stand-up" }).click();
    await expect(status).toContainText("120\u00a0h a year come back. Time in one piece grows by 185\u00a0h, because the gaps around the meeting close.");
    await settle(page, 400);
    await shoot(page, "home-taken-out");
    await status.getByRole("button", { name: "Put everything back" }).click();
    await expect(status).not.toContainText("a year come back");
    await expect(names.getByRole("button", { name: "Daily stand-up" })).toHaveAttribute("aria-pressed", "false");

    await page.locator(".hero .dial").evaluate((one) => one.scrollIntoView({ block: "center", behavior: "instant" }));
    const block = page.locator('.hero [data-series="client call"] .dial-block').first();
    const box = await block.boundingBox();
    const dial = await page.locator(".hero .dial").boundingBox();
    if (!box || !dial) throw new Error("no block");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, dial.y + dial.height / 2 - 20, { steps: 6 });
    await page.mouse.move(box.x + box.width / 2, dial.y + dial.height * 0.7, { steps: 6 });
    await shoot(page, "home-folding");
    await page.mouse.up();
    await expect(names.getByRole("button", { name: "Client call" })).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("link", { name: "Open this week in the editor" }).first().click();
    await expect(page).toHaveURL(/\/editor\/$/);
    await expect(page.getByLabel("What if: Client call")).toHaveValue("out");
    await expect(when(page)).toContainText("Week 12");
    // What was taken over is a step like any other.
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByLabel("What if: Client call")).toHaveValue("");
  });

  test("puts out the free time that is too short to count", async ({ page }) => {
    await visit(page, "/");
    const sum = page.locator(".year-sum");
    await expect(sum).toContainText("1,103");
    await page.locator(".year").getByRole("spinbutton", { name: "One piece has at least" }).fill("120");
    await expect(sum).not.toContainText("1,103");
    const days = page.getByRole("slider", { name: "Day of the year" });
    await days.focus();
    await page.keyboard.press("ArrowRight");
    await expect(days).toHaveAttribute("aria-valuetext", /^Wednesday 18 March/);
  });

  test("reckons what the dearest meeting costs", async ({ page }) => {
    await visit(page, "/");
    const price = page.locator(".price");
    await expect(price).toContainText("Daily stand-up");
    await expect(price).toContainText("€48,398");
    await page.getByRole("spinbutton", { name: "Cost of an hour" }).fill("100");
    await expect(price).toContainText("€107,550");
    await page.getByRole("combobox", { name: "Currency" }).selectOption("GBP");
    await expect(price).toContainText("£107,550");
  });

  test("opens a calendar straight from the first page", async ({ page }) => {
    await visit(page, "/");
    await choose(page, page.getByRole("button", { name: "Open your calendar" }).first(), file("kites.ics", kites));
    await expect(page).toHaveURL(/\/editor\/$/);
    await expect(page.getByText("Opened Kites")).toBeVisible();
    await expect(page.getByRole("button", { name: "Wind council", exact: true })).toBeVisible();
  });

  test("says so when the browser does not pass the calendar on", async ({ page }) => {
    await page.addInitScript(() => {
      IDBFactory.prototype.open = () => {
        throw new DOMException("Refused", "SecurityError");
      };
    });
    await visit(page, "/");
    await choose(page, page.getByRole("button", { name: "Open your calendar" }).first(), file("kites.ics", kites));
    await expect(page.getByText("The calendar could not be handed to the editor.")).toBeVisible();
    expect(new URL(page.url()).pathname).toBe("/");
    await page.getByRole("button", { name: "Open the editor" }).click();
    await expect(page).toHaveURL(/\/editor\/$/);
    await settle(page);
    await expect(page.getByText("This browser does not keep your work.")).toBeVisible();
    await open(page, file("kites.ics", kites));
    await expect(page.getByRole("button", { name: "Wind council", exact: true })).toBeVisible();
  });
});

test.describe("editor", () => {
  test("tries out a change, undoes it and does it again", async ({ page }) => {
    const problems = watch(page);
    await visit(page, "/editor/");
    const dial = page.locator(".dial-wheel");
    await expect(dial).toHaveAttribute("aria-valuetext", /14\sh\s45 in meetings, 21\sh left/);
    await shoot(page, "editor-start");
    await page.getByLabel("What if: Daily stand-up").selectOption("out");
    await expect(page.locator(".left-if")).toContainText("120\u00a0h a year come back.");
    await expect(dial).toHaveAttribute("aria-valuetext", /12\sh\s15 in meetings/);
    await page.getByLabel("What if: Client call").selectOption("half");
    await settle(page, 300);
    await shoot(page, "editor-what-if");
    await page.keyboard.press("ControlOrMeta+z");
    await expect(page.getByLabel("What if: Client call")).toHaveValue("");
    await page.keyboard.press("ControlOrMeta+z");
    await expect(dial).toHaveAttribute("aria-valuetext", /14\sh\s45 in meetings/);
    await menu(page).click();
    await page.getByRole("button", { name: "Redo" }).click();
    await expect(page.getByLabel("What if: Daily stand-up")).toHaveValue("out");
    await settle(page, 200);
    await shoot(page, "editor-more");
    expect(await accessible(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Put everything back" }).click();
    await expect(page.getByLabel("What if: Daily stand-up")).toHaveValue("");
    expect(problems).toEqual([]);
  });

  test("counts the blocks that still fit, and says what would come back", async ({ page }) => {
    await page.setViewportSize(sizes.desktop);
    await visit(page, "/editor/");
    const blocks = page.getByRole("group", { name: "Blocks that still fit" });
    await expect(blocks.getByRole("button")).toHaveText([/^\d+ × 1\sh$/, /^\d+ × 1\sh\s30$/, /^\d+ × 2\sh$/]);
    const left = page.locator(".left-pane .summary");
    await expect(left).toContainText("21\u00a0h in 12 pieces, the longest");
    await blocks.getByRole("button").nth(2).click();
    await expect(page.getByRole("spinbutton", { name: "One piece has at least" })).toHaveValue("120");
    await expect(left).not.toContainText("in 12 pieces");
    await blocks.getByRole("button").first().click();
    await page.getByLabel("What if: Daily stand-up").selectOption("out");
    await expect(left).toContainText("25\u00a0h\u00a015 instead of 21\u00a0h");
    await page.getByRole("slider", { name: "End every meeting earlier by" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator(".changes li")).toHaveCount(1);
    await settle(page, 300);
    await shoot(page, "editor-changes");
    await page.getByRole("button", { name: "How this is calculated" }).click();
    await expect(page.getByRole("dialog", { name: "How this is calculated" })).toBeVisible();
    await settle(page, 300);
    await shoot(page, "editor-how");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Put Daily stand-up back" }).click();
    await expect(page.getByLabel("What if: Daily stand-up")).toHaveValue("");
    expect(await accessible(page)).toEqual([]);
  });

  test("leaves room for the list, for the dial and for every column", async ({ page }) => {
    const sill = page.locator(".left-pane > header");
    /** Meetings that can be read in full above the line that stays at the bottom. */
    const readable = async () => {
      const line = (await sill.boundingBox())?.y ?? 0;
      return page.locator(".meetings tbody tr").evaluateAll((rows, until) => rows.filter((row) => row.getBoundingClientRect().bottom <= until + 1).length, line);
    };
    /** The dial stays while the list goes by. By how much both halves of the line miss each other at the end of the page. */
    const apart = async () => {
      await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
      await settle(page, 200);
      const [dial, line] = [await page.locator(".dial-pane .dial").boundingBox(), await sill.boundingBox()];
      if (!dial || !line) throw new Error("no line");
      return Math.abs(line.y + 1.5 - (dial.y + dial.height / 2));
    };
    for (const [width, height, rows] of [[1440, 900, 9], [1280, 720, 8], [1366, 650, 6]] as const) {
      await page.setViewportSize({ width, height });
      await visit(page, "/editor/");
      expect(await readable(), `${width} by ${height}`).toBeGreaterThanOrEqual(rows);
      expect(await spill(page), `${width} by ${height}`).toBe(0);
      const line = await sill.boundingBox();
      expect(line && Math.round(line.y + line.height), `${width} by ${height}`).toBeLessThanOrEqual(height);
      await shoot(page, `editor-${width}`);
      expect(await apart(), `${width} by ${height}`).toBeLessThanOrEqual(1.5);
      await shoot(page, `editor-${width}-end`);
      // Also when there is more to say about what is left.
      await page.getByLabel("What if: Daily stand-up").selectOption("out");
      await page.getByLabel("What if: Client call").selectOption("half");
      expect(await apart(), `${width} by ${height}, changed`).toBeLessThanOrEqual(1.5);
      await shoot(page, `editor-${width}-changed`);
      await page.getByRole("button", { name: "Put everything back" }).click();
    }
    await page.setViewportSize({ width: 1280, height: 720 });
    await visit(page, "/editor/");
    const dial = await page.locator(".dial-pane .dial").boundingBox();
    expect(dial && dial.y + dial.height).toBeLessThanOrEqual(720);
    await page.getByRole("button", { name: "Day", exact: true }).click();
    await settle(page, 200);
    expect(await spill(page)).toBe(0);
    // A tablet on its side has less room, and still shows what everything costs.
    await page.setViewportSize({ width: 1024, height: 768 });
    for (const kind of ["Week", "Day"]) {
      await page.getByRole("button", { name: kind, exact: true }).click();
      await settle(page, 200);
      expect(await spill(page), kind).toBe(0);
    }
    await shoot(page, "laptop-day");
  });

  test("shows the button without scrolling, whatever the size of the window", async ({ page }) => {
    for (const [width, height] of [[1440, 900], [1024, 768], [768, 1024], [390, 844], [360, 740]] as const) {
      await page.setViewportSize({ width, height });
      await visit(page, "/", 100);
      const button = await page.getByRole("button", { name: "Open your calendar" }).first().boundingBox();
      expect(button && button.y + button.height, `${width} by ${height}`).toBeLessThanOrEqual(height);
    }
  });

  test("moves through the year, month, week and day", async ({ page }) => {
    await visit(page, "/editor/");
    const label = when(page);
    await page.getByRole("button", { name: "Forward" }).click();
    await expect(label).toContainText("Week 13");
    await page.getByRole("button", { name: "Month", exact: true }).click();
    await expect(label).toContainText("March");
    await expect(label).toContainText("A typical week");
    await settle(page, 300);
    await shoot(page, "editor-month");
    await page.getByRole("button", { name: "Year", exact: true }).click();
    await expect(label).toContainText("2026");
    await settle(page, 300);
    await shoot(page, "editor-year");
    // The largest counts still stand side by side.
    expect(new Set(await page.locator(".blocks button").evaluateAll((all) => all.map((one) => one.getBoundingClientRect().top))).size).toBe(1);
    const year = page.getByRole("slider", { name: "Day of the year" });
    await year.focus();
    await page.keyboard.press("ArrowRight");
    await expect(label).toContainText("Week 13");
    await page.getByRole("button", { name: "Day", exact: true }).click();
    await expect(label).toContainText("Tuesday");
    // A single day is a diary: in order, with the time each meeting starts.
    await expect(page.locator(".meetings thead")).toContainText("Starts");
    await expect(page.locator(".meetings tbody tr").first()).toContainText("06:45");
    await settle(page, 300);
    await shoot(page, "editor-day");
    await page.getByRole("tab", { name: "Days" }).click();
    await page.getByRole("button", { name: "Week", exact: true }).click();
    await expect(page.locator(".days tbody tr")).toHaveCount(5);
    await shoot(page, "editor-days");
  });

  test("sorts meetings into groups with a budget and saves their hours", async ({ page }) => {
    await visit(page, "/editor/");
    await page.getByRole("tab", { name: "Groups" }).click();
    await expect(page.locator(".group").first()).toContainText("Clients");
    await page.locator(".idea").first().click();
    const mine = page.getByRole("region", { name: "The open group" });
    await expect(mine).toBeInViewport({ ratio: 0.9 });
    await mine.getByRole("textbox", { name: "Name" }).fill("Singing");
    await mine.getByRole("spinbutton", { name: "Budget, hours a week" }).fill("1");
    await expect(mine.locator(".group-budget")).toContainText("a week");
    await mine.getByRole("combobox", { name: "Kind of rule" }).selectOption("organiser");
    await mine.getByRole("combobox", { name: "Value of the rule" }).fill("Milan");
    await mine.getByRole("button", { name: "Add rule" }).click();
    await expect(mine.locator(".rules li")).toHaveCount(2);
    await shoot(page, "editor-groups");
    expect(await accessible(page)).toEqual([]);

    await page.getByRole("button", { name: "Save report" }).click();
    await settle(page, 300);
    await shoot(page, "editor-save");
    expect(await accessible(page)).toEqual([]);
    await page.getByRole("combobox", { name: "One line for each" }).selectOption("all");
    const { name, bytes } = await downloaded(page, () => page.getByRole("button", { name: /Hours per group as CSV/ }).click());
    expect(name).toBe("Hours per group 2026-03-16.csv");
    const lines = rowsOf(bytes);
    expect(lines[0]).toBe("Group,Date,Hours,Minutes,Event count,Amount for your hours,Currency");
    expect(lines).toContainEqual(expect.stringMatching(/^Clients,"Week 12, 16 to 22 March 2026",3,180,3,135,EUR$/));
    expect(lines.some((line) => line.startsWith("Singing,"))).toBe(true);
    // Closed, the hand is back on the button of the group.
    await mine.getByRole("button", { name: "Done" }).click();
    await expect(mine).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Singing/ })).toBeFocused();
  });

  // The figures are counted by hand: week 12 of the sample has 14 h 45 in meetings of 40, and the five stand-ups take 2 h 30 of them.
  test("says the same in every place after a change", async ({ page }) => {
    await visit(page, "/editor/");
    const summary = page.locator(".planned .summary");
    await expect(summary).toContainText("23 events, 37% of working hours booked, 4\u00a0h\u00a030 outside working hours");
    expect((await reported(page)).join("\n")).toContain("€4,523 for everyone’s hours, at €45 an hour");
    await page.getByLabel("What if: Daily stand-up").selectOption("out");
    await expect(page.locator(".dial-wheel")).toHaveAttribute("aria-valuetext", /12\sh\s15 in meetings, 25\sh\s15 left/);
    await expect(summary).toContainText("18 events, 31% of working hours booked, 4\u00a0h\u00a030 outside working hours");
    await expect(page.locator(".list-foot")).toContainText("€3,510 for everyone’s hours, at €45 an hour.");
    await page.getByRole("tab", { name: "Groups" }).click();
    const team = page.locator("button.group").filter({ hasText: "Team" });
    await expect(team).toContainText("4\u00a0h\u00a045");
    await expect(team).toContainText("15\u00a0min a week under the budget");
    await shoot(page, "editor-groups-changed");

    // A filter narrows the list, never the report.
    const texts = await reported(page);
    await page.getByRole("searchbox", { name: "Filter titles" }).fill("swim");
    await settle(page, 300);
    expect(await reported(page)).toEqual(texts);
    const all = texts.join("\n");
    for (const part of ["After changes: 1 meeting taken out", "12 h 15", "in meetings, 31% of the working hours", "25 h 15", "2 h 30 less in meetings than now", "Whole meetings, 4 h 30 of them outside working hours", "€3,510 for everyone’s hours, at €45 an hour"]) expect(all).toContain(part);
    expect(all).not.toContain("Daily stand-up");

    await page.getByRole("button", { name: "Save report" }).click();
    await expect(page.getByText("All of these show the calendar after your changes.")).toBeVisible();
    await page.getByRole("combobox", { name: "One line for each" }).selectOption("all");
    const { bytes } = await downloaded(page, () => page.getByRole("button", { name: /Hours per group as CSV/ }).click());
    const minutes = rowsOf(bytes).slice(1).map((line) => Number(line.replace(/"[^"]*"/, "").split(",")[3]));
    expect(minutes.reduce((sum, one) => sum + one, 0)).toBe(16 * 60 + 45);
    // With the titles, the report names what was changed.
    await page.getByRole("button", { name: "Save report" }).click();
    await page.getByRole("checkbox", { name: /Show the titles/ }).check();
    await page.keyboard.press("Escape");
    expect((await reported(page)).join("\n")).toContain("After changes: Daily stand-up taken out");
  });

  test("lays the sample over a calendar of your own, and finds the way back", async ({ page }) => {
    await visit(page, "/editor/");
    await open(page, file("kites.ics", kites));
    await page.getByLabel("What if: Wind council").selectOption("out");
    const names = page.locator(".calendars-button");
    const sample = async () => {
      await names.click();
      await page.getByRole("dialog", { name: "Calendars" }).getByRole("button", { name: "Open the sample" }).click();
      await expect(page.getByText("Your own calendar is kept.")).toBeVisible();
      await expect(page.getByLabel("What if: Daily stand-up")).toHaveValue("");
    };
    await sample();
    await settle(page, 300);
    await shoot(page, "editor-sample-over");
    await page.getByRole("button", { name: "Back to your calendar" }).click();
    await expect(names).toHaveText("Kites");
    await expect(page.getByLabel("What if: Wind council")).toHaveValue("out");
    // The sample never takes the place of what is kept.
    await sample();
    await page.waitForTimeout(1200);
    await page.reload();
    await settle(page);
    await expect(names).toHaveText("Kites");
    await expect(page.getByLabel("What if: Wind council")).toHaveValue("out");
    await sample();
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect(names).toHaveText("Kites");
  });

  test("lets go of the last calendar, and brings it back", async ({ page }) => {
    await visit(page, "/editor/");
    await open(page, file("kites.ics", kites));
    const names = page.locator(".calendars-button");
    await names.click();
    await page.getByRole("button", { name: "Remove Kites" }).click();
    await expect(page.getByText("Removed Kites")).toBeVisible();
    await expect(names).toContainText("Work, Private");
    await page.locator(".k-toast").getByRole("button", { name: "Undo" }).click();
    await expect(names).toHaveText("Kites");
    await names.click();
    await page.getByRole("button", { name: "Remove Kites" }).click();
    await page.waitForTimeout(1200);
    await page.reload();
    await settle(page);
    await expect(names).toContainText("Work, Private");
  });

  test("counts a workshop on a free Saturday, and sets no price of its own", async ({ page }) => {
    await visit(page, "/editor/");
    // Tuesday 16:00 to 18:30 and 18:00 to 19:00: two hours after work, the shared half hour counted once.
    const guests = ["a", "b", "c", "d"].map((one) => `ATTENDEE:mailto:${one}@example.com`);
    await open(page, file("shop.ics", calendar("Shop", event("Workshop", "20260321", "1000", "1400", "ORGANIZER:mailto:me@example.com", ...guests), event("Review", "20260317", "1600", "1830"), event("Handover", "20260317", "1800", "1900"))));
    await expect(when(page)).toContainText("Week 12");
    await expect(page.locator(".planned .summary")).toContainText("3 events, 3% of working hours booked, 2\u00a0h outside working hours, 4\u00a0h on free days");
    await expect(page.locator(".list")).not.toContainText("€");
    expect((await reported(page)).join("\n")).not.toContain("€");
    await page.locator(".meetings").getByRole("button", { name: "Set a price" }).click();
    await page.getByRole("dialog", { name: "Price of an hour" }).getByRole("spinbutton").fill("45");
    await settle(page, 200);
    await shoot(page, "editor-price");
    await page.keyboard.press("Escape");
    // Five people for four hours, and one for two and a half and for one.
    await expect(page.locator(".list-foot")).toContainText("€1,058 for everyone’s hours, at €45 an hour.");
    await page.getByRole("button", { name: "Save report" }).click();
    const { bytes } = await downloaded(page, () => page.getByRole("button", { name: /Hours per group as CSV/ }).click());
    expect(rowsOf(bytes)).toEqual(["Group,Date,Hours,Minutes,Event count,Amount for your hours,Currency", "In no group,2026-03-17,3,180,2,135,EUR", "In no group,2026-03-21,4,240,1,180,EUR"]);
  });

  test("names both years at the turn of the year, and begins the week on Sunday", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-22T10:00:00Z"));
    await visit(page, "/editor/");
    await open(page, file("late.ics", calendar("Late", event("Stock check", "20261230", "1000", "1200"), event("Fair", "20270103", "1000", "1200"))));
    const dial = page.locator(".dial-wheel");
    await expect(when(page)).toContainText("Week 53");
    await expect(dial).toHaveAttribute("aria-valuetext", /^Week 53, 28 Dec 2026 to 3 Jan 2027:/);
    // The first and the last week of a year are in that year.
    await dial.focus();
    await page.keyboard.press("Home");
    await expect(dial).toHaveAttribute("aria-valuetext", /^Week 1, 29 Dec 2025 to 4 Jan 2026:/);
    await page.keyboard.press("End");
    await expect(dial).toHaveAttribute("aria-valuetext", /^Week 53, 28 Dec 2026 to 3 Jan 2027:/);
    await expect(page.locator(".meetings tbody tr")).toHaveCount(2);
    await page.locator(".hours-button").click();
    await page.getByRole("combobox", { name: "First day of the week" }).selectOption("6");
    await page.keyboard.press("Escape");
    await expect(dial).toHaveAttribute("aria-valuetext", /27 Dec 2026 to 2 Jan 2027:/);
    await expect(page.locator(".meetings tbody tr")).toHaveCount(1);
  });

  test("saves the report as a picture, without titles", async ({ page }) => {
    const problems = watch(page);
    await visit(page, "/editor/");
    const { name, bytes } = await downloaded(page, () => page.keyboard.press("ControlOrMeta+s"));
    expect(name).toBe("calendar-report 2026-03-16.png");
    expect(bytes.subarray(1, 4).toString()).toBe("PNG");
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([3368, 2380]);
    await expect(page.getByText("Saved calendar-report 2026-03-16.png")).toBeVisible();
    // What the picture looks like, for people to judge.
    const view = await page.context().newPage();
    await view.setViewportSize({ width: 1263, height: 893 });
    await view.setContent(`<body style="margin:0"><img style="width:100%" src="data:image/png;base64,${bytes.toString("base64")}">`);
    await view.waitForTimeout(300);
    await shoot(view, "report-picture");
    expect(problems).toEqual([]);
  });

  test("prints the report instead of the page", async ({ page }) => {
    await visit(page, "/editor/");
    await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
    const sheet = page.locator(".print svg.sheet");
    await expect(sheet).toHaveCount(1);
    expect(await sheet.textContent()).toContain("Reviews and committees");
    expect(await sheet.textContent()).not.toContain("Handle committee");
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
    await expect(sheet).toHaveCount(0);
  });

  test("opens calendars of its own, several at once, and finds them again", async ({ page }) => {
    const problems = watch(page);
    await visit(page, "/editor/");
    await open(page, file("kites.ics", kites));
    await expect(page.getByText("Opened Kites")).toBeVisible();
    await expect(page.getByRole("button", { name: "Wind council", exact: true })).toBeVisible();
    await expect(page.locator(".calendars-button")).toContainText("Kites");
    await settle(page, 300);
    await shoot(page, "editor-own");
    // The same calendar, saved again later, takes the place of the older one.
    await open(page, file("kites (1).ics", kites.replaceAll("String supplier", "New string supplier")));
    await expect(page.getByText("It took the place of the older one with this name.")).toBeVisible();
    await expect(page.locator(".calendars-button")).toHaveText("Kites");
    const google = archive([{ name: "takeout/choir.ics", text: calendar("Choir", event("Rehearsal", "20260107", "1600", "1700")), packed: true }, { name: "takeout/empty.ics", text: calendar("Empty"), packed: true }]);
    await open(page, file("takeout.zip", google, "application/zip"));
    // What could not be opened is named beside what was.
    const opened = page.locator(".k-toast").filter({ hasText: "Opened Choir" });
    await expect(opened).toContainText("1 timed event");
    await expect(opened).toContainText("was not opened. There is nothing in this calendar that takes time");
    await settle(page, 300);
    await shoot(page, "editor-opened-partly");
    await expect(page.locator(".calendars-button")).toContainText("Kites, Choir");
    await page.locator(".calendars-button").click();
    await expect(page.locator(".pop .calendars li")).toHaveCount(2);
    await settle(page, 300);
    await shoot(page, "editor-calendars");
    await page.keyboard.press("Escape");

    // Set the clock to the week with the holiday.
    await page.getByRole("slider", { name: "Day of the year" }).focus();
    await page.keyboard.press("Home");
    await page.keyboard.press("ArrowUp");
    await expect(when(page)).toContainText("Week 2");
    await expect(page.getByRole("button", { name: "Secret prototype", exact: true })).toBeVisible();
    await menu(page).click();
    await page.getByRole("checkbox", { name: /Hide titles/ }).check();
    await expect(page.getByRole("button", { name: "Secret prototype", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Meeting 1", exact: true })).toBeVisible();
    await page.getByRole("checkbox", { name: /Hide titles/ }).uncheck();
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Save report" }).click();
    await expect(page.getByRole("dialog", { name: "Save report" })).toBeVisible();
    const { bytes } = await downloaded(page, () => page.getByRole("button", { name: /Days as CSV/ }).click());
    const lines = rowsOf(bytes);
    expect(lines).toHaveLength(5);
    expect(lines[1]).toMatch(/^2026-01-05,1,30,30,0,/);
    expect(lines.join()).not.toContain("prototype");

    await page.getByLabel("What if: Secret prototype").selectOption("out");
    await page.waitForTimeout(1200);
    await page.reload();
    await settle(page);
    await expect(page.locator(".calendars-button")).toContainText("Kites, Choir");
    await expect(when(page)).toContainText("Week 2");
    await expect(page.getByLabel("What if: Secret prototype")).toHaveValue("out");

    await page.goto("/privacy/");
    await page.getByRole("button", { name: "Clear saved work" }).click();
    await expect(page.getByText("The saved work is gone from this browser.")).toBeVisible();
    await visit(page, "/editor/");
    await expect(page.locator(".calendars-button")).toContainText("Work, Private");
    expect(problems).toEqual([]);
  });

  test("says what is wrong with a file", async ({ page }) => {
    await visit(page, "/editor/");
    await open(page, file("holiday.ics", "Private customer code"));
    const alert = page.getByRole("alert").filter({ hasText: "holiday.ics was not opened." });
    await expect(alert).toContainText("This file is not a calendar. Choose an iCalendar file, its name usually ends in .ics.");
    await expect(alert).not.toContainText("customer");
    await settle(page, 300);
    await expect(page.locator(".calendars-button")).toContainText("Work, Private");
    await shoot(page, "editor-problem");
  });

  test("finds meetings by their title and keeps the free time honest", async ({ page }) => {
    await visit(page, "/editor/");
    await page.locator("body").press("/");
    await page.keyboard.type("stand-up");
    await expect(page.locator(".meetings tbody tr")).toHaveCount(2);
    await expect(page.locator(".planned .summary")).toContainText("7 events, 3\u00a0h\u00a030");
    // Nine people five times for half an hour, and four people twice.
    await expect(page.locator(".list-foot")).toContainText("€1,193 for everyone’s hours, at €45 an hour.");
    await expect(page.locator(".dial-wheel")).toHaveAttribute("aria-valuetext", /21\sh left/);
    await settle(page, 300);
    await shoot(page, "editor-filter");
    await page.getByRole("searchbox", { name: "Filter titles" }).fill("nothing like this");
    await expect(page.getByText("No matching events.")).toBeVisible();
  });

  test("measures other working hours", async ({ page }) => {
    await visit(page, "/editor/");
    await page.locator(".hours-button").click();
    const sheet = page.getByRole("dialog", { name: "Working hours" });
    await sheet.getByLabel("Start").selectOption("360");
    await sheet.getByRole("button", { name: "Sat" }).click();
    await settle(page, 300);
    await shoot(page, "editor-hours");
    await page.keyboard.press("Escape");
    await expect(page.locator(".hours-button")).toContainText("06:00–17:00");
    await expect(page.locator(".dial-wheel")).toHaveAttribute("aria-valuetext", /16\sh\s45 in meetings/);
  });
});

test("keeps a change when the page is left right after it", async ({ page }) => {
  test.setTimeout(120_000);
  await visit(page, "/editor/");
  const cut = page.getByRole("spinbutton", { name: "End every meeting earlier by" });
  const lost: string[] = [];
  // Long before the draft is written by itself, at that very moment, and after it.
  for (const [index, wait] of [0, 0, 0, 100, 300, 500, 650, 700, 750].entries()) {
    const minutes = String(index + 1);
    await cut.fill(minutes);
    await page.waitForTimeout(wait);
    await page.goto("/faq/");
    await visit(page, "/editor/");
    await expect(cut)
      .toHaveValue(minutes, { timeout: 3000 })
      .catch(async () => lost.push(`left after ${wait} ms: ${minutes} became ${await cut.inputValue()}`));
  }
  expect(lost).toEqual([]);
});

test.describe("on a phone", () => {
  test.use({ viewport: sizes.phone, hasTouch: true, isMobile: true });

  test("opens, changes, saves and finds the work again", async ({ page }) => {
    const problems = watch(page);
    await visit(page, "/editor/");
    const deck = page.getByRole("navigation", { name: "Panels" });
    await expect(page.locator(".dial-wheel")).toHaveAttribute("aria-valuetext", /14\sh\s45/);
    await expect(when(page).getByText("Sample")).toBeVisible();
    await page.locator('[data-series="daily stand-up"] .dial-block').first().tap();
    await expect(page.locator(".chosen")).toContainText("Daily stand-up");
    expect(await overflow(page)).toEqual([]);
    await shoot(page, "phone-chosen");
    await page.locator(".chosen").getByRole("button", { name: "Take out" }).tap();
    await expect(page.locator(".dial-wheel")).toHaveAttribute("aria-valuetext", /12\sh\s15/);
    for (const [name, picture] of [["Planned", "phone-planned"], ["Left over", "phone-left"], ["Filters", "phone-filters"]] as const) {
      await deck.getByRole("button", { name }).tap();
      await settle(page, 200);
      expect(await overflow(page), name).toEqual([]);
      expect(await accessible(page), name).toEqual([]);
      await shoot(page, picture);
    }
    await deck.getByRole("button", { name: "Dial" }).tap();
    await page.getByRole("button", { name: "Day", exact: true }).tap();
    await settle(page, 300);
    await shoot(page, "phone-day");
    await page.getByRole("button", { name: "Week", exact: true }).tap();
    await deck.getByRole("button", { name: "Planned" }).tap();
    await page.getByRole("tab", { name: "Groups" }).tap();
    await shoot(page, "phone-groups");
    await page.getByRole("tab", { name: "Days" }).tap();
    await settle(page, 200);
    expect(await overflow(page)).toEqual([]);
    await expect(page.locator(".days tbody tr").first()).toContainText(/In meetings.*Outside.*Left over.*Longest gap/);
    await shoot(page, "phone-days");
    // The end of the page comes up from under the buttons.
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    const [last, thumb] = [await page.locator(".site-foot a").last().boundingBox(), await deck.boundingBox()];
    expect(last && thumb && last.y + last.height).toBeLessThanOrEqual(thumb?.y ?? 0);
    await page.getByRole("button", { name: "Save", exact: true }).tap();
    await settle(page, 300);
    await shoot(page, "phone-save");
    const { bytes } = await downloaded(page, () => page.getByRole("button", { name: /Save as a picture/ }).tap());
    expect(bytes.subarray(1, 4).toString()).toBe("PNG");
    await page.waitForTimeout(900);
    await page.reload();
    await settle(page);
    await expect(page.locator(".dial-wheel")).toHaveAttribute("aria-valuetext", /12\sh\s15/);
    expect(problems).toEqual([]);
  });

  test("says what came of a file, with nothing in front of it", async ({ page }) => {
    await visit(page, "/editor/");
    const names = page.locator(".calendars-button");
    /** Opens a file from the sheet that lists the calendars. */
    const from = async (label: string, one: ReturnType<typeof file>) => {
      await names.tap();
      const sheet = page.getByRole("dialog", { name: "Calendars" });
      const [dialog] = await Promise.all([page.waitForEvent("filechooser"), sheet.getByRole("button", { name: label }).tap()]);
      await dialog.setFiles([one]);
      await expect(sheet).toBeHidden();
    };
    await from("Open calendar", file("notes.ics", "Buy string"));
    const alert = page.getByRole("alert").filter({ hasText: "notes.ics was not opened." });
    await expect(alert).toBeInViewport({ ratio: 1 });
    await settle(page, 300);
    await shoot(page, "phone-problem");
    await from("Open calendar", file("kites.ics", kites));
    await expect(page.getByText("Opened Kites")).toBeInViewport({ ratio: 1 });
    await from("Add a calendar", file("kites.ics", kites));
    await expect(page.getByRole("button", { name: "Keep both" })).toBeInViewport({ ratio: 1 });
    await shoot(page, "phone-opened");
    // The list says which week it shows, and leads to the next one.
    await page.getByRole("navigation", { name: "Panels" }).getByRole("button", { name: "Planned" }).tap();
    const title = page.locator(".planned .when");
    const before = await title.locator("p").textContent();
    await title.getByRole("button", { name: "Forward" }).tap();
    await expect(title.locator("p")).not.toHaveText(before ?? "");
  });

  test("keeps its lines while the typeface is on its way", async ({ page }) => {
    /** Where the title, the dial and what follows it begin, and whether the typeface is there. */
    const look = async () => {
      await visit(page, "/");
      const places = await page.locator("h1, .hero-dial, .hero-below").evaluateAll((all) => all.map((one) => Math.round(one.getBoundingClientRect().top + window.scrollY)));
      const arrived = await page.evaluate(() => [...document.fonts].some(({ family, status }) => family.replaceAll('"', "") === "Afacad Flux" && status === "loaded"));
      return { places, arrived };
    };
    // First without it: later the app would have it from its own store.
    await page.route(/\.woff2/, (route) => route.abort());
    const early = await look();
    expect(early.arrived).toBe(false);
    await shoot(page, "phone-home-early");
    await page.unroute(/\.woff2/);
    const late = await look();
    expect(late.arrived).toBe(true);
    for (const [index, place] of late.places.entries()) expect(Math.abs(early.places[index] - place), `${index}`).toBeLessThanOrEqual(2);
  });

  test("folds a meeting away with one tap on the first page", async ({ page }) => {
    await visit(page, "/", 1200);
    await page.locator('.hero [data-series="design review"] .dial-block').first().tap();
    await expect(page.locator(".hero .back")).toContainText("a year come back");
    await shoot(page, "phone-home-taken-out");
    // Once the thumb has brought up the names, one screen shows them all, the answer above them, and both halves of the dial.
    const names = page.getByRole("group", { name: "Which of these meetings could go?" });
    await names.evaluate((one) => one.scrollIntoView({ block: "end", behavior: "instant" }));
    await names.getByRole("button", { name: "Daily stand-up" }).tap();
    await expect(page.locator(".hero .back strong")).toBeInViewport({ ratio: 1 });
    // The page stops at whole pixels, the names do not.
    await expect(names.getByRole("button", { name: "Stand-up follow-up" })).toBeInViewport({ ratio: 0.98 });
    const dial = await page.locator(".hero .dial").boundingBox();
    expect(dial && dial.y + dial.height / 2).toBeGreaterThan(150);
    await shoot(page, "phone-home-list");
  });
});

test("the workspace in the dark, with everything open", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await visit(page, "/editor/");
  await page.getByRole("tab", { name: "Groups" }).click();
  await page.locator("button.group").first().click();
  await page.getByRole("slider", { name: "End every meeting earlier by" }).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await settle(page, 300);
  await shoot(page, "editor-dark");
  expect(await accessible(page)).toEqual([]);
});

test.describe("other widths and other words", () => {
  for (const [name, width, height] of [["cinema", 2560, 1300], ["laptop", 1024, 768], ["portrait", 768, 1024], ["small", 360, 740]] as const) {
    test(`fits ${width} pixels`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      for (const [route, title] of [["/", "home"], ["/editor/", "editor"], ["/guide/", "guide"], ["/faq/", "faq"]] as const) {
        await page.goto(route);
        await settle(page, 1000);
        expect(await overflow(page), route).toEqual([]);
        await shoot(page, `${name}-${title}`);
      }
    });
  }

  test("stands in one column on a tablet, and the week on the line that stays", async ({ page }) => {
    await page.setViewportSize(sizes.tablet);
    await visit(page, "/editor/");
    const [dial, list] = [await page.locator(".dial-pane").boundingBox(), await page.locator(".planned").boundingBox()];
    if (!dial || !list) throw new Error("no list");
    expect([list.x, list.width]).toEqual([dial.x, dial.width]);
    expect(list.y).toBeGreaterThanOrEqual(dial.y + dial.height - 1);
    expect(await spill(page)).toBe(0);
    await page.locator(".planned").evaluate((one) => one.scrollIntoView({ block: "start", behavior: "instant" }));
    const sill = page.locator(".left-pane > header");
    await expect(sill).toBeInViewport({ ratio: 0.99 });
    await expect(sill).toContainText("Week 12");
    await sill.getByRole("button", { name: "Forward" }).click();
    await expect(sill).toContainText("Week 13");
    await settle(page, 200);
    await shoot(page, "tablet-list");
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    await settle(page, 200);
    await shoot(page, "tablet-end");
  });

  test("leaves the height to the work on a phone that lies on its side", async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await visit(page, "/editor/");
    expect(await overflow(page)).toEqual([]);
    await page.locator(".meetings tbody tr").nth(3).evaluate((one) => one.scrollIntoView({ block: "center", behavior: "instant" }));
    await settle(page, 200);
    // Neither the tools nor the line of what is left stand in the way.
    await expect(page.locator(".bar")).not.toBeInViewport();
    await expect(page.locator(".left-pane > header")).not.toBeInViewport();
    await shoot(page, "phone-side");
  });

  test("holds words that are half as long again", async ({ page }) => {
    test.setTimeout(120_000);
    await standIn(page);
    const words: Record<string, string> = {};
    const longer = (text: string) => text.replace(/\p{L}{4,}/gu, (word) => word + word.slice(1, 1 + Math.ceil(word.length * 0.45)));
    const routes = ["/", "/editor/", "/faq/"];
    for (const route of routes) {
      await page.goto(route);
      await page.waitForFunction(() => document.documentElement.lang === "fr");
      await settle(page, 150);
      for (const text of await untranslated(page)) words[text] = longer(text);
    }
    await page.unroute("**/locales/fr.json*");
    await page.route("**/locales/fr.json*", (route) => route.fulfill({ json: words }));
    for (const [size, viewport] of Object.entries({ desktop: sizes.desktop, phone: sizes.phone })) {
      await page.setViewportSize(viewport);
      for (const route of routes) {
        await page.goto(route);
        await page.waitForFunction(() => document.documentElement.lang === "fr");
        await settle(page, 1000);
        expect(await overflow(page), `${size} ${route}`).toEqual([]);
        await shoot(page, `long-${size}-${route.replaceAll("/", "") || "home"}`);
        // The list still shows what everything costs.
        if (size === "desktop" && route === "/editor/") expect(await spill(page)).toBe(0);
      }
    }
  });

  test("stands the other way round in Arabic", async ({ page }) => {
    await page.setViewportSize(sizes.desktop);
    for (const [route, name] of [["/", "home"], ["/editor/", "editor"]] as const) {
      await page.goto(`${route}?lang=ar`);
      await page.waitForFunction(() => document.documentElement.dir === "rtl");
      await settle(page, 1000);
      await shoot(page, `arabic-${name}`);
    }
    // The dial is a clock and never turns round, and the arrows point along it.
    await expect(page.locator(".dial")).toHaveCSS("direction", "ltr");
    for (const place of [".dial-pane .steps", ".band-year"]) {
      const [back, forward] = [await page.locator(`${place} button`).first().boundingBox(), await page.locator(`${place} button`).last().boundingBox()];
      expect(back?.x, place).toBeLessThan(forward?.x ?? 0);
    }
  });

  test("holds together in Russian, for which the typeface has no letters", async ({ page }) => {
    for (const [size, viewport] of Object.entries({ desktop: sizes.desktop, phone: sizes.phone })) {
      await page.setViewportSize(viewport);
      for (const [route, name] of [["/", "home"], ["/editor/", "editor"]] as const) {
        await page.goto(`${route}?lang=ru`);
        await page.waitForFunction(() => document.documentElement.lang === "ru");
        await settle(page, 1000);
        expect(await overflow(page), `${size} ${route}`).toEqual([]);
        await shoot(page, `russian-${size}-${name}`);
      }
    }
  });

  test("prints a report in every script", async ({ page }) => {
    await page.setViewportSize({ width: 1263, height: 893 });
    for (const lang of ["ar", "de", "ja"]) {
      await page.emulateMedia({ media: "screen" });
      await page.goto(`/editor/?lang=${lang}`);
      await page.waitForFunction((wanted) => document.documentElement.lang === wanted, lang);
      await settle(page, 600);
      if (lang === "de") {
        await page.locator(".kinds button").nth(1).click();
        await page.locator(".meetings .what select").first().selectOption("out");
      }
      await page.emulateMedia({ media: "print" });
      await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
      const sheet = page.locator(".print svg.sheet");
      await expect(sheet).toHaveCount(1);
      // Nothing runs out of the page or into the dial.
      const [left, right] = lang === "ar" ? [60, 634] : [1050, 1624];
      const wrong = await sheet.evaluate(
        (svg, [from, until]) =>
          [...svg.querySelectorAll<SVGTextElement>(":scope > text, :scope > g:not([transform]) text")]
            .filter((one) => one.getAttribute("direction") !== "ltr" && one.textContent)
            .filter((one) => one.getBBox().x < from || one.getBBox().x + one.getBBox().width > until)
            .map((one) => one.textContent),
        [left, right],
      );
      expect(wrong, lang).toEqual([]);
      await settle(page, 200);
      await shoot(page, `report-${lang}`);
      await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
    }
  });
});

test("says so when there is nothing at an address", async ({ page }) => {
  await page.goto("/nothing-here/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
  await settle(page);
  await shoot(page, "lost");
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Where does your time go?");
});

test("every part of the first page, one after the other", async ({ page }) => {
  await page.setViewportSize(sizes.desktop);
  await visit(page, "/");
  // Search engines read this, and nobody would see it missing.
  const facts = await page.locator('script[type="application/ld+json"]').textContent();
  expect(JSON.parse(facts ?? "")).toMatchObject({ "@type": "WebApplication", name: "TimeMirror", offers: { price: "0" } });
  for (const part of ["year", "longer", "dearest", "where"]) {
    await page.locator(`section.${part}`).scrollIntoViewIfNeeded();
    await page.locator(`section.${part}`).evaluate((section) => section.scrollIntoView({ block: "start", behavior: "instant" }));
    await settle(page, 200);
    await shoot(page, `home-${part}`);
  }
});
