import { expect, test as base, type Page } from "@playwright/test";
import { resetUser } from "./global-setup";

export const API = "/api/v1";

export type AudioCall = { url: string; generate: string | null };

/**
 * Every test gets:
 *  - clean user state (reset-user CLI)
 *  - /api/v1/audio intercepted with {url:null} so ElevenLabs credits are NEVER spent
 *  - a collector for uncaught page errors
 */
export const test = base.extend<{ audioCalls: AudioCall[]; pageErrors: string[]; page: Page }>({
  audioCalls: async ({}, use) => {
    await use([]);
  },
  pageErrors: async ({}, use) => {
    await use([]);
  },
  page: async ({ page, audioCalls, pageErrors }, use) => {
    resetUser();
    await page.route("**/api/v1/audio**", async (route) => {
      const u = new URL(route.request().url());
      audioCalls.push({ url: route.request().url(), generate: u.searchParams.get("generate") });
      const ref = u.searchParams.get("ref") ?? "";
      const lang = ref.split(":").pop() ?? "es";
      await route.fulfill({
        json: { url: null, text: "stub", lang, cached: false, reason: "disabled" },
      });
    });
    await page.route(/api\.elevenlabs\.io/, (route) => route.abort());
    page.on("pageerror", (e) => pageErrors.push(e.message));
    await use(page);
  },
});

export { expect };

export async function openPalette(page: Page) {
  await page.getByRole("button", { name: /^Search/ }).first().click();
  const box = page.getByRole("combobox");
  await expect(box).toBeVisible();
  return box;
}
