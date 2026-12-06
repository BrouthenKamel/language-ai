import { expect, test, API } from "./fixtures";
import type { APIRequestContext } from "@playwright/test";

type QItem = { cardId: number; kind: string };

async function queue(request: APIRequestContext, lang = "es"): Promise<QItem[]> {
  return (await (await request.get(`${API}/srs/queue?lang=${lang}`)).json()).items;
}
/** Create cards for food.oil/es and silence all kinds except `keep` (rated Easy via API). */
async function onlyKind(request: APIRequestContext, keep: "recognize" | "produce") {
  const r = await request.post(`${API}/srs/cards`, { data: { conceptIds: ["food.oil"], lang: "es" } });
  expect(r.ok()).toBeTruthy();
  const initial = await queue(request);
  // card staging (DESIGN_CRITIQUE P0-3): produce/listen cards are not available immediately
  test.fixme(!initial.some((i) => i.kind === keep), `no '${keep}' card is available right after learning (card staging)`);
  for (const it of initial) {
    if (it.kind === keep) continue;
    const rv = await request.post(`${API}/srs/review`, { data: { cardId: it.cardId, rating: 4, durationMs: 5 } });
    expect(rv.ok()).toBeTruthy();
  }
  expect((await queue(request)).map((i) => i.kind)).toEqual([keep]);
}

test("Triage: 3 learn + 2 known → Study queue has cards", async ({ page, request }) => {
  await page.goto("/triage");
  const learn = page.getByRole("button", { name: /Surprised me/ });
  const known = page.getByRole("button", { name: /Obvious/ });
  const verdicts = ["learn", "learn", "learn", "known", "known"] as const;
  for (const v of verdicts) {
    // card must be revealed first ("tap or press Space to check")
    await page.keyboard.press("Space");
    const btn = v === "learn" ? learn : known;
    await expect(btn).toBeVisible();
    const posted = page.waitForResponse((r) => r.url().endsWith("/triage") && r.request().method() === "POST");
    await btn.click();
    expect((await posted).ok()).toBeTruthy();
  }
  await expect(page.getByText("25 left")).toBeVisible();

  const q = await queue(request);
  // card staging (DESIGN_CRITIQUE P0-3) may reduce this to the recognize cards only: 3 ≤ n ≤ 9
  expect(q.length).toBeGreaterThanOrEqual(3);
  expect(q.length).toBeLessThanOrEqual(9);
  await page.goto("/study");
  await expect(page.getByText(new RegExp(`^1 / ${q.length}`))).toBeVisible();
});

test("Study: recognize card reveal + rate", async ({ page, request }) => {
  await onlyKind(request, "recognize");
  await page.goto("/study");
  await expect(page.getByRole("heading", { level: 1, name: "el aceite" })).toBeVisible();
  await page.getByRole("button", { name: /^Show/ }).click();
  await expect(page.getByText("oil (cooking / olive oil)")).toBeVisible();
  const rated = page.waitForResponse((r) => r.url().endsWith("/srs/review"));
  await page.getByRole("button", { name: /^Good/ }).click();
  expect((await rated).ok()).toBeTruthy();
  await expect(page.getByRole("heading", { name: "Hecho." })).toBeVisible();
  await expect(page.getByText(/1 cards? in/)).toBeVisible();
});

test("Study: produce typed answer correct → verdict", async ({ page, request }) => {
  await onlyKind(request, "produce");
  await page.goto("/study");
  await page.getByRole("textbox", { name: "Type the Spanish word" }).fill("aceite");
  await page.getByRole("button", { name: "Check" }).click();
  const status = page.getByRole("status");
  await expect(status).toBeVisible();
  await expect(status).toContainText(/exact|correct|✓|el aceite/i);
  await expect(status).not.toContainText("Sibling interference");
  await expect(page.getByRole("group", { name: "Rate your recall" })).toBeVisible();
});

test("Study: typing the Italian sibling shows interference verdict", async ({ page, request }) => {
  await onlyKind(request, "produce");
  await page.goto("/study");
  await page.getByRole("textbox", { name: "Type the Spanish word" }).fill("olio");
  await page.getByRole("button", { name: "Check" }).click();
  const status = page.getByRole("status");
  await expect(status).toContainText("Sibling interference");
  await expect(status).toContainText(/Italian/);
  await expect(status).toContainText("el aceite");
  // rating persists interference lang
  const rated = page.waitForResponse((r) => r.url().endsWith("/srs/review"));
  await page.getByRole("button", { name: /^Again/ }).click();
  const resp = await rated;
  expect(resp.request().postDataJSON()).toMatchObject({ interferenceLang: "it", rating: 1 });
});
