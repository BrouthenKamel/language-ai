"""Deterministic scenario <-> concept matching by lemma (whole word / phrase, accent-folded)."""

from __future__ import annotations

import re
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import models as m
from app.services.textutil import fold, strip_article

MAX_CONCEPTS = 30
_WORD = re.compile(r"[^\W_]+(?:['’·-][^\W_]+)*", re.UNICODE)


def padded(text: str) -> str:
    """Folded text as ' w1 w2 ... ' so phrases can be found with a plain substring test."""
    return " " + " ".join(_WORD.findall(fold(text))) + " "


def lemma_keys(lemma: str, alt: list[str]) -> set[str]:
    out = set()
    for w in [lemma, *alt]:
        key = " ".join(_WORD.findall(strip_article(fold(w))))
        if len(key) >= 2:
            out.add(key)
    return out


async def lemma_index(
    session: AsyncSession, langs: list[str] | None = None
) -> list[tuple[str, int, str, set[str]]]:
    """(concept_id, freq, lang, keys) for every target form."""
    q = (
        select(m.Form.concept_id, m.Concept.freq, m.Form.lang, m.Form.lemma, m.Form.alt)
        .join(m.Concept, m.Concept.id == m.Form.concept_id)
        .where(m.Form.lang.in_(langs or ["es", "ca", "it"]))
    )
    return [
        (cid, freq, lang, lemma_keys(lemma, list(alt or [])))
        for cid, freq, lang, lemma, alt in (await session.execute(q)).all()
    ]


def _kp_texts(doc: dict[str, Any], lang: str) -> list[str]:
    return [k["text"].get(lang, "") for k in doc.get("key_phrases", [])]


def _node_texts(doc: dict[str, Any], lang: str) -> list[str]:
    out = []
    for n in doc.get("nodes", []):
        out.append(n.get("text", {}).get(lang, ""))
        out += [c.get("text", {}).get(lang, "") for c in n.get("choices", [])]
    return out


def match_ids(
    doc: dict[str, Any], index: list[tuple[str, int, str, set[str]]]
) -> tuple[list[str], list[str]]:
    """(all matches, key-phrase matches): key-phrase hits first, then by freq desc, then id."""
    langs = set(doc.get("langs", []))
    kp_blob = {lang: padded(" . ".join(_kp_texts(doc, lang))) for lang in langs}
    node_blob = {lang: padded(" . ".join(_node_texts(doc, lang))) for lang in langs}
    hits: dict[str, tuple[int, int]] = {}
    for cid, freq, lang, keys in index:
        if lang not in langs:
            continue
        in_kp = any(f" {k} " in kp_blob[lang] for k in keys)
        if in_kp or any(f" {k} " in node_blob[lang] for k in keys):
            cand = (0 if in_kp else 1, -freq)
            if cid not in hits or cand < hits[cid]:
                hits[cid] = cand
    ranked = sorted(hits.items(), key=lambda kv: (kv[1], kv[0]))
    key_ids = [cid for cid, (tier, _) in ranked if tier == 0]
    return [cid for cid, _ in ranked][:MAX_CONCEPTS], key_ids[:MAX_CONCEPTS]


def concept_in_scenario(doc: dict[str, Any], keys_by_lang: dict[str, set[str]]) -> bool:
    for lang in doc.get("langs", []):
        keys = keys_by_lang.get(lang)
        if keys:
            blob = padded(" . ".join(_kp_texts(doc, lang) + _node_texts(doc, lang)))
            if any(f" {k} " in blob for k in keys):
                return True
    return False
