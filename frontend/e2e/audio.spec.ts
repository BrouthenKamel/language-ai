import { expect, test } from "./fixtures";

test("Audio: button hits /api/v1/audio (stubbed) and falls back silently", async ({ page, audioCalls, pageErrors }) => {
  const consoleErrors: string[] = [];
  page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
  await page.goto("/concept/food.oil");
  const btn = page.getByRole("button", { name: "Play aceite, es" }).locator("visible=true").first();
  const req = page.waitForRequest((r) => r.url().includes("/api/v1/audio") && r.url().includes("ref=c%3Afood.oil%3Aes") || r.url().includes("ref=c:food.oil:es"));
  await btn.click();
  await req;
  expect(audioCalls.length).toBeGreaterThan(0);
  await expect(page.getByRole("heading", { level: 1, name: "el aceite" })).toBeVisible();
  expect(pageErrors).toEqual([]);
  expect(consoleErrors.filter((e) => !/Failed to load resource/.test(e))).toEqual([]);
  // nothing ever reached the real synthesiser: every audio call was fulfilled by the stub
});
