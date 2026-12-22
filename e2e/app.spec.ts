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

/** Waits until the page listens: the hand of the clock is only drawn once the scripts run. */
const ready = async (page: Page, extra?: number) => {
  await settle(page, extra);
  await expect(page.locator(".dial-now").first()).toBeAttached();
};
const visit = async (page: Page, path: "/" | "/editor/", extra?: number) => {
  await page.goto(path);
  await ready(page, extra);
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
const downloaded = async (page: Page, start: () => Promise<unknown>) => {
  const [download] = await Promise.all([page.waitForEvent("download"), start()]);
  return { name: download.suggestedFilename(), bytes: readFileSync((await download.path()) as string) };
};
const accessible = async (page: Page) => {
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
    await expect(dial).toHaveAttribute("aria-valuetext", /^Week 12, 16 to 22 March: 14\.8\sh in meetings, 21\sh left/);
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
    const status = page.locator(".hero .back");
    const names = page.getByRole("group", { name: "Which of these meetings could go?" });
    await names.getByRole("button", { name: "Daily stand-up" }).click();
    await expect(status).toContainText("120\u00a0h a year come back");
    await expect(status).toContainText("185\u00a0h more");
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
    await expect(page.locator(".corner.start")).toContainText("Week 12");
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
    await ready(page);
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
    await expect(dial).toHaveAttribute("aria-valuetext", /14\.8\sh in meetings, 21\sh left/);
    await shoot(page, "editor-start");
    await page.getByLabel("What if: Daily stand-up").selectOption("out");
    await expect(page.locator(".changes")).toContainText("120\u00a0h a year come back");
    await expect(dial).toHaveAttribute("aria-valuetext", /12\.3\sh in meetings/);
    await page.getByLabel("What if: Client call").selectOption("half");
    await settle(page, 300);
    await shoot(page, "editor-what-if");
    await page.keyboard.press("ControlOrMeta+z");
    await expect(page.getByLabel("What if: Client call")).toHaveValue("");
    await page.keyboard.press("ControlOrMeta+z");
    await expect(dial).toHaveAttribute("aria-valuetext", /14\.8\sh in meetings/);
    await page.getByRole("button", { name: "Redo" }).click();
    await expect(page.getByLabel("What if: Daily stand-up")).toHaveValue("out");
    await page.getByRole("button", { name: "Put everything back" }).click();
    await expect(page.getByLabel("What if: Daily stand-up")).toHaveValue("");
    expect(problems).toEqual([]);
  });

  test("counts the blocks that still fit and gives the list the whole height", async ({ page }) => {
    await page.setViewportSize(sizes.desktop);
    await visit(page, "/editor/");
    const blocks = page.getByRole("group", { name: "Blocks that still fit" });
    await expect(blocks.getByRole("button")).toHaveText([/^\d+ × 1\sh$/, /^\d+ × 1\.5\sh$/, /^\d+ × 2\sh$/]);
    await expect(page.locator(".left-pane > header > p")).toContainText("in 12 pieces");
    await blocks.getByRole("button").nth(2).click();
    await expect(page.getByRole("spinbutton", { name: "One piece has at least" })).toHaveValue("120");
    await expect(page.locator(".left-pane > header > p")).not.toContainText("in 12 pieces");
    await page.locator(".breakers button").first().click();
    await expect(page.locator(".changes li")).toHaveCount(1);
    await settle(page, 300);
    await shoot(page, "editor-wide-changes");
    await page.getByRole("button", { name: "How this is calculated" }).click();
    await expect(page.getByRole("dialog", { name: "How this is calculated" })).toBeVisible();
    await settle(page, 300);
    await shoot(page, "editor-how");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Longer list" }).click();
    await expect(page.getByRole("heading", { name: "Left over" })).toBeHidden();
    await shoot(page, "editor-tall");
    expect(await accessible(page)).toEqual([]);
    await page.getByRole("tab", { name: "Groups" }).click();
    await page.locator("button.group").nth(1).click();
    await page.getByRole("button", { name: "Day", exact: true }).click();
    await settle(page, 300);
    await shoot(page, "editor-tall-groups");
  });

  test("fits the dial and every column into the window of a laptop", async ({ page }) => {
    await visit(page, "/editor/");
    const dial = await page.locator(".dial-pane .dial").boundingBox();
    expect(dial && dial.y + dial.height).toBeLessThanOrEqual(720);
    const list = page.locator(".planned .scroll");
    expect(await list.evaluate((one) => one.scrollWidth - one.clientWidth)).toBe(0);
    await page.getByRole("button", { name: "Day", exact: true }).click();
    await settle(page, 200);
    expect(await list.evaluate((one) => one.scrollWidth - one.clientWidth)).toBe(0);
    await page.setViewportSize({ width: 1366, height: 650 });
    await page.getByRole("button", { name: "Week", exact: true }).click();
    await settle(page, 300);
    await shoot(page, "editor-low");
    // A tablet on its side has less room, and still shows what everything costs.
    await page.setViewportSize({ width: 1024, height: 768 });
    await settle(page, 200);
    expect(await list.evaluate((one) => one.scrollWidth - one.clientWidth)).toBe(0);
    await page.getByRole("button", { name: "Day", exact: true }).click();
    await settle(page, 200);
    expect(await list.evaluate((one) => one.scrollWidth - one.clientWidth)).toBe(0);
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
    const label = page.locator(".corner.start");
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
    const mine = page.locator(".groups li[data-open]");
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
    const lines = bytes.toString("utf8").slice(1).trim().split("\r\n");
    expect(lines[0]).toBe("Group,Date,Hours,Minutes,Event count,Amount,Currency");
    expect(lines).toContainEqual(expect.stringMatching(/^Clients,"Week 12, 16 to 22 March 2026",3,180,3,135,EUR$/));
    expect(lines.some((line) => line.startsWith("Singing,"))).toBe(true);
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
    await expect(page.locator(".corner.start")).toContainText("Week 2");
    await expect(page.getByRole("button", { name: "Secret prototype", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Hide titles" }).click();
    await expect(page.getByRole("button", { name: "Secret prototype", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Meeting 1", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Hide titles" }).click();

    await page.getByRole("button", { name: "Save report" }).click();
    await expect(page.getByRole("dialog", { name: "Save report" })).toBeVisible();
    const { bytes } = await downloaded(page, () => page.getByRole("button", { name: /Days as CSV/ }).click());
    const lines = bytes.toString("utf8").slice(1).trim().split("\r\n");
    expect(lines).toHaveLength(5);
    expect(lines[1]).toMatch(/^2026-01-05,1,30,30,0,/);
    expect(lines.join()).not.toContain("prototype");

    await page.getByLabel("What if: Secret prototype").selectOption("out");
    await page.waitForTimeout(1200);
    await page.reload();
    await ready(page);
    await expect(page.locator(".calendars-button")).toContainText("Kites, Choir");
    await expect(page.locator(".corner.start")).toContainText("Week 2");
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
    await expect(alert).toContainText("Choose an iCalendar (.ics) file.");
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
    await expect(page.locator(".planned header p")).toContainText("7 events");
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
    await expect(page.locator(".dial-wheel")).toHaveAttribute("aria-valuetext", /16\.8\sh in meetings/);
  });
});

test.describe("on a phone", () => {
  test.use({ viewport: sizes.phone, hasTouch: true, isMobile: true });

  test("opens, changes, saves and finds the work again", async ({ page }) => {
    const problems = watch(page);
    await visit(page, "/editor/");
    const deck = page.getByRole("navigation", { name: "Panels" });
    await expect(page.locator(".dial-wheel")).toHaveAttribute("aria-valuetext", /14\.8\sh/);
    await page.locator('[data-series="daily stand-up"] .dial-block').first().tap();
    await expect(page.locator(".chosen")).toContainText("Daily stand-up");
    expect(await overflow(page)).toEqual([]);
    await shoot(page, "phone-chosen");
    await page.locator(".chosen").getByRole("button", { name: "Take out" }).tap();
    await expect(page.locator(".dial-wheel")).toHaveAttribute("aria-valuetext", /12\.3\sh/);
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
    expect(await overflow(page)).toEqual([]);
    await shoot(page, "phone-days");
    await page.getByRole("button", { name: "Save report" }).tap();
    await settle(page, 300);
    await shoot(page, "phone-save");
    const { bytes } = await downloaded(page, () => page.getByRole("button", { name: /Save as a picture/ }).tap());
    expect(bytes.subarray(1, 4).toString()).toBe("PNG");
    await page.waitForTimeout(900);
    await page.reload();
    await ready(page);
    await expect(page.locator(".dial-wheel")).toHaveAttribute("aria-valuetext", /12\.3\sh/);
    expect(problems).toEqual([]);
  });

  test("folds a meeting away with one tap on the first page", async ({ page }) => {
    await visit(page, "/", 1200);
    await page.locator('.hero [data-series="design review"] .dial-block').first().tap();
    await expect(page.locator(".hero .back")).toContainText("a year come back");
    await shoot(page, "phone-home-taken-out");
  });
});

test("the workspace in the dark, with everything open", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await visit(page, "/editor/");
  await page.getByRole("tab", { name: "Groups" }).click();
  await page.locator(".group").first().click();
  await page.getByRole("slider", { name: "End every meeting earlier by" }).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await settle(page, 300);
  expect(await accessible(page)).toEqual([]);
  await shoot(page, "editor-dark");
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
        if (size === "desktop" && route === "/editor/") expect(await page.locator(".planned .scroll").evaluate((one) => one.scrollWidth - one.clientWidth)).toBe(0);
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
    // The dial is a clock and never turns round.
    await expect(page.locator(".dial")).toHaveCSS("direction", "ltr");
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
