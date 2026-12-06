"""Resolve audio refs to the exact text to speak; arbitrary text is never synthesized."""

from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession

from app.db import models as m


class BadRef(ValueError):
    pass


class RefNotFound(LookupError):
    pass


@dataclass(frozen=True)
class ResolvedAudio:
    ref: str
    text: str
    lang: str
    voice: str = "female"  # female | male


def _article_prefix(article: str | None) -> str:
    if not article:
        return ""
    return article if article.endswith(("'", "’")) else article + " "


async def resolve_ref(session: AsyncSession, ref: str) -> ResolvedAudio:
    parts = ref.split(":")
    kind = parts[0]
    try:
        if kind == "c" and len(parts) == 3:
            return await _concept(session, ref, parts[1], parts[2])
        if kind == "x" and len(parts) == 3:
            row = await session.get(m.ExampleText, (parts[1], parts[2]))
            if row is None:
                raise RefNotFound(ref)
            return ResolvedAudio(ref, row.text, parts[2])
        if kind in ("n", "k") and len(parts) == 4:
            return await _scenario(session, ref, kind, parts[1], parts[2], parts[3])
        if kind == "f" and len(parts) == 3 and parts[2] in ("trap", "correct"):
            ff = await session.get(m.FalseFriend, parts[1])
            if ff is None:
                raise RefNotFound(ref)
            text = ff.trap_sentence if parts[2] == "trap" else ff.correct_sentence
            return ResolvedAudio(ref, text, ff.lang)
    except RefNotFound:
        raise
    raise BadRef(f"malformed audio ref '{ref}'")


async def _concept(session: AsyncSession, ref: str, cid: str, lang: str) -> ResolvedAudio:
    form = await session.get(m.Form, (cid, lang))
    concept = await session.get(m.Concept, cid)
    if form is None or concept is None:
        raise RefNotFound(ref)
    text = form.lemma
    if concept.pos == "noun":
        text = _article_prefix(form.article) + form.lemma
    return ResolvedAudio(ref, text, lang)


async def _scenario(
    session: AsyncSession, ref: str, kind: str, sid: str, key: str, lang: str
) -> ResolvedAudio:
    row = await session.get(m.Scenario, sid)
    if row is None or lang not in row.langs:
        raise RefNotFound(ref)
    doc = row.document
    npc = row.npc_voice
    other = "male" if npc == "female" else "female"
    if kind == "n":
        node = next((n for n in doc["nodes"] if n["id"] == key), None)
        if node is None:
            raise RefNotFound(ref)
        return ResolvedAudio(
            ref, node["text"][lang], lang, npc if node["speaker"] == "npc" else other
        )
    try:
        phrase = doc["key_phrases"][int(key)]
    except (ValueError, IndexError) as exc:
        raise RefNotFound(ref) from exc
    return ResolvedAudio(ref, phrase["text"][lang], lang, npc)
