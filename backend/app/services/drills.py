"""Drill generation from content (no LLM). Deterministic for a given ``seed``."""

from __future__ import annotations

import random
import re
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db import models as m
from app.schemas import drills as ds
from app.schemas.common import TARGETS
from app.services import views
from app.services.textutil import fold

OPTION_COUNT = 4
TRAP_SHARE = 0.6

# (regex on lowercased text, explanation) in priority order, per language
TELLS: dict[str, list[tuple[str, str]]] = {
    "es": [
        (r"[¿¡]", "Opening ¿ / ¡ marks exist only in Spanish."),
        (r"ñ", "The letter ñ is Spanish (Catalan writes ny, Italian gn)."),
        (r"\w+ción\b", "The ending -ción is Spanish (Catalan -ció, Italian -zione)."),
        (
            r"\b(los|las)\b",
            "Plural articles los / las are Spanish (Catalan els / les, Italian i / gli / le).",
        ),
        (r"\w+(dad)\b", "The ending -dad is Spanish (Catalan -tat, Italian -tà)."),
        (
            r"\b(muy|pero|también|vale)\b",
            "Muy / pero / también are Spanish (Catalan molt / però / també).",
        ),
        (r"\b(el|un|una)\b", "The article el / una with no apostrophe elision points to Spanish."),
    ],
    "ca": [
        (r"\w*l·l\w*", "The punt volat l·l is only Catalan."),
        (r"ny", "The digraph ny is Catalan (Spanish ñ, Italian gn)."),
        (r"\w+ció\b", "The ending -ció is Catalan (Spanish -ción, Italian -zione)."),
        (r"\b(els|les)\b", "Plural articles els / les are Catalan."),
        (r"\b(molt|però|també|doncs|gràcies)\b", "Molt / però / també are Catalan."),
        (r"[çà]|\b\w+[aeiou]?ix\b", "Ç, à and final -ix are typically Catalan."),
        (r"\b(l'|d')", "Elided l' / d' plus final consonants is typical of Catalan."),
        (r"\b\w+(r|t|s)\b", "Catalan drops final vowels: many words end in a consonant."),
    ],
    "it": [
        (r"\w+zione\b", "The ending -zione is Italian (Spanish -ción, Catalan -ció)."),
        (r"\b(gli|dello|degli)\b", "Gli / dello / degli exist only in Italian."),
        (r"gn", "The digraph gn is Italian (Spanish ñ, Catalan ny)."),
        (r"\b(il|lo|i)\b", "The articles il / lo / i are Italian."),
        (r"\w+(ghe|ghi|chi|che)\b", "Final -che / -chi / -ghi plurals are Italian."),
        (r"\w+\b", "Words ending in a vowel with double consonants (-tt-, -zz-) sound Italian."),
    ],
}


def tell_for(lang: str, text: str) -> str:
    low = text.lower()
    for pattern, hint in TELLS[lang]:
        if re.search(pattern, low):
            return hint
    return "Listen to the vowels and endings: no single giveaway here."


@dataclass(frozen=True)
class _Cand:
    rule: m.SoundRule
    source: str
    answer: str
    gloss: str
    concept_id: str | None


