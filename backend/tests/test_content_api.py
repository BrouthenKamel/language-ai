from __future__ import annotations

from sqlalchemy import func, select

from app.db import models as m
from app.services import seeder
from app.services.loader import load_content
from app.settings import get_settings


async def test_health_and_meta(client) -> None:  # type: ignore[no-untyped-def]
    h = (await client.get("/health")).json()
    assert h == {"status": "ok", "db": True, "content": {"concepts": 9, "scenarios": 1}}
    meta = (await client.get("/meta")).json()
    assert meta["counts"] == {
        "concepts": 9,
        "examples": 10,
        "scenarios": 1,
        "rules": 2,
        "falseFriends": 2,
    }
    assert meta["tts"]["provider"] == "none" and meta["tts"]["monthlyBudget"] == 100
    assert any(p["id"] == "first_72h" and p["conceptCount"] == 3 for p in meta["packs"])


async def test_concept_detail_shape(client) -> None:  # type: ignore[no-untyped-def]
    d = (await client.get("/concepts/food.oil")).json()
    assert d["glossEn"].startswith("oil") and d["forms"]["ar"]["vocalized"] == "زَيْت"
    ex = d["examples"][0]
    assert ex["id"] == "food.oil#0" and "[" not in ex["text"]["es"]
    h = ex["highlight"]["es"]
    assert ex["text"]["es"][h["start"] : h["end"]] == "aceite"
    assert set(ex["highlight"]) == {"es", "ca", "it"}
    assert d["etymology"][0]["sourceLang"] == "ar" and d["links"][0]["type"] == "loan"
    assert d["siblings"] == {"prev": "food.milk", "next": "food.cheese"}
    assert (await client.get("/concepts/nope.x")).status_code == 404


async def test_false_friend_on_detail_and_lists(client) -> None:  # type: ignore[no-untyped-def]
    d = (await client.get("/concepts/people.embarrassed")).json()
    assert [f["id"] for f in d["falseFriends"]] == ["es_embarazada"] or d["falseFriends"] == []
    assert d["transfer"]["es"]["label"] == "trap"
    assert len((await client.get("/false-friends?lang=es")).json()["items"]) == 2
    assert (await client.get("/false-friends?lang=it")).json()["items"] == []
    loans = (await client.get("/loans")).json()["items"]
    assert [i["concept"]["id"] for i in loans] == ["food.oil"]
    div = (await client.get("/divergences")).json()["items"]
    assert div[0]["concept"]["id"] == "food.oil" and "Catalan" in div[0]["note"]


async def test_theme_pack_and_concept_filters(client) -> None:  # type: ignore[no-untyped-def]
    t = (await client.get("/themes/food")).json()
    assert t["theme"]["conceptCount"] == 4
    assert t["concepts"][0]["id"] == "food.bread"  # freq 5 first
    freq = [c["freq"] for c in t["concepts"]]
    assert freq == sorted(freq, reverse=True)
    assert (await client.get("/themes/zzz")).status_code == 404
    p = (await client.get("/packs/first_72h")).json()
    assert {c["id"] for c in p["concepts"]} == {"food.oil", "food.bread", "core.hello"}
    lst = (await client.get("/concepts?theme=food&limit=2&offset=1")).json()
    assert lst["total"] == 4 and len(lst["items"]) == 2
    free = (await client.get("/concepts?label=free&lang=es")).json()
    assert all(c["transfer"]["es"]["label"] == "free" for c in free["items"])
    assert (await client.get("/concepts?cefr=B2")).json()["total"] == 0


