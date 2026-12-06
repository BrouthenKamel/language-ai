from __future__ import annotations

import json

import httpx
from sqlalchemy import select

from app.db import models as m
from app.services.tts import ElevenLabsProvider, audio_hash, rel_path

OIL = "c:food.oil:es"


async def test_miss_generate_then_hit(client, provider, session) -> None:  # type: ignore[no-untyped-def]
    r = (await client.get(f"/audio?ref={OIL}")).json()
    assert r == {
        "url": None,
        "text": "el aceite",
        "lang": "es",
        "cached": False,
        "reason": "not_cached",
    }
    assert provider.calls == []

    r = (await client.get(f"/audio?ref={OIL}&generate=true")).json()
    h = audio_hash("el aceite", "es", "UOIqAnmS11Reiei1Ytkc", "eleven_flash_v2_5")
    assert r["url"] == f"/media/{rel_path(h)}" and r["cached"] is False
    assert len(provider.calls) == 1
    assert provider.calls[0][1:] == ("es", "UOIqAnmS11Reiei1Ytkc", "eleven_flash_v2_5")

    r = (await client.get(f"/audio?ref={OIL}&generate=true")).json()
    assert r["cached"] is True and len(provider.calls) == 1
    assert (await client.get(f"/audio?ref={OIL}")).json()["cached"] is True
    asset = (await session.execute(select(m.AudioAsset))).scalars().one()
    assert asset.chars == 9
    assert (await client.get("/meta")).json()["tts"]["usedThisMonth"] == 9


async def test_budget_refusal(client, provider) -> None:  # type: ignore[no-untyped-def]
    refs = ["x:food.oil%230:es", "f:es_embarazada:trap", "f:es_embarazada:correct",
            "f:es_constipado:trap", "f:es_constipado:correct"]  # fmt: skip
    results = [(await client.get(f"/audio?ref={r}&generate=true")).json() for r in refs]
    ok = [r for r in results if r["url"]]
    refused = [r for r in results if r["reason"] == "budget"]
    assert ok and refused  # the 100-char budget cannot cover all five sentences
    assert all(r["url"] is None and r["cached"] is False for r in refused)
    used = (await client.get("/meta")).json()["tts"]["usedThisMonth"]
    assert used == sum(len(r["text"]) for r in ok) <= 100
    assert len(provider.calls) == len(ok)  # refused requests never reach the provider
    # already cached audio is still served; a refused ref stays refused
    assert (await client.get(f"/audio?ref={refs[0]}&generate=true")).json()["cached"] is True
    again = (await client.get(f"/audio?ref={refs[-1]}&generate=true")).json()
    assert again["reason"] == "budget"


async def test_provider_error_refunds(client, provider) -> None:  # type: ignore[no-untyped-def]
    provider.fail = True
    r = (await client.get(f"/audio?ref={OIL}&generate=true")).json()
    assert r["reason"] == "error" and r["url"] is None
    assert (await client.get("/meta")).json()["tts"]["usedThisMonth"] == 0


async def test_provider_quota_exhausted_is_reported(client, provider) -> None:  # type: ignore[no-untyped-def]
    req = httpx.Request("POST", "https://api.elevenlabs.io/v1/text-to-speech/x")
    provider.exc = httpx.HTTPStatusError(
        "quota", request=req, response=httpx.Response(401, request=req)
    )
    r = (await client.get(f"/audio?ref={OIL}&generate=true")).json()
    assert r["reason"] == "quota" and r["url"] is None
    assert (await client.get("/meta")).json()["tts"]["usedThisMonth"] == 0


async def test_known_langs_and_bad_refs(client, provider) -> None:  # type: ignore[no-untyped-def]
    r = (await client.get("/audio?ref=c:food.oil:fr&generate=true")).json()
    assert r["reason"] == "disabled" and r["url"] is None and r["text"] == "l'huile"
    assert provider.calls == []
    assert (await client.get("/audio?ref=c:nope.x:es")).status_code == 404
    assert (await client.get("/audio?ref=zzz")).status_code == 422


async def test_scenario_and_catalan_refs(client, provider) -> None:  # type: ignore[no-untyped-def]
    r = (await client.get("/audio?ref=n:es_cafe_morning:greet:es&generate=true")).json()
    assert r["text"] == "¡Buenos días! ¿Qué te pongo?"
    assert provider.calls[0][2] == "t9LRTh3y1ioN00e9wsNh"  # male npc voice
    await client.get("/audio?ref=n:es_cafe_morning:pay:es&generate=true")
    assert provider.calls[1][2] == "UOIqAnmS11Reiei1Ytkc"  # narrator uses the other gender
    r = (await client.get("/audio?ref=k:es_cafe_morning:0:es&generate=true")).json()
    assert r["text"] == "¿Me pones un café con leche?"
    await client.get("/audio?ref=c:food.milk:ca&generate=true")
    assert provider.calls[-1][1:] == ("ca", "22wGiua3VrViwSfoX1vU", "eleven_v4_turbo")


async def test_elevenlabs_request_shape() -> None:
    seen: dict = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["url"] = str(request.url)
        seen["key"] = request.headers["xi-api-key"]
        seen["body"] = json.loads(request.content)
        return httpx.Response(200, content=b"mp3")

    p = ElevenLabsProvider("k", transport=httpx.MockTransport(handler))
    assert await p.synthesize("hola", "es", "VOICE", "eleven_flash_v2_5") == b"mp3"
    assert (
        seen["url"]
        == "https://api.elevenlabs.io/v1/text-to-speech/VOICE?output_format=mp3_44100_64"
    )
    assert seen["key"] == "k"
    assert seen["body"] == {"text": "hola", "model_id": "eleven_flash_v2_5", "language_code": "es"}
    await p.aclose()
