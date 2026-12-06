import AxeBuilder from "@axe-core/playwright";
import { expect, test, API } from "./fixtures";
import fs from "node:fs";

/**
 * a11y pass: serious/critical axe violations. Known issues are listed in docs/QA_REPORT.md;
 * set A11Y_STRICT=1 to make them fail the run. Results are written to test-results/a11y.json.
 */
const pages = [
  { name: "today", path: "/" },
  { name: "concept", path: "/concept/food.oil" },
  { name: "study", path: "/study" },
  { name: "settings", path: "/settings" },
];

for (const theme of ["light", "dark"] as const) {
  for (const p of pages) {
    test(`a11y: ${p.name} (${theme})`, async ({ page, request }, info) => {
      await request.put(`${API}/settings`, { data: { theme } });
      if (p.name === "study") await request.post(`${API}/srs/cards`, { data: { conceptIds: ["food.oil"], lang: "es" } });
      await page.goto(p.path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(page.getByRole("main")).toBeVisible();
      await page.waitForLoadState("networkidle");
      const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      const bad = res.violations
        .filter((v) => v.impact === "serious" || v.impact === "critical")
        .map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length, sample: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) }));
      fs.mkdirSync("test-results", { recursive: true });
      fs.writeFileSync(`test-results/a11y-${info.project.name}-${p.name}-${theme}.json`, JSON.stringify(bad, null, 2));
      if (process.env.A11Y_STRICT) expect(bad).toEqual([]);
      else test.info().annotations.push({ type: "a11y", description: bad.map((b) => `${b.id}(${b.nodes})`).join(", ") || "none" });
    });
  }
}
