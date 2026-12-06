#!/usr/bin/env python3
"""Validate all Pont content (or specific files).

Usage:
    python content/tools/validate.py                 # everything
    python content/tools/validate.py content/concepts/food/*.json   # only these files
                                                     # (cross-file checks still use all)
    python content/tools/validate.py --strict        # warnings become errors

Exit code 0 = no errors. Prints errors (must fix) and warnings (should review).
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "content_schema"))

from pydantic import ValidationError  # noqa: E402

from content_schema.models import (  # noqa: E402
    HIGHLIGHT_RE,
    TARGET_LANGS,
    ConceptFile,
    FalseFriendsFile,
    Lang,
    Pos,
    RulesFile,
    Scenario,
    ThemesFile,
)

CONTENT = ROOT / "content"
ARABIC_RE = re.compile(r"[؀-ۿ]")
HARAKAT_RE = re.compile(r"[ً-ْ]")

# Frequent Castilianisms / Spanish leakage inside Catalan text (whole-word, lowercase).
CA_BLOCKLIST = {
    "pero": "però",
    "tenir que": "haver de",
    "tinc que": "he de",
    "bueno": "bé / doncs",
    "vale": "d'acord",
    "entonces": "llavors",
    "hasta": "fins",
    "también": "també",
    "muy": "molt",
    "gracias": "gràcies",
    "bocadillo": "entrepà",
    "aparcament": None,  # valid — kept to show format
    "osea": "és a dir",
    "sitio": "lloc",
    "ademés": "a més",
    "desde": "des de",
    "pues": "doncs",
}
CA_BLOCKLIST = {k: v for k, v in CA_BLOCKLIST.items() if v}

ES_FORBIDDEN_IN_ES = {"ustedes van a ir": None}  # placeholder for future checks


class Report:
    def __init__(self) -> None:
        self.errors: list[str] = []
        self.warnings: list[str] = []

    def err(self, where: str, msg: str) -> None:
        self.errors.append(f"ERROR   {where}: {msg}")

    def warn(self, where: str, msg: str) -> None:
        self.warnings.append(f"WARN    {where}: {msg}")


def rel(p: Path) -> str:
    try:
        return str(p.relative_to(ROOT))
    except ValueError:
        return str(p)


def load_json(path: Path, rep: Report) -> object | None:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        rep.err(rel(path), f"invalid JSON: {e}")
        return None


def fmt_validation(e: ValidationError) -> str:
    parts = []
    for err in e.errors()[:12]:
        loc = ".".join(str(x) for x in err["loc"])
        parts.append(f"{loc}: {err['msg']}")
    more = "" if len(e.errors()) <= 12 else f" (+{len(e.errors()) - 12} more)"
    return "; ".join(parts) + more


def norm(s: str) -> str:
    s = unicodedata.normalize("NFD", s.lower())
    return "".join(ch for ch in s if unicodedata.category(ch) != "Mn")


def check_text_orthography(where: str, lang: Lang, text: str, rep: Report) -> None:
    plain = HIGHLIGHT_RE.sub(r"\1", text)
    if lang != Lang.ar and ARABIC_RE.search(plain):
        rep.err(where, f"Arabic script found in {lang.value} text")
    if lang == Lang.ar and not ARABIC_RE.search(plain):
        rep.err(where, "Arabic text contains no Arabic script")
    if lang == Lang.es:
        if plain.rstrip().endswith("?") and "¿" not in plain:
            rep.err(where, f"Spanish question without opening '¿': {plain!r}")
        if plain.rstrip().endswith("!") and "¡" not in plain:
            rep.err(where, f"Spanish exclamation without opening '¡': {plain!r}")
    if lang in (Lang.ca, Lang.it, Lang.fr, Lang.en) and ("¿" in plain or "¡" in plain):
        rep.err(where, f"'¿'/'¡' used in {lang.value} text")
    if lang == Lang.ca:
        low = " " + re.sub(r"[^\wà-ü·' ]", " ", plain.lower()) + " "
        for bad, good in CA_BLOCKLIST.items():
            if f" {bad} " in low:
                rep.warn(where, f"possible Castilianism in Catalan: '{bad}' → use '{good}'")
        if re.search(r"l\.l", plain):
            rep.err(where, "Catalan geminate must use middle dot 'l·l', not 'l.l'")
    if lang == Lang.it:
        for wrong, right in (("perche ", "perché "), ("citta ", "città "), (" e' ", " è ")):
            if wrong in plain.lower() + " ":
                rep.err(where, f"Italian accent missing: '{wrong.strip()}' → '{right.strip()}'")
    if "  " in plain:
        rep.warn(where, "double space")


def validate_themes(rep: Report) -> ThemesFile | None:
    path = CONTENT / "themes.json"
    if not path.exists():
        rep.err("content/themes.json", "missing")
        return None
    data = load_json(path, rep)
    if data is None:
        return None
    try:
        return ThemesFile.model_validate(data)
    except ValidationError as e:
        rep.err(rel(path), fmt_validation(e))
        return None


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="*", help="limit per-file reporting to these files")
    ap.add_argument("--strict", action="store_true")
    ap.add_argument("--quiet", action="store_true", help="only print summary + errors")
    args = ap.parse_args()
    focus = {Path(f).resolve() for f in args.files}

    def in_focus(p: Path) -> bool:
        return not focus or p.resolve() in focus

    rep = Report()
    themes = validate_themes(rep)
    theme_subs: dict[str, set[str]] = {}
    pack_ids: set[str] = set()
    if themes:
        theme_subs = {t.id: set(t.subthemes) for t in themes.themes}
        pack_ids = {p.id for p in themes.packs}

    # ---------------- rules
    rules_path = CONTENT / "rules.json"
    rules = None
    if rules_path.exists():
        data = load_json(rules_path, rep)
        if data is not None:
            try:
                rules = RulesFile.model_validate(data)
            except ValidationError as e:
                rep.err(rel(rules_path), fmt_validation(e))
    if rules and in_focus(rules_path):
        ids = [r.id for r in rules.rules]
        if len(ids) != len(set(ids)):
            rep.err(rel(rules_path), "duplicate rule ids")
        for r in rules.rules:
            for ex in r.examples:
                produced = r.apply(ex.source)
                ok = norm(produced) == norm(ex.target)
                if ok and ex.exception:
                    rep.err(f"rules.{r.id}", f"{ex.source}→{ex.target} marked exception but rule produces it")
                if not ok and not ex.exception:
                    rep.err(
                        f"rules.{r.id}",
                        f"rule turns '{ex.source}' into '{produced}', expected '{ex.target}' "
                        f"(fix regex or mark exception)",
                    )

    # ---------------- concepts
    concept_ids: dict[str, str] = {}
    lemma_index: dict[tuple[str, str, str], list[str]] = defaultdict(list)
    concept_count = 0
    per_theme: dict[str, int] = defaultdict(int)
    for path in sorted((CONTENT / "concepts").rglob("*.json")):
        data = load_json(path, rep)
        if data is None:
            continue
        try:
            cf = ConceptFile.model_validate(data)
        except ValidationError as e:
            rep.err(rel(path), fmt_validation(e))
            continue
        focused = in_focus(path)
        if themes and cf.theme not in theme_subs:
            rep.err(rel(path), f"unknown theme '{cf.theme}' (add it to content/themes.json)")
        for c in cf.concepts:
            concept_count += 1
            per_theme[cf.theme] += 1
            where = f"{rel(path)}#{c.id}"
            if c.id in concept_ids:
                rep.err(where, f"duplicate concept id (also in {concept_ids[c.id]})")
            concept_ids[c.id] = rel(path)
            for lang in TARGET_LANGS:
                key = (lang.value, norm(c.forms[lang].lemma), c.pos.value)
                lemma_index[key].append(c.id)
            if not focused:
                continue
            if themes and c.subtheme not in theme_subs.get(cf.theme, set()):
                rep.err(where, f"subtheme '{c.subtheme}' not declared for theme '{cf.theme}'")
            for p in c.packs:
                if p not in pack_ids:
                    rep.err(where, f"unknown pack '{p}'")
            for lang, form in c.forms.items():
                check_text_orthography(f"{where}.forms.{lang.value}", lang, form.lemma, rep)
                if lang == Lang.ar and form.vocalized and not HARAKAT_RE.search(form.vocalized):
                    rep.warn(where, "forms.ar.vocalized contains no harakat")
                if form.article and lang in TARGET_LANGS and c.pos != Pos.noun:
                    rep.warn(where, f"article on non-noun ({lang.value})")
            if c.pos == Pos.noun:
                for lang in TARGET_LANGS:
                    art = (c.forms[lang].article or "").lower()
                    lem = c.forms[lang].lemma.lower()
                    vowel_start = norm(lem[:1]) in "aeiou" or (lang == Lang.ca and norm(lem[:2]) in ("ha", "he", "hi", "ho", "hu"))
                    if lang == Lang.it and art in ("il", "la") and vowel_start:
                        rep.warn(where, f"it: '{art} {lem}' — should probably elide to l'")
                    if lang == Lang.ca and art in ("el", "la") and vowel_start and not lem.startswith(("i", "u", "hi", "hu")):
                        rep.warn(where, f"ca: '{art} {lem}' — should probably elide to l'")
            seen_pairs = set()
            for link in c.links:
                pair = frozenset((link.a, link.b))
                if pair in seen_pairs:
                    rep.warn(where, f"duplicate link {link.a.value}-{link.b.value}")
                seen_pairs.add(pair)
            for i, ex in enumerate(c.examples):
                for lang, text in ex.text.items():
                    check_text_orthography(f"{where}.examples[{i}].{lang.value}", lang, text, rep)
            if len(c.examples) < 2 and c.freq >= 3:
                rep.warn(where, "frequent concept (freq>=3) should have at least 2 examples")
    for (lang, lemma, pos), ids in lemma_index.items():
        if len(ids) > 1:
            rep.warn("concepts", f"same {lang} lemma '{lemma}' ({pos}) in several concepts: {ids}")

    # ---------------- false friends
    ff_path = CONTENT / "false_friends.json"
    if ff_path.exists():
        data = load_json(ff_path, rep)
        if data is not None:
            try:
                ff = FalseFriendsFile.model_validate(data)
                ids = [f.id for f in ff.false_friends]
                if len(ids) != len(set(ids)):
                    rep.err(rel(ff_path), "duplicate false-friend ids")
                if in_focus(ff_path):
                    for f in ff.false_friends:
                        check_text_orthography(f"false_friends.{f.id}.trap", f.lang, f.trap_sentence, rep)
                        check_text_orthography(f"false_friends.{f.id}.correct", f.lang, f.correct_sentence, rep)
                        if norm(f.word) not in norm(f.trap_sentence):
                            rep.warn(f"false_friends.{f.id}", "trap_sentence should contain the trap word")
            except ValidationError as e:
                rep.err(rel(ff_path), fmt_validation(e))

    # ---------------- scenarios
    scenario_count = 0
    for path in sorted((CONTENT / "scenarios").glob("*.json")):
        data = load_json(path, rep)
        if data is None:
            continue
        try:
            s = Scenario.model_validate(data)
        except ValidationError as e:
            rep.err(rel(path), fmt_validation(e))
            continue
        scenario_count += 1
        if path.stem != s.id:
            rep.err(rel(path), f"file name must equal scenario id '{s.id}'")
        if themes and s.theme not in theme_subs:
            rep.err(rel(path), f"unknown theme '{s.theme}'")
        if not in_focus(path):
            continue
        for n in s.nodes:
            for lang, text in n.text.items():
                check_text_orthography(f"{rel(path)}#{n.id}", lang, text, rep)
            for c in n.choices:
                for lang, text in c.text.items():
                    check_text_orthography(f"{rel(path)}#{n.id}.choice", lang, text, rep)
        if not any(c.quality.value == "wrong" for n in s.nodes for c in n.choices):
            rep.warn(rel(path), "no 'wrong' choices — scenarios should teach through repair turns")

    # ---------------- summary
    if not args.quiet:
        for w in rep.warnings:
            print(w)
    for e in rep.errors:
        print(e)
    print()
    print(f"concepts: {concept_count}  scenarios: {scenario_count}  "
          f"rules: {len(rules.rules) if rules else 0}")
    if per_theme:
        print("per theme: " + ", ".join(f"{k}={v}" for k, v in sorted(per_theme.items())))
    print(f"errors: {len(rep.errors)}  warnings: {len(rep.warnings)}")
    if rep.errors or (args.strict and rep.warnings):
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
