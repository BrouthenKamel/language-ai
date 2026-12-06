"""Answer grading for ``/srs/check``.

Always graded against the target-language form (lemma + alt, with or without article),
whatever the card kind: the typed answer is the target word.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass

from app.services.textutil import collapse, fold, levenshtein, strip_article


@dataclass(frozen=True)
class FormSpec:
    lemma: str
    article: str | None
    alt: tuple[str, ...] = ()


@dataclass(frozen=True)
class Verdict:
    verdict: str  # exact | accent | close | sibling | wrong
    rating: int
    sibling_lang: str | None = None
    sibling_form: str | None = None


def with_article(lemma: str, article: str | None) -> str:
    if not article:
        return lemma
    low = lemma.lower()
    if low.startswith(article.lower() + " ") or (
        article.endswith(("'", "’")) and low.startswith(article.lower())
    ):
        return lemma
    return f"{article}{lemma}" if article.endswith(("'", "’")) else f"{article} {lemma}"


def accepted_forms(spec: FormSpec) -> list[str]:
    """Display list: lemma, article+lemma, then alternatives."""
    out = [spec.lemma]
    if spec.article:
        out.append(with_article(spec.lemma, spec.article))
    out += list(spec.alt)
    return list(dict.fromkeys(out))


def _variants(spec: FormSpec, key: str) -> set[str]:
    fn = collapse if key == "exact" else fold
    out = set()
    for w in [spec.lemma, *spec.alt]:
        out.add(fn(w))
        out.add(fn(strip_article(w)))
        if spec.article:
            out.add(fn(with_article(w, spec.article)))
    return out - {""}


def _clean(answer: str, key: str) -> set[str]:
    fn = collapse if key == "exact" else fold
    a = fn(answer)
    return {a, fn(strip_article(a))} - {""}


def grade(answer: str, expected: FormSpec, siblings: Mapping[str, FormSpec]) -> Verdict:
    if not fold(answer):
        return Verdict("wrong", 1)
    if _clean(answer, "exact") & _variants(expected, "exact"):
        return Verdict("exact", 3)
    if _clean(answer, "fold") & _variants(expected, "fold"):
        return Verdict("accent", 3)
    mine = _variants(expected, "fold")
    for lang, spec in siblings.items():
        hit = _clean(answer, "fold") & _variants(spec, "fold")
        if hit and not hit & mine:
            return Verdict("sibling", 1, lang, spec.lemma)
    for cand in _clean(answer, "fold"):
        for target in mine:
            limit = 1 if len(target) <= 5 else 2
            if levenshtein(cand, target) <= limit:
                return Verdict("close", 2)
    return Verdict("wrong", 1)
