from __future__ import annotations

import itertools
from datetime import UTC, datetime, timedelta

from sqlalchemy import select, update

from app.db import models as m


async def learn(client, cid: str, lang: str = "es") -> None:  # type: ignore[no-untyped-def]
    r = await client.post("/triage", json={"conceptId": cid, "lang": lang, "verdict": "learn"})
    assert r.json() == {"ok": True}


async def test_triage_next_order_and_cards(client, session) -> None:  # type: ignore[no-untyped-def]
    r = (await client.get("/triage/next?lang=es&limit=30")).json()
    ids = [c["id"] for c in r["items"]]
    assert r["remaining"] == len(ids) == 9
    freqs = [c["freq"] for c in r["items"]]
    assert freqs == sorted(freqs, reverse=True)

    await learn(client, "food.bread")
    await client.post("/triage", json={"conceptId": "food.milk", "lang": "es", "verdict": "known"})
    cards = (await session.execute(select(m.SrsCard.kind))).scalars().all()
    assert sorted(cards) == ["listen", "produce", "recognize"]
    r2 = (await client.get("/triage/next?lang=es")).json()
    assert r2["remaining"] == 7
    assert "food.bread" not in [c["id"] for c in r2["items"]]
    # other languages unaffected
    assert (await client.get("/triage/next?lang=ca")).json()["remaining"] == 9
    # study / triaged show up on summaries
    bread = (await client.get("/concepts/food.bread")).json()
    assert bread["study"]["es"]["state"] == "new" and bread["study"]["ca"] is None
    assert bread["triaged"]["es"] == "learn"
    assert (
        await client.post("/triage", json={"conceptId": "nope", "lang": "es", "verdict": "learn"})
    ).status_code == 404


async def test_cards_idempotent(client) -> None:  # type: ignore[no-untyped-def]
    body = {"conceptIds": ["food.bread", "food.milk", "missing.id"], "lang": "ca"}
    assert (await client.post("/srs/cards", json=body)).json() == {"created": 6}
    assert (await client.post("/srs/cards", json=body)).json() == {"created": 0}


async def test_queue_daily_limit_and_interleave(client) -> None:  # type: ignore[no-untyped-def]
    await client.put("/settings", json={"dailyNewLimit": 4})
    for cid in ("food.bread", "food.milk", "food.cheese"):
        await learn(client, cid)
    q = (await client.get("/srs/queue?lang=es")).json()
    assert q["newCount"] == 3 and q["dueCount"] == 0  # staging: recognize cards only
    seq = [i["concept"]["id"] for i in q["items"]]
    assert len(seq) == 3 and all(a != b for a, b in itertools.pairwise(seq))
    assert q["items"][0]["concept"]["forms"]["es"]["lemma"]

    # reviewing a new card consumes the daily allowance
    item = q["items"][0]
    await client.post(
        "/srs/review", json={"cardId": item["cardId"], "rating": 3, "durationMs": 900}
    )
    q2 = (await client.get("/srs/queue?lang=es")).json()
    assert q2["newCount"] == 2


async def test_queue_due_first_and_review_updates_due(client, session) -> None:  # type: ignore[no-untyped-def]
    await learn(client, "food.bread")
    q = (await client.get("/srs/queue?lang=es")).json()
    ids = [i["cardId"] for i in q["items"]]
    r = (
        await client.post(
            "/srs/review", json={"cardId": ids[0], "rating": 4, "durationMs": 500, "answer": "pan"}
        )
    ).json()
    assert r["cardId"] == ids[0] and r["state"] in ("learning", "review")
    card = await session.get(m.SrsCard, ids[0])
    assert card.due > datetime.now(UTC) and card.reps == 1 and card.stability
    rev = (await session.execute(select(m.SrsReview))).scalars().one()
    assert (rev.rating, rev.state_before, rev.answer) == (4, "new", "pan")

    # make another card overdue: due cards come before new ones
    await session.execute(
        update(m.SrsCard)
        .where(m.SrsCard.id == ids[0])
        .values(due=datetime.now(UTC) - timedelta(days=1))
    )
    await session.commit()
    q2 = (await client.get("/srs/queue?lang=es")).json()
    assert q2["dueCount"] == 1
    assert q2["items"][0]["cardId"] == ids[0]


async def test_review_unknown_card_404_and_interference(client) -> None:  # type: ignore[no-untyped-def]
    assert (
        await client.post("/srs/review", json={"cardId": 9999, "rating": 3, "durationMs": 1})
    ).status_code == 404
    await learn(client, "food.oil")
    q = (await client.get("/srs/queue?lang=es")).json()
    card = next(i for i in q["items"] if i["kind"] == "recognize")
    chk = (
        await client.post("/srs/check", json={"cardId": card["cardId"], "answer": "olio"})
    ).json()
    assert chk["verdict"] == "sibling" and chk["sibling"] == {
        "lang": "it",
        "form": "olio",
        "article": "l'",
        "display": "l'olio",
        "note": None,
    }
    assert chk["suggestedRating"] == 1 and chk["expected"] == "el aceite"
    await client.post(
        "/srs/review",
        json={
            "cardId": card["cardId"],
            "rating": 1,
            "durationMs": 1,
            "answer": "olio",
            "interferenceLang": "it",
        },
    )
    prog = (await client.get("/progress")).json()
    assert prog["interference"][0] == {
        "expectedLang": "es", "givenLang": "it", "conceptId": "food.oil",
        "expected": "aceite", "given": "olio", "count": 1,
    }  # fmt: skip
    exact = (
        await client.post("/srs/check", json={"cardId": card["cardId"], "answer": "El aceite"})
    ).json()
    assert exact["verdict"] == "exact" and exact["suggestedRating"] == 3


async def test_stats_and_progress(client) -> None:  # type: ignore[no-untyped-def]
    await learn(client, "food.bread")
    q = (await client.get("/srs/queue?lang=es")).json()
    await client.post(
        "/srs/review", json={"cardId": q["items"][0]["cardId"], "rating": 3, "durationMs": 1}
    )
    s = (await client.get("/srs/stats")).json()
    assert s["reviewsToday"] == 1 and s["newToday"] == 1 and s["streakDays"] == 1
    assert s["byLang"]["es"]["total"] == 3 and len(s["heatmap"]) == 120 and len(s["forecast"]) == 14
    assert s["heatmap"][-1]["count"] == 1
    p = (await client.get("/progress")).json()
    assert p["byLang"]["es"]["studiedCount"] == 1 and p["byLang"]["es"]["freeWordsPct"] > 0
    meta = (await client.get("/meta")).json()
    food = next(t for t in meta["themes"] if t["id"] == "food")
    assert food["progress"]["es"]["studied"] == 1
