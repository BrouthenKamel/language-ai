import { expect, test, API } from "./fixtures";

test("Settings: dark theme + Italy phase persist after reload", async ({ page, request }) => {
  await page.goto("/settings");
  await page.getByRole("radiogroup", { name: "Theme" }).getByRole("radio", { name: "Dark" }).click();
  await page.getByRole("radiogroup", { name: "Phase" }).getByRole("radio", { name: "Italy" }).click();
  await expect.poll(async () => (await (await request.get(`${API}/settings`)).json()).phase).toBe("italy");

  await page.reload();
  await expect(page.getByRole("radiogroup", { name: "Theme" }).getByRole("radio", { name: "Dark" })).toBeChecked();
  await expect(page.getByRole("radiogroup", { name: "Phase" }).getByRole("radio", { name: "Italy" })).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const s = await (await request.get(`${API}/settings`)).json();
  expect(s).toMatchObject({ theme: "dark", phase: "italy" });
});
