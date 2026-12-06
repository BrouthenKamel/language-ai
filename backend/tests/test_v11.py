"""v1.1 backend changes (docs/engineering/API_CONTRACT.md, "v1.1 changes")."""

from __future__ import annotations

import re
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

from content_schema.models import Concept
from sqlalchemy import update

from app.db import models as m
from app.services import grading
from app.services.drills import block_sizes, common_stem, tell_with_span
from app.services.transfer import rule_explains


async def learn(client, cid: str, lang: str = "es") -> None:  # type: ignore[no-untyped-def]
    await client.post("/triage", json={"conceptId": cid, "lang": lang, "verdict": "learn"})


async def backdate(session, days: int = 1) -> None:  # type: ignore[no-untyped-def]
    delta = timedelta(days=days)
    await session.execute(update(m.SrsReview).values(reviewed_at=m.SrsReview.reviewed_at - delta))
    await session.execute(
        update(m.SrsCard)
        .where(m.SrsCard.first_reviewed_at.is_not(None))
        .values(first_reviewed_at=m.SrsCard.first_reviewed_at - delta)
    )
    await session.commit()


async def test_card_staging_one_per_concept(client, session) -> None:  # type: ignore[no-untyped-def]
    await learn(client, "food.bread")
    q = (await client.get("/srs/queue?lang=es")).json()
    assert [i["kind"] for i in q["items"]] == ["recognize"]
    assert set(q["items"][0]["intervals"]) == {"1", "2", "3", "4"}
    cid = q["items"][0]["cardId"]
    await client.post("/srs/review", json={"cardId": cid, "rating": 3, "durationMs": 1})
    # same day: listen / produce stay locked
    assert (await client.get("/srs/queue?lang=es")).json()["items"] == []
    # next day: the recognize card is due again, and still only one card per concept
    await backdate(session)
    await session.execute(
        update(m.SrsCard).where(m.SrsCard.id == cid).values(due=datetime.now(UTC) - timedelta(1))
    )
    await session.commit()
    q = (await client.get("/srs/queue?lang=es")).json()
    assert [i["kind"] for i in q["items"]] == ["recognize"] and q["dueCount"] == 1
    # recognize not due: the listen card (new, unlocked) is offered, alone
    await session.execute(
        update(m.SrsCard).where(m.SrsCard.id == cid).values(due=datetime.now(UTC) + timedelta(5))
    )
    await session.commit()
    q = (await client.get("/srs/queue?lang=es")).json()
    assert [i["kind"] for i in q["items"]] == ["listen"] and q["newCount"] == 1
    assert q["dueNow"] == q["dueCount"] and q["newAvailable"] == q["newCount"]


async def test_failed_recognize_does_not_unlock(client, session) -> None:  # type: ignore[no-untyped-def]
    await learn(client, "food.bread")
    cid = (await client.get("/srs/queue?lang=es")).json()["items"][0]["cardId"]
    await client.post("/srs/review", json={"cardId": cid, "rating": 1, "durationMs": 1})
    await backdate(session)
    await session.execute(
        update(m.SrsCard).where(m.SrsCard.id == cid).values(due=datetime.now(UTC) + timedelta(5))
    )
    await session.commit()
    assert (await client.get("/srs/queue?lang=es")).json()["items"] == []


async def test_queue_ratio_and_no_repeat(client, session) -> None:  # type: ignore[no-untyped-def]
    for cid in ("food.bread", "food.milk", "food.cheese", "core.hello", "core.action"):
        await learn(client, cid)
    items = (await client.get("/srs/queue?lang=es")).json()["items"]
    assert len({i["concept"]["id"] for i in items}) == len(items) == 5


async def test_stats_available_vs_done(client) -> None:  # type: ignore[no-untyped-def]
    s = (await client.get("/srs/stats")).json()
    assert s["todayState"] == "first_run" and s["dueNow"] == 0 and s["newAvailable"] == 0
    assert s["untriagedRemaining"] == 9
    await learn(client, "food.bread")
    await learn(client, "food.milk")
    s = (await client.get("/srs/stats")).json()
    assert s["todayState"] == "queue_ready" and s["newAvailable"] == 2 and s["newToday"] == 0
    assert s["dailyNewLimit"] == 15 and s["estimatedMinutes"] == 1 and s["totalCards"] == 6
    q = (await client.get("/srs/queue?lang=es")).json()
    await client.post(
        "/srs/review", json={"cardId": q["items"][0]["cardId"], "rating": 3, "durationMs": 1}
    )
    s = (await client.get("/srs/stats")).json()
    assert s["newToday"] == 1 and s["introducedToday"] == 1 and s["newAvailable"] == 1
    await client.put("/settings", json={"dailyNewLimit": 0})
    s = (await client.get("/srs/stats")).json()
    assert s["newAvailable"] == 0 and s["todayState"] == "triage_left"
    assert (await client.get("/srs/stats?lang=ca")).json()["todayState"] == "first_run"


