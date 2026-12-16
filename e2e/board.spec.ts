import { test, expect, type Page } from "@playwright/test";

/**
 * Every test starts from a clean browser profile, so the seed is laid down
 * fresh and the counts below are the seed's counts.
 */
/**
 * A first run lays down the term dates and nothing else, so these tests load
 * the demo term the same way a person would — the Settings button. That also
 * means the button itself is covered.
 */
async function loadSampleData(page: Page) {
  await page.goto("/settings/");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Reset to sample data" }).click();
  await expect(
    page.locator("section", { has: page.getByText("Courses & schedule") }).locator("li"),
  ).toHaveCount(3);
}

async function gotoBoard(page: Page) {
  await loadSampleData(page);
  await page.goto("/board/");
  await expect(page.getByRole("heading", { name: "Board", level: 1 })).toBeVisible();
  await expect(page.locator(".card").first()).toBeVisible();
}

/** dnd-kit listens for pointer events and needs a real drag, not a drop. */
async function dragCard(page: Page, card: ReturnType<Page["locator"]>, toColumn: string) {
  const from = await card.boundingBox();
  const target = page.locator("section", {
    has: page.getByText(toColumn, { exact: true }),
  });
  const to = await target.boundingBox();
  if (!from || !to) throw new Error("missing bounding box");

  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  // Several steps: one jump does not clear dnd-kit's 5px activation constraint
  // in a way that produces a drag rather than a click.
  const tx = to.x + to.width / 2;
  const ty = to.y + 120;
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(
      from.x + from.width / 2 + ((tx - from.x - from.width / 2) * i) / 12,
      from.y + from.height / 2 + ((ty - from.y - from.height / 2) * i) / 12,
    );
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
}

/**
 * Click "N more" until the column is showing everything.
 *
 * The wait matters: on a page that has not hydrated there is no "N more"
 * button yet, so without it this returns straight away and every count taken
 * afterwards is of a column that was never expanded. That is how the final
 * assertions of the repeat test came to pass against six cards.
 */
async function expandFully(col: ReturnType<Page["locator"]>) {
  await expect(col.locator(".card").first()).toBeVisible();
  for (let i = 0; i < 10; i++) {
    const more = col.getByRole("button", { name: /\d+ more/ });
    if ((await more.count()) === 0) return;
    await more.click();
  }
}

function column(page: Page, label: string) {
  return page.locator("section", { has: page.getByText(label, { exact: true }) });
}

test("the board shows the four statuses and no Backlog", async ({ page }) => {
  await gotoBoard(page);
  for (const label of ["To do", "In progress", "Blocked", "Done"]) {
    await expect(column(page, label)).toBeVisible();
  }
  await expect(page.getByText("Backlog", { exact: true })).toHaveCount(0);
});

test("a column pages instead of rendering every task", async ({ page }) => {
  await gotoBoard(page);
  const todo = column(page, "To do");
  // Six cards, then a button offering the rest.
  await expect(todo.locator(".card")).toHaveCount(6);
  const more = todo.getByRole("button", { name: /\d+ more/ });
  await expect(more).toBeVisible();
  await more.click();
  await expect(todo.locator(".card")).toHaveCount(12);
});

test("dragging a card moves it and the move survives a reload", async ({ page }) => {
  await gotoBoard(page);
  const todo = column(page, "To do");
  const blocked = column(page, "Blocked");

  const card = todo.locator(".card").first();
  const title = (await card.locator("p").first().innerText()).trim();
  const blockedBefore = await blocked.locator(".card").count();

  await dragCard(page, card, "Blocked");

  await expect(blocked.locator(".card")).toHaveCount(blockedBefore + 1);
  await expect(blocked.getByText(title, { exact: true })).toBeVisible();

  // The write goes through the optimistic mutation to IndexedDB; a reload is
  // the only thing that proves it landed rather than just re-rendering.
  await page.reload();
  await expect(column(page, "Blocked").getByText(title, { exact: true })).toBeVisible();
});

test("a task created in the editor lands on the board and persists", async ({ page }) => {
  await gotoBoard(page);
  const todo = column(page, "To do");
  await todo.getByRole("button", { name: /task/ }).click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const title = `E2E smoke ${Date.now()}`;
  await dialog.getByLabel("Title").fill(title);
  // The primary button reads "Add task" when creating and "Save" when editing.
  await dialog.getByRole("button", { name: "Add task" }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByText(title, { exact: true })).toBeVisible();

  // After a reload the column pages again and a freshly appended task sits
  // past the fold, so open it before looking — the point here is that the
  // write reached IndexedDB, not that it lands on the first page.
  await page.reload();
  const todoAfter = column(page, "To do");
  await expect(todoAfter.locator(".card").first()).toBeVisible();
  await expandFully(todoAfter);
  await expect(todoAfter.getByText(title, { exact: true })).toBeVisible();
});