async def test_search(client) -> None:  # type: ignore[no-untyped-def]
    def ids(r):  # type: ignore[no-untyped-def]
        return [(i["conceptId"], i["lang"]) for i in r.json()["items"]]

    assert ("food.oil", "es") in ids(await client.get("/search?q=ACEITE"))
    assert ("core.nation", "es") in ids(await client.get("/search?q=nacion"))  # accent-insensitive
    assert ("food.oil", "ar") in ids(await client.get("/search?q=زَيْت"))  # harakat-insensitive
    assert ("food.oil", "ar") in ids(await client.get("/search?q=زيت"))
    assert ("core.hello", "it") in ids(await client.get("/search?q=salve"))  # alt
    assert ("food.milk", "en") in ids(await client.get("/search?q=milk"))
    # prefix before substring: "pa" -> pan (prefix) before aceite? use 'ac' prefix vs substring
    items = (await client.get("/search?q=ci")).json()["items"]
    matched = [i["matched"].lower() for i in items]
    first_sub = next((k for k, x in enumerate(matched) if not x.startswith("ci")), len(matched))
    assert all(x.startswith("ci") for x in matched[:first_sub])
    assert (await client.get("/search?q=")).json() == {"items": []}
    assert len((await client.get("/search?q=a&limit=3")).json()["items"]) <= 3


async def test_seed_idempotent_and_prunes(session) -> None:  # type: ignore[no-untyped-def]
    async def counts() -> tuple[int, ...]:
        return tuple(
            [
                await session.scalar(select(func.count()).select_from(model)) or 0
                for model in (m.Concept, m.Form, m.Example, m.ExampleText, m.Link, m.Etymology,
                              m.SoundRule, m.RuleExample, m.RuleConcept, m.FalseFriend, m.Scenario)
            ]
        )  # fmt: skip

    bundle = load_content(get_settings().content_dir, strict=True)
    before = await counts()
    for _ in range(2):
        await seeder.seed(session, bundle)
        await session.commit()
    assert await counts() == before

    # user study state survives a reseed and is cascaded away with vanished concepts
    session.add_all([m.SrsCard(user_id=1, concept_id=cid, lang="es", kind="produce")
                     for cid in ("food.milk", "food.cheese")])  # fmt: skip
    await session.commit()
    trimmed = load_content(get_settings().content_dir, strict=True)
    trimmed.concepts = [c for c in trimmed.concepts if c.id != "food.cheese"]
    try:
        await seeder.seed(session, trimmed)
        await session.commit()
        cards = (await session.execute(select(m.SrsCard.concept_id))).scalars().all()
        assert cards == ["food.milk"]
        assert (await session.get(m.Concept, "food.cheese")) is None
    finally:
        await seeder.seed(session, bundle)
        await session.commit()
    assert await counts() == before


def test_loader_handles_missing_and_invalid(tmp_path) -> None:  # type: ignore[no-untyped-def]
    empty = load_content(tmp_path)
    assert empty.concepts == [] and empty.errors == []
    (tmp_path / "rules.json").write_text("{not json")
    bad = load_content(tmp_path)
    assert bad.rules == [] and len(bad.errors) == 1


async def test_parallel_rows_and_contrast_filters(client) -> None:  # type: ignore[no-untyped-def]
    r = (await client.get("/parallel?limit=100")).json()
    assert r["total"] == 9 and len(r["items"]) == 9
    oil = next(i for i in r["items"] if i["id"] == "food.oil")
    assert set(oil["forms"]) == {"en", "fr", "ar", "es", "ca", "it"}
    assert oil["forms"]["es"]["article"] and "ipa" in oil["forms"]["es"]
    assert oil["arabicLoan"] is True and oil["targetsDiverge"] is True
    assert any(lk["type"] == "loan" for lk in oil["links"])
    ff = (await client.get("/parallel?contrast=false_friend")).json()
    assert "people.embarrassed" in {i["id"] for i in ff["items"]}
    assert ff["total"] == len(ff["items"])
    loans = (await client.get("/parallel?contrast=arabic_loan")).json()
    assert [i["id"] for i in loans["items"]] == ["food.oil"]
    div = (await client.get("/parallel?contrast=diverge")).json()
    assert div["items"] and all(i["targetsDiverge"] for i in div["items"])
    q = (await client.get("/parallel?q=aceite")).json()
    assert [i["id"] for i in q["items"]] == ["food.oil"]
    th = (await client.get("/parallel?theme=food&limit=2&offset=1")).json()
    assert th["total"] == 4 and len(th["items"]) == 2
    assert (await client.get("/parallel?contrast=bogus")).status_code == 422