async def decoder(
    session: AsyncSession, lang: str, n: int, seed: int | None
) -> list[ds.DecoderItem]:
    rng = random.Random(seed)
    rules = (
        (
            await session.execute(
                select(m.SoundRule)
                .where(m.SoundRule.to_lang == lang)
                .options(selectinload(m.SoundRule.examples))
                .order_by(m.SoundRule.id)
            )
        )
        .scalars()
        .all()
    )
    by_id = {r.id: r for r in rules}
    cands: list[_Cand] = [
        _Cand(r, ex.source, ex.target, ex.gloss_en, None)
        for r in rules
        for ex in r.examples
        if not ex.exception
    ]
    if rules:
        src, dst = (
            m.Form.__table__.alias("src"),  # type: ignore[attr-defined]
            m.Form.__table__.alias("dst"),  # type: ignore[attr-defined]
        )
        rows = await session.execute(
            select(
                m.RuleConcept.rule_id,
                m.RuleConcept.concept_id,
                src.c.lemma,
                dst.c.lemma,
                m.Concept.gloss_en,
            )
            .join(m.SoundRule, m.SoundRule.id == m.RuleConcept.rule_id)
            .join(m.Concept, m.Concept.id == m.RuleConcept.concept_id)
            .join(src, (src.c.concept_id == m.Concept.id) & (src.c.lang == m.SoundRule.from_lang))
            .join(dst, (dst.c.concept_id == m.Concept.id) & (dst.c.lang == lang))
            .where(m.RuleConcept.rule_id.in_(list(by_id)))
            .order_by(m.RuleConcept.rule_id, m.RuleConcept.concept_id)
        )
        cands += [_Cand(by_id[rid], s, d, g, cid) for rid, cid, s, d, g in rows.all()]
    if not cands:
        return []
    chosen = rng.sample(cands, min(n, len(cands)))

    lemmas = list(
        (
            await session.execute(
                select(m.Form.lemma).where(m.Form.lang == lang).order_by(m.Form.concept_id)
            )
        )
        .scalars()
        .all()
    )
    sibling_rows = (
        await session.execute(
            select(m.Form.concept_id, m.Form.lemma)
            .where(
                m.Form.concept_id.in_({c.concept_id for c in chosen if c.concept_id}),
                m.Form.lang.in_([t for t in TARGETS if t != lang]),
            )
            .order_by(m.Form.concept_id, m.Form.lang)
        )
    ).all()
    siblings: dict[str, list[str]] = {}
    for cid, lemma in sibling_rows:
        siblings.setdefault(cid, []).append(lemma)

    items = []
    for c in chosen:
        taken = {fold(c.answer)}
        distractors: list[str] = []

        def offer(word: str, taken: set[str] = taken, out: list[str] = distractors) -> None:
            if word and fold(word) not in taken and len(out) < OPTION_COUNT - 2:
                taken.add(fold(word))
                out.append(word)

        for other in rules:
            if other.id != c.rule.id and other.from_lang == c.rule.from_lang:
                offer(re.sub(other.pattern, other.replacement, c.source.lower()))
        for lemma in siblings.get(c.concept_id or "", []):
            offer(lemma)
        options = [c.answer, *distractors]
        pool = [lem for lem in lemmas if fold(lem) not in {fold(o) for o in options}]
        while len(options) < OPTION_COUNT and pool:
            pick = rng.choice(pool)
            options.append(pick)
            pool = [lem for lem in pool if fold(lem) != fold(pick)]
        rng.shuffle(options)
        items.append(
            ds.DecoderItem(
                rule_id=c.rule.id, rule_title=c.rule.title, explanation_md=c.rule.explanation_md,
                from_lang=c.rule.from_lang, source=c.source, gloss_en=c.gloss,  # type: ignore[arg-type]
                answer=c.answer, options=options,
            )
        )  # fmt: skip
    return items


async def minefield(
    session: AsyncSession, lang: str, n: int, seed: int | None
) -> list[ds.MinefieldItem]:
    rng = random.Random(seed)
    rows = (
        (
            await session.execute(
                select(m.FalseFriend).where(m.FalseFriend.lang == lang).order_by(m.FalseFriend.id)
            )
        )
        .scalars()
        .all()
    )
    if not rows:
        return []
    picks = rng.sample(rows, n) if n <= len(rows) else [rng.choice(rows) for _ in range(n)]
    traps = round(n * TRAP_SHARE)
    flags = [True] * traps + [False] * (n - traps)
    rng.shuffle(flags)
    return [
        ds.MinefieldItem(
            false_friend=views.false_friend_out(ff),
            sentence=ff.trap_sentence if is_trap else ff.correct_sentence,
            is_trap=is_trap,
        )
        for ff, is_trap in zip(picks, flags, strict=True)
    ]


async def spot(session: AsyncSession, n: int, seed: int | None) -> list[ds.SpotItem]:
    rng = random.Random(seed)
    example_ids = list(
        (await session.execute(select(m.Example.id).order_by(m.Example.id))).scalars().all()
    )
    if not example_ids:
        return []
    picked = rng.sample(example_ids, min(n, len(example_ids)))
    langs = [rng.choice(TARGETS) for _ in picked]
    rows = (
        await session.execute(
            select(m.ExampleText, m.Example.concept_id)
            .join(m.Example, m.Example.id == m.ExampleText.example_id)
            .where(m.ExampleText.example_id.in_(picked), m.ExampleText.lang.in_(TARGETS))
        )
    ).all()
    texts = {(t.example_id, t.lang): (t.text, cid) for t, cid in rows}
    items = []
    for ex_id, lang in zip(picked, langs, strict=True):
        if (ex_id, lang) not in texts:
            continue
        text, cid = texts[(ex_id, lang)]
        options = list(TARGETS)
        rng.shuffle(options)
        items.append(
            ds.SpotItem(
                example_id=ex_id, concept_id=cid, lang=lang, text=text,
                options=options, tell=tell_for(lang, text),
            )
        )  # fmt: skip
    return items
