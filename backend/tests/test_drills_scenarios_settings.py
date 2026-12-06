from __future__ import annotations

from app.api.routers.scenarios import run_score


async def test_decoder_shape_and_determinism(client) -> None:  # type: ignore[no-untyped-def]
    a = (await client.get("/drills/decoder?lang=es&n=5&seed=7")).json()["items"]
    b = (await client.get("/drills/decoder?lang=es&n=5&seed=7")).json()["items"]
    assert a == b and len(a) == 5
    for it in a:
        assert {
            "ruleId",
            "ruleTitle",
            "explanationMd",
            "fromLang",
            "source",
            "glossEn",
            "answer",
            "options",
            "unlockCount",
            "block",
            "optionKinds",
            "split",
        } <= set(it)
        assert len(it["options"]) == 4 and it["answer"] in it["options"]
        assert len(set(it["options"])) == 4
    assert (await client.get("/drills/decoder?lang=ca&n=3")).json() == {"items": []}


async def test_minefield_shape(client) -> None:  # type: ignore[no-untyped-def]
    items = (await client.get("/drills/minefield?lang=es&n=10&seed=3")).json()["items"]
    assert len(items) == 10
    traps = [i for i in items if i["isTrap"]]
    assert len(traps) == 6
    for i in items:
        ff = i["falseFriend"]
        assert i["sentence"] == (ff["trapSentence"] if i["isTrap"] else ff["correctSentence"])


async def test_spot_shape(client) -> None:  # type: ignore[no-untyped-def]
    items = (await client.get("/drills/spot?n=4&seed=1")).json()["items"]
    assert len(items) == 4
    for i in items:
        assert i["lang"] in i["options"] and sorted(i["options"]) == ["ca", "es", "it"]
        assert "#" in i["exampleId"] and i["tell"] and "[" not in i["text"]


async def test_scenarios(client) -> None:  # type: ignore[no-untyped-def]
    lst = (await client.get("/scenarios")).json()["items"]
    assert (
        lst[0]["id"] == "es_cafe_morning" and lst[0]["nodeCount"] == 6 and lst[0]["lastRun"] is None
    )
    full = (await client.get("/scenarios/es_cafe_morning")).json()
    assert full["titleEn"] and full["nodes"][0]["choices"][0]["feedbackEn"]
    assert full["keyPhrases"][0]["text"]["es"]
    body = {"lang": "es", "path": ["greet", "food"], "qualities": ["best", "ok", "wrong", "best"],
            "outcome": "partial"}  # fmt: skip
    r = (await client.post("/scenarios/es_cafe_morning/runs", json=body)).json()
    assert r["score"] == 65 and r["id"] > 0  # round(100 * (1 + .6 + 0 + 1) / 4)
    last = (await client.get("/scenarios")).json()["items"][0]["lastRun"]
    assert last["outcome"] == "partial" and last["score"] == 65
    assert (
        await client.post("/scenarios/es_cafe_morning/runs", json=body | {"lang": "it"})
    ).status_code == 422
    assert (await client.post("/scenarios/nope/runs", json=body)).status_code == 404
    assert (await client.get("/scenarios/nope")).status_code == 404


def test_run_score() -> None:
    assert run_score([]) == 0
    assert run_score(["best", "best"]) == 100
    assert run_score(["ok"]) == 60
    assert run_score(["wrong", "ok", "best"]) == 53


async def test_settings_partial_update(client) -> None:  # type: ignore[no-untyped-def]
    s = (await client.get("/settings")).json()
    assert (
        s["focusLang"] == "es"
        and s["dailyNewLimit"] == 15
        and s["knownOrder"] == ["fr", "en", "ar"]
    )
    r = (await client.put("/settings", json={"dailyNewLimit": 30, "theme": "dark"})).json()
    assert r["dailyNewLimit"] == 30 and r["theme"] == "dark" and r["focusLang"] == "es"
    r = (await client.put("/settings", json={"focusLang": "it", "phase": "italy"})).json()
    assert r["focusLang"] == "it" and r["dailyNewLimit"] == 30  # earlier change persisted
    assert (await client.get("/settings")).json() == r
    assert (await client.put("/settings", json={"focusLang": "fr"})).status_code == 422
    assert (await client.put("/settings", json={"dailyNewLimit": 9999})).status_code == 422
    assert (await client.put("/settings", json={"visibleTargets": []})).status_code == 422


async def test_flags(client) -> None:  # type: ignore[no-untyped-def]
    r = await client.post(
        "/flags", json={"targetType": "concept", "targetId": "food.oil", "message": "typo"}
    )
    assert r.status_code == 200 and r.json()["id"] > 0
    g = await client.post(
        "/flags", json={"targetType": "general", "targetId": "app", "message": "general issue"}
    )
    assert g.status_code == 200 and g.json()["id"] > 0
    bad = await client.post("/flags", json={"targetType": "nope", "targetId": "x", "message": "m"})
    assert bad.status_code == 422
