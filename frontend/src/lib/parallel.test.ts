import { describe, expect, it } from "vitest";
import { linkBetween, otherPairs, presetFor, resolveAnchor, sortLangs, toggleLang } from "./parallel";

describe("parallel helpers", () => {
  it("sorts languages in display order and recognises presets", () => {
    expect(sortLangs(["it", "en", "es"])).toEqual(["en", "es", "it"]);
    expect(presetFor(["it", "ca", "es"])).toBe("targets");
    expect(presetFor(["ar", "es", "ca", "it"])).toBe("arabic");
    expect(presetFor(["en", "es"])).toBeNull();
  });
  it("toggle keeps at least two languages", () => {
    expect(toggleLang(["es", "it"], "es")).toEqual(["es", "it"]);
    expect(toggleLang(["fr", "es", "it"], "es")).toEqual(["fr", "it"]);
    expect(toggleLang(["fr", "it"], "en")).toEqual(["en", "fr", "it"]);
  });
  it("anchor falls back to FR, then any Romance language, else null", () => {
    expect(resolveAnchor(["en", "fr", "es"], null)).toBe("fr");
    expect(resolveAnchor(["en", "fr", "es"], "es")).toBe("es");
    expect(resolveAnchor(["ar", "ca", "it"], "fr")).toBe("ca");
    expect(resolveAnchor(["en", "ar"], "es")).toBeNull();
  });
  it("finds links in either direction and the pairs not touching the anchor", () => {
    const links = [
      { a: "es", b: "ar", type: "loan" },
      { a: "ca", b: "it", type: "cognate" },
    ] as const;
    expect(linkBetween([...links], "ar", "es")?.type).toBe("loan");
    expect(linkBetween([...links], "fr", "es")).toBeUndefined();
    expect(otherPairs([...links], ["ar", "es", "ca", "it"], "es").map((l) => l.type)).toEqual(["cognate"]);
  });
});
