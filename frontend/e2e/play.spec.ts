import { expect, test, API } from "./fixtures";

test("Scenario: play es_cafe_morning to an ending and see the score", async ({ page, request }) => {
  const sc = await (await request.get(`${API}/scenarios/es_cafe_morning`)).json();
  type Choice = { next: string | null; quality: string; text: Record<string, string> };
  const byId = new Map<string, { id: string; outcome: string | null; choices: Choice[] }>(
    sc.nodes.map((n: { id: string }) => [n.id, n]),
  );

  await page.goto("/scenarios/es_cafe_morning");
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page).toHaveURL(/\/play$/);

  // follow the "best" choice at every node (choices may be shuffled in the UI, so match by text)
  let node = byId.get(sc.start)!;
  for (let guard = 0; guard < 30 && node.choices.length > 0; guard++) {
    const best = node.choices.find((c) => c.quality === "best") ?? node.choices[0];
    await page.getByRole("button", { name: new RegExp(`^(\\d+\\s*)?${best.text.es.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) }).click();
    const cont = page.getByRole("button", { name: "Continue" });
    await expect(cont).toBeVisible();
    await cont.click();
    node = byId.get(best.next!)!;
    if (!node) break;
  }

  // the headline is the scenario's own ending line (outcomeEn), with a generic fallback
  const headline: string = sc.outcomeEn?.success ?? "Done. You got what you came for.";
  await expect(page.getByRole("heading", { level: 1, name: headline })).toBeVisible();
  await expect(page.getByRole("img", { name: /^Score \d+/ })).toHaveAccessibleName("Score 100");
});

// DESIGN_CRITIQUE P0-5: the run should be POSTed automatically when the ending is reached.
// Today it is only saved on "Save & next" (frontend/src/routes/ScenarioPlayer.tsx), see docs/QA_REPORT.md BUG-3.
test("Scenario: run is persisted automatically at the ending (QA_REPORT BUG-3 / DESIGN_CRITIQUE P0-5)", async ({ page, request }) => {
  const sc = await (await request.get(`${API}/scenarios/es_cafe_morning`)).json();
  await page.goto("/scenarios/es_cafe_morning");
  await page.getByRole("button", { name: "Start" }).click();
  type Choice = { next: string | null; quality: string; text: Record<string, string> };
  const byId = new Map<string, { choices: Choice[] }>(sc.nodes.map((n: { id: string }) => [n.id, n]));
  let node = byId.get(sc.start)!;
  while (node && node.choices.length > 0) {
    const best = node.choices.find((c) => c.quality === "best") ?? node.choices[0];
    await page.getByRole("button", { name: new RegExp(`^(\\d+\\s*)?${best.text.es.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    node = byId.get(best.next!)!;
  }
  // the headline is the scenario's own ending line (outcomeEn), with a generic fallback
  const headline: string = sc.outcomeEn?.success ?? "Done. You got what you came for.";
  await expect(page.getByRole("heading", { level: 1, name: headline })).toBeVisible();
  await expect
    .poll(async () => {
      const list = await (await request.get(`${API}/scenarios`)).json();
      return list.items.find((x: { id: string }) => x.id === "es_cafe_morning").lastRun?.score ?? null;
    })
    .toBe(100);
});

test("Drills: decoder answers one item", async ({ page }) => {
  await page.goto("/drills");
  await page.getByRole("link", { name: /Decoder/ }).click();
  await expect(page.getByText(/^1 \/ 10/)).toBeVisible();
  const opts = page.locator("main .grid button");
  await expect(opts).toHaveCount(4);
  await opts.first().click();
  await expect(page.getByRole("button", { name: "Continue" })).toBeVisible(); // explanation + continue after answering
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText(/^2 \/ 10/)).toBeVisible();
});
