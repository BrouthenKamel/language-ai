"""Builds a small, deterministic content tree for tests (themes + golden example + fixtures)."""

from __future__ import annotations

import json
import shutil
from pathlib import Path
from typing import Any

REPO = Path(__file__).resolve().parents[2]


def form(lemma: str, **kw: Any) -> dict[str, Any]:
    return {"lemma": lemma, **kw}


def concept(
    cid: str, subtheme: str, *, en: str, fr: str, es: str, ca: str, it: str, ar: str = "كلمة",
    freq: int = 3, pos: str = "noun", gloss: str | None = None, packs: list[str] | None = None,
    links: list[dict[str, Any]] | None = None, etymology: list[dict[str, Any]] | None = None,
    alt: dict[str, list[str]] | None = None,
) -> dict[str, Any]:  # fmt: skip
    alt = alt or {}
    noun = pos == "noun"

    def tgt(lang: str, lemma: str, art: str) -> dict[str, Any]:
        d = form(lemma, ipa="ˈipa", alt=alt.get(lang, []))
        if noun:
            d |= {"gender": "m", "article": art}
        return d

    fr_form = form(fr, **({"gender": "f", "article": "l'"} if noun else {}))
    return {
        "id": cid, "subtheme": subtheme, "pos": pos, "cefr": "A1", "freq": freq,
        "emoji": "🔹", "gloss_en": gloss or en, "packs": packs or [],
        "forms": {
            "en": form(en), "fr": fr_form, "ar": form(ar, vocalized="كَلِمَة", gender="m"),
            "es": tgt("es", es, "el"), "ca": tgt("ca", ca, "el"), "it": tgt("it", it, "il"),
        },
        "etymology": etymology or [], "links": links or [],
        "examples": [
            {"text": {
                "en": f"I like {en}.", "fr": f"J'aime {fr}.", "ar": "أحب الكلمة.",
                "es": f"Me gusta [{es}].", "ca": f"M'agrada el [{ca}].", "it": f"Mi piace il [{it}]."}}
        ],
    }  # fmt: skip


def build(root: Path) -> Path:
    """Write the fixture tree under ``root`` and return it."""
    shutil.copy(REPO / "content" / "themes.json", root / "themes.json")
    themes = json.loads((root / "themes.json").read_text())
    by_theme = {t["id"]: t["subthemes"] for t in themes["themes"]}
    food_sub, core_sub, soc_sub = "staples", by_theme["core"][0], by_theme["people"][0]

    def write(theme: str, name: str, concepts: list[dict[str, Any]]) -> None:
        d = root / "concepts" / theme
        d.mkdir(parents=True, exist_ok=True)
        (d / f"{name}.json").write_text(
            json.dumps({"schema_version": 1, "theme": theme, "concepts": concepts}), "utf-8"
        )

    golden = json.loads((REPO / "docs/content/examples/concept_example.json").read_text())
    write("food", "golden", golden["concepts"])
    write("food", "extra", [
        concept("food.bread", food_sub, en="bread", fr="pain", es="pan", ca="pa", it="pane",
                freq=5, packs=["first_72h"]),
        concept("food.milk", food_sub, en="milk", fr="lait", es="leche", ca="llet", it="latte", freq=4),
        concept("food.cheese", food_sub, en="cheese", fr="fromage", es="queso", ca="formatge",
                it="formaggio", freq=2),
    ])  # fmt: skip
    write("core", "base", [
        concept("core.university", core_sub, en="university", fr="université", es="universidad",
                ca="universitat", it="università", freq=3,
                links=[{"a": "es", "b": "fr", "type": "cognate"}]),
        concept("core.hello", core_sub, en="hello", fr="bonjour", es="hola", ca="hola", it="ciao",
                freq=5, pos="phrase", packs=["first_72h"], alt={"it": ["salve"]}),
        concept("core.nation", core_sub, en="nation", fr="nation", es="nación", ca="nació",
                it="nazione", freq=1),
        concept("core.action", core_sub, en="action", fr="action", es="acción", ca="acció",
                it="azione", freq=1),
    ])  # fmt: skip
    write("people", "base", [
        concept("people.embarrassed", soc_sub, en="embarrassed", fr="gêné", es="embarazado",
                ca="avergonyit", it="imbarazzato", pos="adj", freq=3,
                links=[{"a": "es", "b": "en", "type": "false_friend", "note": "embarazada = pregnant"}]),
    ])  # fmt: skip

    def ex(src: str, tgt: str, gloss: str, exception: bool = False) -> dict[str, Any]:
        return {"source": src, "target": tgt, "gloss_en": gloss, "exception": exception}

    rules = [
        {"id": "fr_ite_es", "title": "French -ité to Spanish -idad", "from_lang": "fr",
         "to_lang": "es", "pattern": "(\\w+)ité$", "replacement": "\\1idad",
         "explanation_md": "-ité becomes -idad.", "reliability": "high", "category": "suffix",
         "examples": [ex("université", "universidad", "university"),
                      ex("diversité", "diversidad", "diversity"),
                      ex("activité", "actividad", "activity"),
                      ex("identité", "identidad", "identity"),
                      ex("qualité", "calidad", "quality", True)]},
        {"id": "en_tion_es", "title": "English -tion to Spanish -ción", "from_lang": "en",
         "to_lang": "es", "pattern": "tion$", "replacement": "ción",
         "explanation_md": "-tion becomes -ción.", "reliability": "high", "category": "suffix",
         "examples": [ex("nation", "nación", "nation"), ex("education", "educación", "education"),
                      ex("information", "información", "information"),
                      ex("action", "acción", "action"),
                      ex("question", "cuestión", "question", True)]},
    ]  # fmt: skip
    (root / "rules.json").write_text(json.dumps({"schema_version": 1, "rules": rules}), "utf-8")

    def ff(fid: str, word: str, meaning: str, like: str, say: str, trap: str, ok: str) -> dict:
        return {"id": fid, "word": word, "lang": "es", "real_meaning_en": meaning,
                "looks_like": like, "looks_like_lang": "en", "looks_like_meaning_en": "x",
                "say_instead": say, "explanation_en": "Explained.", "trap_sentence": trap,
                "correct_sentence": ok, "severity": 3}  # fmt: skip

    friends = [
        ff("es_embarazada", "embarazada", "pregnant", "embarrassed", "avergonzada",
           "Estoy embarazada por mi error.", "Estoy avergonzada por mi error."),
        ff("es_constipado", "constipado", "having a cold", "constipated", "estreñido",
           "Estoy constipado, no puedo ir al baño.", "Estoy estreñido, no puedo ir al baño."),
    ]  # fmt: skip
    (root / "false_friends.json").write_text(
        json.dumps({"schema_version": 1, "false_friends": friends}), "utf-8"
    )

    sc_dir = root / "scenarios"
    sc_dir.mkdir(exist_ok=True)
    shutil.copy(REPO / "docs/content/examples/scenario_example.json", sc_dir / "es_cafe_morning.json")
    return root
