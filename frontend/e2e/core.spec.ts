import { expect, openPalette, test, API } from "./fixtures";

test.describe("browse", () => {
  test("Today loads with free-words percentage", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const ring = page.getByRole("img", { name: /% of .* readable/ });
    await expect(ring).toBeVisible();
    await expect(ring).toHaveAccessibleName(/^\d+(\.\d+)?% of Spanish readable/);
    await expect(page.getByText(/you can read at sight/)).toBeVisible();
    // the visible number settles on the value from the API (count-up animation)
    const pct = (await ring.getAttribute("aria-label"))!.match(/^([\d.]+)%/)![1];
    await expect(ring).toContainText(`${Math.round(Number(pct))}%`);
    await expect(page.getByText(/SPAIN PHASE/i)).toBeVisible();
  });

  test("Explore → theme → concept shows ES/CA/IT forms, bridge panel, all six examples", async ({ page }) => {
    await page.goto("/explore");
    await page.getByRole("link", { name: /Food & groceries/ }).click();
    await expect(page).toHaveURL(/\/theme\/food/);
    await page.getByRole("link", { name: /aceite/ }).first().click();
    await expect(page).toHaveURL(/\/concept\/food\.oil/);
    await expect(page.getByRole("heading", { level: 1, name: "el aceite" })).toBeVisible();

    // forms for the three targets (mobile: sibling rows, desktop: strip) – visible only
    await expect(page.getByText("l'oli", { exact: true }).locator("visible=true").first()).toBeVisible();
    await expect(page.getByText("l'olio", { exact: true }).locator("visible=true").first()).toBeVisible();
    await expect(page.getByText("/aˈθejte/").locator("visible=true").first()).toBeVisible();

    // bridge panel
    await expect(page.getByRole("heading", { name: "You already know" }).locator("visible=true").first()).toBeVisible();

    // example → all six languages
    await page.getByRole("button", { name: "All six" }).first().click();
    for (const re of [/Can you pass me the oil\?/, /Tu me passes l'huile|huile/, /هل|زيت|الزيت/, /olio/, /oli\b/]) {
      await expect(page.getByText(re).locator("visible=true").first()).toBeVisible();
    }
  });

  test("palette: 'aceite' and Arabic 'زيت' navigate to food.oil", async ({ page }) => {
    for (const q of ["aceite", "زيت"]) {
      await page.goto("/");
      const box = await openPalette(page);
      await box.fill(q);
      const option = page.getByRole("option").filter({ hasText: /aceite|oil/i }).first();
      await expect(option).toBeVisible();
      await option.click();
      await expect(page).toHaveURL(/\/concept\/food\.oil$/);
    }
  });

  test("palette opens with the keyboard shortcut", async ({ page, isMobile }) => {
    test.skip(!!isMobile, "no hardware keyboard");
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.keyboard.press("ControlOrMeta+k");
    await expect(page.getByRole("combobox")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("combobox")).toBeHidden();
  });

  test("API sanity: search endpoint answers accent/harakat-insensitively", async ({ request }) => {
    const r = await request.get(`${API}/search?q=${encodeURIComponent("زَيْت")}`);
    expect(r.ok()).toBeTruthy();
    const ids = (await r.json()).items.map((i: { conceptId: string }) => i.conceptId);
    expect(ids).toContain("food.oil");
  });
});

test.describe("lab", () => {
  test("loans page lists aceite", async ({ page }) => {
    await page.goto("/lab/loans");
    await expect(page.getByRole("heading", { name: /Your Arabic, hiding in plain Spanish/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /^aceite/ })).toBeVisible();
  });
});
