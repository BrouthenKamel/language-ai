import { describe, expect, it } from "vitest";
import { diffForms, similarity } from "./diff";

const join = (a: string, b: string) =>
  diffForms(a, b)
    .map((s) => (s.op === "diff" ? `[${s.text}]` : s.text))
    .join("");

describe("diffForms", () => {
  it("marks identical strings as one same segment", () => {
    expect(diffForms("casa", "casa")).toEqual([{ text: "casa", op: "same" }]);
  });
  it("highlights differing letters between siblings", () => {
    expect(join("aceite", "olio")).toContain("[");
    expect(join("universidad", "universitat")).toBe("universi[d]a[d]");
    expect(join("universitat", "universidad")).toBe("universi[t]a[t]");
  });
  it("ignores accents and case when matching but preserves display", () => {
    expect(diffForms("Café", "cafe")).toEqual([{ text: "Café", op: "same" }]);
  });
  it("handles empty input", () => {
    expect(diffForms("", "abc")).toEqual([]);
    expect(diffForms("abc", "")).toEqual([{ text: "abc", op: "diff" }]);
  });
  it("segments reassemble to the original", () => {
    const s = diffForms("estación", "stazione").map((x) => x.text).join("");
    expect(s).toBe("estación");
  });
  it("similarity is 1 for equal and lower for different", () => {
    expect(similarity("oli", "oli")).toBe(1);
    expect(similarity("oli", "olio")).toBeGreaterThan(0.6);
    expect(similarity("aceite", "olio")).toBeLessThan(0.5);
  });
});
