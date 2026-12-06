from __future__ import annotations

from app.services.grading import FormSpec, accepted_forms, grade

ES = FormSpec("aceite", "el")
SIBS = {"ca": FormSpec("oli", "l'"), "it": FormSpec("olio", "l'")}


def v(answer: str, expected: FormSpec = ES, sibs: dict[str, FormSpec] | None = None) -> str:
    return grade(answer, expected, SIBS if sibs is None else sibs).verdict


def test_exact_with_and_without_article() -> None:
    assert v("aceite") == "exact"
    assert v("El Aceite") == "exact"
    assert v("  el   aceite ") == "exact"


def test_accent_only() -> None:
    assert v("habitacion", FormSpec("habitación", "la"), {}) == "accent"
    assert grade("habitacion", FormSpec("habitación", "la"), {}).rating == 3


def test_close() -> None:
    g = grade("aciete", ES, SIBS)
    assert (g.verdict, g.rating) == ("close", 2)
    assert v("aceites") == "close"
    assert v("xyz") == "wrong"


def test_sibling_interference() -> None:
    g = grade("olio", ES, SIBS)
    assert (g.verdict, g.rating, g.sibling_lang, g.sibling_form) == ("sibling", 1, "it", "olio")
    assert v("l'oli") == "sibling"


def test_alt_accepted_and_empty() -> None:
    spec = FormSpec("ciao", None, ("salve",))
    assert v("salve", spec, {}) == "exact"
    assert v("", spec, {}) == "wrong"
    assert accepted_forms(FormSpec("aceite", "el", ("x",))) == ["aceite", "el aceite", "x"]
    assert accepted_forms(FormSpec("oli", "l'")) == ["oli", "l'oli"]


def test_identical_sibling_form_is_exact() -> None:
    assert v("hola", FormSpec("hola", None), {"ca": FormSpec("hola", None)}) == "exact"
