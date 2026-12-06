import { render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import type { ConceptDetail, Form, Lang } from "@/api/types";
import { ToastProvider } from "@/features/shell/Toasts";
import { ParallelMatrix } from "./ParallelMatrix";

const form = (lemma: string, article: string | null = null, extra: Partial<Form> = {}): Form => ({
  lemma, article, gender: article ? "m" : null, plural: null, ipa: null, register: "neutral", alt: [], vocalized: null, note: null, ...extra,
});
const c = {
  id: "food.oil",
  forms: {
    en: form("oil"), fr: form("huile", "l'"), ar: form("زيت", null, { vocalized: "زَيْت" }),
    es: form("aceite", "el"), ca: form("oli", "l'"), it: form("olio", "l'"),
  } as Record<Lang, Form>,
  links: [{ a: "es", b: "ar", type: "loan", note: null }, { a: "ca", b: "it", type: "cognate", note: null }],
  falseFriends: [],
} as unknown as ConceptDetail;

function renderMatrix(langs: Lang[], anchor: Lang | null) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <ToastProvider>
        <ParallelMatrix c={c} langs={langs} anchor={anchor} vocalized showIpa />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe("ParallelMatrix", () => {
  it("shows audio only for target languages", () => {
    renderMatrix(["en", "fr", "ar", "es", "ca", "it"], "fr");
    const buttons = screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"));
    expect(buttons).toEqual(["Play aceite, es", "Play oli, ca", "Play olio, it"]);
  });
  it("renders Arabic RTL, vocalized, and badges links against the anchor", () => {
    renderMatrix(["ar", "es", "ca", "it"], "es");
    const ar = document.querySelector('[lang="ar"]')!;
    expect(ar).toHaveAttribute("dir", "rtl");
    expect(ar).toHaveTextContent("زَيْت");
    const list = screen.getByRole("list", { name: "Parallel forms" });
    expect(within(list).getByText("loan")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: /Other links/ })).toHaveTextContent("cognate");
  });
});
