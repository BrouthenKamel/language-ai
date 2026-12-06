from __future__ import annotations

from sqlalchemy import func, select

from app import cli
from app.db import models as m


async def test_reset_user_clears_user_state(client, session) -> None:  # type: ignore[no-untyped-def]
    await client.post("/triage", json={"conceptId": "food.bread", "lang": "es", "verdict": "learn"})
    await client.post("/triage", json={"conceptId": "food.milk", "lang": "es", "verdict": "known"})
    await client.put("/settings", json={"theme": "dark"})
    q = (await client.get("/srs/queue?lang=es")).json()["items"]
    await client.post("/srs/review", json={"cardId": q[0]["cardId"], "rating": 3, "durationMs": 10})

    counts = await cli.run_reset_user()
    assert counts["srs_card"] >= 1 and counts["triage_decision"] == 2
    assert counts["srs_review"] == 1 and counts["user_settings"] == 1

    session.expire_all()
    for model in (m.SrsCard, m.SrsReview, m.TriageDecision, m.ScenarioRun, m.UserSettings):
        assert (await session.execute(select(func.count()).select_from(model))).scalar_one() == 0
    assert (await client.get("/settings")).json()["theme"] == "system"
    assert (await client.get("/triage/next?lang=es")).json()["remaining"] == 9