def test_with_article_never_doubles() -> None:
    assert grading.with_article("formulario", "el") == "el formulario"
    assert grading.with_article("el formulario", "el") == "el formulario"
    assert grading.with_article("acqua", "l'") == "l'acqua"
    assert grading.with_article("l'acqua", "l'") == "l'acqua"


async def test_check_sibling_lang_note_and_article(client) -> None:  # type: ignore[no-untyped-def]
    await learn(client, "food.oil")
    card = (await client.get("/srs/queue?lang=es")).json()["items"][0]
    chk = (await client.post("/srs/check", json={"cardId": card["cardId"], "answer": "oli"})).json()
    assert chk["verdict"] == "sibling" and chk["expected"] == "el aceite"
    assert (chk["expectedLemma"], chk["expectedArticle"]) == ("aceite", "el")
    assert chk["sibling"]["lang"] == "ca" and chk["sibling"]["form"] == "oli"
    assert chk["sibling"]["display"] == "l'oli" and "Latin" in chk["sibling"]["note"]
    # the Italian sibling has no es-it note
    it = (await client.post("/srs/check", json={"cardId": card["cardId"], "answer": "olio"})).json()
    assert it["sibling"]["lang"] == "it" and it["sibling"]["note"] is None


async def test_progress_integers_and_counts(client) -> None:  # type: ignore[no-untyped-def]
    p = (await client.get("/progress")).json()["byLang"]["es"]
    assert isinstance(p["freeWordsPct"], int) and isinstance(p["bridgeWordsPct"], int)
    c = p["counts"]
    assert c["total"] == 9 and c["free"] + c["bridge"] + c["new"] + c["trap"] == 9
    assert p["freeWordsPct"] == round(100 * c["free"] / c["total"])
    assert abs(p["freeWordsPctRaw"] - 100 * c["free"] / c["total"]) < 0.01
    assert p["readablePct"] == round(100 * (c["free"] + c["bridge"]) / c["total"])
    assert sum(p["viaCounts"].values()) == c["free"] + c["bridge"]
    assert p["newWordsPct"] >= 0 and p["trapWordsPct"] >= 0


async def test_triage_counters(client) -> None:  # type: ignore[no-untyped-def]
    await client.post("/triage", json={"conceptId": "food.milk", "lang": "es", "verdict": "known"})
    await learn(client, "food.bread")
    r = (await client.get("/triage/next?lang=es")).json()
    assert (r["total"], r["knownCount"], r["learnCount"], r["remaining"]) == (9, 1, 1, 7)
    assert sum(r["remainingByLabel"].values()) == 7


async def test_scenario_concepts_and_outcomes(client) -> None:  # type: ignore[no-untyped-def]
    full = (await client.get("/scenarios/es_cafe_morning")).json()
    assert "food.bread" not in full["conceptIds"]  # 'pan' is not in the script
    assert full["outcomeEn"]["success"]
    end = next(n for n in full["nodes"] if n["id"] == "end_ok")
    assert end["endingEn"] == end["en"]
    assert isinstance(full["conceptIds"], list)
    assert set(full["keyConceptIds"]) <= set(full["conceptIds"])
    assert full["conceptIds"][: len(full["keyConceptIds"])] == full["keyConceptIds"]
    lst = (await client.get("/scenarios")).json()["items"][0]
    assert lst["conceptCount"] == len(full["keyConceptIds"])
    assert (await client.get("/scenarios?context=italy")).json()["items"] == []


async def test_concept_scenarios(client) -> None:  # type: ignore[no-untyped-def]
    full = (await client.get("/scenarios/es_cafe_morning")).json()
    if full["conceptIds"]:
        cid = full["conceptIds"][0]
        items = (await client.get(f"/concepts/{cid}/scenarios")).json()["items"]
        assert [i["id"] for i in items] == ["es_cafe_morning"]
    assert (await client.get("/concepts/food.cheese/scenarios")).json() == {"items": []}
    assert (await client.get("/concepts/nope/scenarios")).status_code == 404


def test_block_sizes() -> None:
    assert block_sizes(10) == [4, 3, 3]
    assert block_sizes(3) == [3] and block_sizes(5) == [3, 2] and block_sizes(12) == [4, 4, 4]
    assert common_stem("réclamation", "reclamación") == 7


async def test_decoder_blocks_and_distractors(client) -> None:  # type: ignore[no-untyped-def]
    items = (await client.get("/drills/decoder?lang=es&n=10&seed=11")).json()["items"]
    assert len(items) >= 6
    # consecutive rule blocks of at most 4; the rule never comes back after a block ended
    seen: list[str] = []
    for it in items:
        if not seen or seen[-1] != it["ruleId"]:
            assert it["ruleId"] not in seen
            seen.append(it["ruleId"])
            assert it["block"]["position"] == 0
    for it in items:
        assert it["block"]["size"] <= 4 and 0 <= it["block"]["position"] < it["block"]["size"]
        assert len(it["options"]) == 4 and len(set(it["options"])) == 4
        kinds = dict(zip(it["options"], it["optionKinds"], strict=True))
        assert kinds[it["answer"]] == "answer" and list(kinds.values()).count("answer") == 1
        for opt, kind in kinds.items():
            if kind in ("half_rule", "accent", "wrong_rule"):
                assert abs(len(opt) - len(it["answer"])) <= max(3, 0.3 * len(it["answer"]))
            if kind == "unchanged":
                assert opt == it["source"].lower()
        sp = it["split"]
        assert sp["sourceStem"] + sp["sourceTail"] == it["source"]
        assert sp["answerStem"] + sp["answerTail"] == it["answer"]
        assert it["unlockCount"] >= 0