test("a first run starts empty — term dates, but nobody else's courses", async ({
  page,
}) => {
  await page.goto("/board/");
  await expect(page.getByRole("heading", { name: "Board", level: 1 })).toBeVisible();
  await expect(page.locator(".card")).toHaveCount(0);

  // The scaffolding is still there: these are UofT's real published dates, not
  // sample content, and retyping them would be a chore for every new account.
  await page.goto("/settings/");
  await expect(
    page
      .locator("section", { has: page.getByText("Term dates") })
      .locator("li")
      .first(),
  ).toBeVisible();
  await expect(
    page.locator("section", { has: page.getByText("Courses & schedule") }).locator("li"),
  ).toHaveCount(0);
});

test("board columns lead with the soonest deadline", async ({ page }) => {
  // The seeded deadlines are fixed Fall 2026 dates. Pin the clock before the
  // first of them so the badges read "Nd left" no matter when CI runs.
  await page.clock.install({ time: new Date("2026-09-20T12:00:00-04:00") });
  await gotoBoard(page);

  // Read the due badge element, not the card's text. The card concatenates to
  // "CSC48843d left", so a regex over textContent happily parses part of the
  // course code as the day count.
  const days = await column(page, "To do")
    .locator(".card span.ml-auto")
    .evaluateAll((badges) =>
      badges.map((b) => {
        const m = /^(\d+)d left$/.exec((b.textContent ?? "").trim());
        return m ? Number(m[1]) : null;
      }),
    );

  const present = days.filter((d): d is number => d !== null);
  expect(present.length).toBeGreaterThan(1);
  expect(present).toEqual([...present].sort((a, b) => a - b));
});

test("a weekly task writes one card per week and skips reading week", async ({
  page,
}) => {
  await gotoBoard(page);
  const todo = column(page, "To do");
  // Expanded, because the count at the end of the test is an expanded one —
  // the column pages at six, so an unexpanded reading is six whatever the
  // board holds.
  await expandFully(todo);
  const before = await todo.locator(".card").count();
  await todo.getByRole("button", { name: /task/ }).click();

  const dialog = page.getByRole("dialog");
  const title = `Weekly ${Date.now()}`;
  await dialog.getByLabel("Title").fill(title);
  // exact: the "Repeats" hint says "Needs a due date", and label matching is
  // substring and case-insensitive.
  await dialog.getByLabel("Due", { exact: true }).fill("2026-10-12");
  await dialog.getByLabel("Repeats").selectOption("weekly");
  await dialog.getByLabel("Repeat until").fill("2026-11-09");

  // The count is what the user is agreeing to, so it is stated before saving:
  // Oct 12, 19, [26 is reading week], Nov 2, 9.
  await expect(dialog).toContainText("Creates 4 tasks");
  await expect(dialog).toContainText("1 skipped for reading week");
  await dialog.getByRole("button", { name: "Add task" }).click();
  await expect(dialog).toBeHidden();

  // The column you added to opens fully, so all four are on screen at once.
  // Waiting for them here is also what lets the write land before the reload.
  await expect(todo.getByText(title, { exact: true })).toHaveCount(4);

  await page.reload();
  const after = column(page, "To do");
  await expect(after.locator(".card").first()).toBeVisible();
  await expandFully(after);
  await expect(after.getByText(title, { exact: true })).toHaveCount(4);

  // And the whole series comes back out in one action.
  //
  // Slow the main thread to a loaded CI runner's speed for the delete and the
  // reload that follows it. That is what caught the series delete running as
  // four separate IndexedDB transactions: the reload landed between them, the
  // first task went and the other three came back. At full speed the window is
  // too narrow to see, and it failed only on CI.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 20 });

  await after.getByText(title, { exact: true }).first().click();
  const edit = page.getByRole("dialog");
  await expect(edit).toContainText("One of 4 repeats");
  await edit.getByRole("button", { name: "Delete all 4" }).click();
  await expect(edit).toBeHidden();

  await page.reload();
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  const cleared = column(page, "To do");
  await expandFully(cleared);
  await expect(cleared.getByText(title, { exact: true })).toHaveCount(0);
  await expect(cleared.locator(".card")).toHaveCount(before);
});
