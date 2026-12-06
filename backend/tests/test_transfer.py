from __future__ import annotations

from content_schema.models import Lang

from app.services.loader import load_content
from app.services.textutil import fold, levenshtein, norm, similarity
from app.services.transfer import rule_explains, transfer_for_concept
from app.settings import get_settings


def _bundle():  # type: ignore[no-untyped-def]
    b = load_content(get_settings().content_dir, strict=True)
    return b, {c.id: c for c in b.concepts}


def test_text_helpers() -> None:
    assert fold("Él Ñandú") == "el nandu"
    assert fold("زَيْت") == fold("زيت")
    assert norm("el aceite") == "aceite"
    assert norm("l'huile") == "huile"
    assert norm("buenos días a todos los presentes") == "buenos"
    assert levenshtein("kitten", "sitting") == 3
    assert similarity("", "x") == 0.0


def test_aceite_oli_olio() -> None:
    bundle, concepts = _bundle()
    t = transfer_for_concept(concepts["food.oil"], bundle.rules)
    assert t[Lang.es].via == "ar" and t[Lang.es].score == 85 and t[Lang.es].label == "free"
    assert t[Lang.es].via_word == "زيت"
    # oli: sibling (olio) bridge x0.6 = 45, +10 for the explicit ca-fr cognate link
    assert t[Lang.ca].via == "it" and t[Lang.ca].via_word == "olio"
    assert t[Lang.ca].label == "bridge"
    assert t[Lang.it].via == "en"  # lev(olio, oil) beats the sibling bridge
    assert t[Lang.it].label == "bridge"


def test_universidad_via_sound_rule() -> None:
    bundle, concepts = _bundle()
    t = transfer_for_concept(concepts["core.university"], bundle.rules)[Lang.es]
    assert t.score == 100  # rule gives 1.0, cognate +10 is capped
    assert t.label == "free"
    assert (t.via, t.rule_id, t.via_word) == ("fr", "fr_ite_es", "université")


def test_embarazada_trap_caps_score() -> None:
    bundle, concepts = _bundle()
    t = transfer_for_concept(concepts["people.embarrassed"], bundle.rules)[Lang.es]
    assert t.label == "trap"
    assert t.score <= 35


def test_rule_coverage() -> None:
    bundle, concepts = _bundle()
    rules = {r.id: r for r in bundle.rules}
    assert rule_explains(concepts["core.university"], rules["fr_ite_es"])
    assert rule_explains(concepts["core.nation"], rules["en_tion_es"])
    assert not rule_explains(concepts["food.bread"], rules["en_tion_es"])


async def test_transfer_stored_and_exposed(client) -> None:  # type: ignore[no-untyped-def]
    d = (await client.get("/concepts/core.university")).json()
    assert d["transfer"]["es"] == {
        "score": 100, "label": "free", "via": "fr", "viaWord": "université",
        "ruleId": "fr_ite_es",
    }  # fmt: skip
    assert d["ruleMatches"][0]["ruleId"] == "fr_ite_es"
    rules = (await client.get("/rules")).json()["items"]
    cov = {r["id"]: r["coverage"] for r in rules}
    assert cov["fr_ite_es"] == 1 and cov["en_tion_es"] >= 2
    one = (await client.get("/rules/fr_ite_es")).json()
    assert [c["id"] for c in one["concepts"]] == ["core.university"]