async def test_decoder_unlock_count_drops_when_carded(client) -> None:  # type: ignore[no-untyped-def]
    def unlock(items):  # type: ignore[no-untyped-def]
        return {i["ruleId"]: i["unlockCount"] for i in items}

    before = unlock((await client.get("/drills/decoder?lang=es&n=10&seed=2")).json()["items"])
    assert before["en_tion_es"] == 2  # nation, action
    await learn(client, "core.nation")
    after = unlock((await client.get("/drills/decoder?lang=es&n=10&seed=2")).json()["items"])
    assert after["en_tion_es"] == 1


def test_spot_tell_span() -> None:
    hint, span = tell_with_span("es", "Mañana tengo una reunión")
    assert "ñ" in hint and span == (2, 3)


def _concept(**forms: str) -> Concept:
    stub = SimpleNamespace(forms={k: SimpleNamespace(lemma=v) for k, v in forms.items()})
    return stub  # type: ignore[return-value]


def test_rule_explains_ending_agreement() -> None:
    rule = SimpleNamespace(
        from_lang="en", to_lang="es", pattern="ism$", replacement="ismo",
        apply=lambda w: re.sub("ism$", "ismo", w.lower()),
    )  # fmt: skip
    base = dict(fr="x", ar="x", ca="x", it="x")
    turismo = _concept(en="tourism", es="turismo", **base)
    assert rule_explains(turismo, rule)  # type: ignore[arg-type]  # stem differs, ending agrees
    assert not rule_explains(_concept(en="tourism", es="viaje", **base), rule)  # type: ignore[arg-type]
    assert not rule_explains(_concept(en="table", es="mesa", **base), rule)  # type: ignore[arg-type]


async def test_loans_dedupe_and_kept(client) -> None:  # type: ignore[no-untyped-def]
    items = (await client.get("/loans")).json()["items"]
    ids = [i["concept"]["id"] for i in items]
    assert len(ids) == len(set(ids))
    oil = next(i for i in items if i["concept"]["id"] == "food.oil")
    assert oil["kept"] == {"es": True, "ca": False, "it": False} and oil["keptLangs"] == ["es"]
    assert oil["etymology"]["form"] == "az-zayt" and oil["alsoIn"] == []


async def test_contrast_locked_then_unlocked(client) -> None:  # type: ignore[no-untyped-def]
    assert (await client.get("/drills/contrast?lang=es")).json() == {"unlocked": False, "items": []}
    await learn(client, "food.oil")
    card = (await client.get("/srs/queue?lang=es")).json()["items"][0]
    await client.post(
        "/srs/review",
        json={"cardId": card["cardId"], "rating": 1, "durationMs": 1, "answer": "oli",
              "interferenceLang": "ca"},
    )  # fmt: skip
    r = (await client.get("/drills/contrast?lang=es&seed=1")).json()
    assert r["unlocked"] and len(r["items"]) == 1
    item = r["items"][0]
    assert item["answerLang"] == "es" and item["source"] == "interference"
    assert sorted(o["lang"] for o in item["options"]) == ["ca", "es"]
    assert "Latin" in item["note"]


async def test_summary(client) -> None:  # type: ignore[no-untyped-def]
    await learn(client, "food.oil")
    card = (await client.get("/srs/queue?lang=es")).json()["items"][0]
    await client.post(
        "/srs/review",
        json={"cardId": card["cardId"], "rating": 1, "durationMs": 1, "answer": "oli",
              "interferenceLang": "ca"},
    )  # fmt: skip
    s = (await client.get("/srs/summary?lang=es")).json()
    assert s["reviewed"] == 1 and s["again"] == 1 and s["newIntroduced"] == 1
    assert s["interference"] == [
        {"expectedLang": "es", "givenLang": "ca", "conceptId": "food.oil",
         "expected": "aceite", "given": "oli"}
    ]  # fmt: skip
    future = (datetime.now(UTC) + timedelta(hours=1)).isoformat()
    assert (await client.get("/srs/summary", params={"since": future})).json()["reviewed"] == 0


def test_rule_explains_word_initial() -> None:
    rule = SimpleNamespace(
        from_lang="es", to_lang="ca", pattern="^ll", replacement="pl",
        apply=lambda w: re.sub("^ll", "pl", w.lower()),
    )  # fmt: skip
    base = dict(fr="x", ar="x", en="x", it="x")
    assert rule_explains(_concept(es="lluvia", ca="pluja", **base), rule)  # type: ignore[arg-type]
    assert not rule_explains(_concept(es="llave", ca="clau", **base), rule)  # type: ignore[arg-type]
