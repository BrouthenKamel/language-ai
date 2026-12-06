"""Drill generation from content (no LLM). Deterministic for a given ``seed``."""

from __future__ import annotations

import random
import re
from dataclasses import dataclass

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db import models as m
from app.schemas import drills as ds
from app.schemas.common import TARGETS
from app.services import views
from app.services.grading import with_article
from app.services.textutil import fold, strip_accents

OPTION_COUNT = 4
USER_ID = 1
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
    return tell_with_span(lang, text)[0]


def tell_with_span(lang: str, text: str) -> tuple[str, tuple[int, int] | None]:
    """The hint plus the character range of ``text`` that triggered it (if any)."""
    low = text.lower()
    for pattern, hint in TELLS[lang]:
        hit = re.search(pattern, low)
        if hit:
            return hint, (hit.start(), hit.end()) if len(low) == len(text) else None
    return "Listen to the vowels and endings: no single giveaway here.", None


@dataclass(frozen=True)
class _Cand:
    rule: m.SoundRule
    source: str
    answer: str
    gloss: str
    concept_id: str | None


BLOCK_MAX = 4
VOWELS = "aeiou"
ACCENTED = {"a": "á", "e": "é", "i": "í", "o": "ó", "u": "ú"}
HALF_KINDS = ("accent", "half_rule", "wrong_rule")


def block_sizes(n: int) -> list[int]:
    """Split n items into blocks of 3-4 (10 -> 4, 3, 3); tiny n gives one block."""
    blocks = max(1, -(-n // BLOCK_MAX))
    base, rem = divmod(n, blocks)
    return [base + 1] * rem + [base] * (blocks - rem)


def common_stem(a: str, b: str) -> int:
    """Length of the shared prefix, ignoring case and accents."""
    i = 0
    while i < min(len(a), len(b)) and strip_accents(a[i].lower()) == strip_accents(b[i].lower()):
        i += 1
    return i


def _length_ok(word: str, answer: str) -> bool:
    return abs(len(word) - len(answer)) <= max(3, round(0.3 * len(answer)))


def _vowel_swaps(answer: str, start: int) -> list[str]:
    """Same word with one vowel replaced, from the end of the word backwards."""
    out = []
    low = answer.lower()
    for pos in range(len(low) - 1, max(start, 0) - 1, -1):
        ch = strip_accents(low[pos])
        if ch in VOWELS:
            for alt in VOWELS:
                if alt != ch:
                    out.append(low[:pos] + alt + low[pos + 1 :])
    return out


def _accent_variants(answer: str) -> list[str]:
    low = answer.lower()
    plain = strip_accents(low)
    out = []
    if plain != low:
        out.append(plain)  # accent missing
    else:
        for pos in range(len(low) - 2, -1, -1):  # accent on the wrong vowel
            if low[pos] in ACCENTED:
                out.append(low[:pos] + ACCENTED[low[pos]] + low[pos + 1 :])
                break
    return out


def make_distractors(
    c: _Cand, siblings: list[str], other_rules: list[tuple[str, str]], rng: random.Random
) -> list[tuple[str, str]]:
    """Three (text, kind) distractors for one decoder item, all about the same source word."""
    answer = c.answer
    taken = {answer.casefold()}

    def fresh(word: str) -> bool:
        return bool(word) and word.casefold() not in taken

    def take(word: str, kind: str, out: list[tuple[str, str]]) -> None:
        if fresh(word):
            taken.add(word.casefold())
            out.append((word, kind))

    src_low = c.source.lower()
    stem = common_stem(src_low, answer)
    pools: dict[str, list[str]] = {k: [] for k in ("sibling", *HALF_KINDS, "unchanged")}
    pools["sibling"] = list(siblings)
    pools["accent"] = [w for w in _accent_variants(answer) if _length_ok(w, answer)]
    for pattern, replacement in other_rules:
        wrong = re.sub(pattern, replacement, src_low)
        if wrong != src_low and _length_ok(wrong, answer):
            pools["wrong_rule"].append(wrong)
    pools["half_rule"] = [
        w for w in [*_vowel_swaps(answer, stem), *_vowel_swaps(answer, 0)] if _length_ok(w, answer)
    ]
    if src_low != answer.lower():
        pools["unchanged"] = [src_low]

    out: list[tuple[str, str]] = []
    for w in pools["sibling"]:
        if not out:
            take(w, "sibling", out)
    half = [(k, w) for k in HALF_KINDS for w in pools[k][:2]]
    rng.shuffle(half)
    for kind, w in half:
        if len(out) < 2:
            take(w, kind, out)
    for w in pools["unchanged"]:
        if len(out) < 3:
            take(w, "unchanged", out)
    rest = [(k, w) for k in ("sibling", *HALF_KINDS) for w in pools[k]]
    for kind, w in rest:
        if len(out) < OPTION_COUNT - 1:
            take(w, kind, out)
    return out


async def _unlock_counts(session: AsyncSession, rule_ids: list[str], lang: str) -> dict[str, int]:
    if not rule_ids:
        return {}
    carded = select(m.SrsCard.concept_id).where(
        m.SrsCard.user_id == USER_ID, m.SrsCard.lang == lang
    )
    known = select(m.TriageDecision.concept_id).where(
        m.TriageDecision.user_id == USER_ID,
        m.TriageDecision.lang == lang,
        m.TriageDecision.verdict == "known",
    )
    rows = await session.execute(
        select(m.RuleConcept.rule_id, func.count())
        .where(
            m.RuleConcept.rule_id.in_(rule_ids),
            m.RuleConcept.concept_id.not_in(carded),
            m.RuleConcept.concept_id.not_in(known),
        )
        .group_by(m.RuleConcept.rule_id)
    )
    return dict(rows.all())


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
    # drop items whose rewrite is a no-op or that repeat the same source word within a rule
    seen: set[tuple[str, str]] = set()
    uniq: list[_Cand] = []
    for c in cands:
        key = (c.rule.id, fold(c.source))
        if key in seen or (
            fold(c.source) == fold(c.answer) and c.source.lower() == c.answer.lower()
        ):
            continue
        seen.add(key)
        uniq.append(c)
    if not uniq:
        return []

    # blocks of 3-4 items on the same rule (so "three right in a row on one rule" can happen)
    pool: dict[str, list[_Cand]] = {}
    for c in uniq:
        pool.setdefault(c.rule.id, []).append(c)
    sizes = block_sizes(min(n, len(uniq)))
    order = list(pool)
    rng.shuffle(order)
    blocks: list[list[_Cand]] = []
    for size in sizes:
        usable = [rid for rid in order if rid in pool and len(pool[rid]) >= size]
        rid = usable[0] if usable else max(pool, key=lambda r: (len(pool[r]), r), default=None)
        if rid is None:
            break
        members = pool.pop(rid)
        blocks.append(rng.sample(members, min(size, len(members))))
    chosen = [(bi, pos, len(b), c) for bi, b in enumerate(blocks) for pos, c in enumerate(b)]

    # concept lookup for example items (to find their sibling forms)
    wanted = {(c.rule.from_lang, c.source.lower()) for _, _, _, c in chosen if not c.concept_id}
    concept_of: dict[tuple[str, str], str] = {}
    if wanted:
        for cid, fl, lemma in (
            await session.execute(
                select(m.Form.concept_id, m.Form.lang, m.Form.lemma)
                .where(
                    func.lower(m.Form.lemma).in_({w for _, w in wanted}),
                    m.Form.lang.in_({fl for fl, _ in wanted}),
                )
                .order_by(m.Form.concept_id)
            )
        ).all():
            concept_of.setdefault((fl, lemma.lower()), cid)
    cid_of = {
        id(c): c.concept_id or concept_of.get((c.rule.from_lang, c.source.lower()))
        for _, _, _, c in chosen
    }
    sib_rows = (
        await session.execute(
            select(m.Form.concept_id, m.Form.lemma)
            .where(
                m.Form.concept_id.in_({v for v in cid_of.values() if v}),
                m.Form.lang.in_([t for t in TARGETS if t != lang]),
            )
            .order_by(m.Form.concept_id, m.Form.lang)
        )
    ).all()
    siblings: dict[str, list[str]] = {}
    for cid, lemma in sib_rows:
        siblings.setdefault(cid, []).append(lemma)
    all_rules = (
        (await session.execute(select(m.SoundRule).order_by(m.SoundRule.id))).scalars().all()
    )
    unlock = await _unlock_counts(session, list({c.rule.id for _, _, _, c in chosen}), lang)

    items = []
    for bi, pos, size, c in chosen:
        cid = cid_of[id(c)] or ""
        sibs = [x for x in siblings.get(cid or "", []) if x.casefold() != c.answer.casefold()]
        others = [
            (o.pattern, o.replacement)
            for o in all_rules
            if o.id != c.rule.id and o.from_lang == c.rule.from_lang
        ]
        dis = make_distractors(c, sibs, others, rng)
        options = [(c.answer, "answer"), *dis]
        rng.shuffle(options)
        i = common_stem(c.source, c.answer)
        items.append(
            ds.DecoderItem(
                rule_id=c.rule.id, rule_title=c.rule.title, explanation_md=c.rule.explanation_md,
                from_lang=c.rule.from_lang, source=c.source, gloss_en=c.gloss,  # type: ignore[arg-type]
                answer=c.answer, options=[o for o, _ in options],
                option_kinds=[k for _, k in options],  # type: ignore[misc]
                unlock_count=unlock.get(c.rule.id, 0),
                block=ds.RuleBlock(index=bi, position=pos, size=size),
                split=ds.StemSplit(
                    source_stem=c.source[:i], source_tail=c.source[i:],
                    answer_stem=c.answer[:i], answer_tail=c.answer[i:],
                ),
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
        tell, span = tell_with_span(lang, text)
        items.append(
            ds.SpotItem(
                example_id=ex_id, concept_id=cid, lang=lang, text=text,
                options=options, tell=tell,
                tell_span=ds.Span(start=span[0], end=span[1]) if span else None,
            )
        )  # fmt: skip
    return items


async def contrast(session: AsyncSession, lang: str, n: int, seed: int | None) -> ds.ContrastList:
    """Which of two sibling forms is ``lang``? Interference pairs first, then divergent links."""
    rng = random.Random(seed)
    r, c = m.SrsReview, m.SrsCard
    mixes = (
        await session.execute(
            select(c.concept_id, r.interference_lang, func.count())
            .join(c, c.id == r.card_id)
            .where(r.user_id == USER_ID, c.lang == lang, r.interference_lang.is_not(None))
            .group_by(c.concept_id, r.interference_lang)
            .order_by(func.count().desc(), c.concept_id)
        )
    ).all()
    if not mixes:
        return ds.ContrastList(unlocked=False, items=[])
    pairs: list[tuple[str, str, str]] = [(cid, str(g), "interference") for cid, g, _ in mixes]
    seen = {cid for cid, _, _ in pairs}
    studied_themes = (
        select(m.Concept.theme_id)
        .join(c, c.concept_id == m.Concept.id)
        .where(c.user_id == USER_ID, c.lang == lang)
    )
    links = (
        await session.execute(
            select(m.Link.concept_id, m.Link.a, m.Link.b)
            .join(m.Concept, m.Concept.id == m.Link.concept_id)
            .where(m.Link.type == "divergent", m.Concept.theme_id.in_(studied_themes))
            .order_by(m.Link.concept_id, m.Link.position)
        )
    ).all()
    extra = []
    for cid, a, b in links:
        if cid in seen or lang not in (a, b):
            continue
        other = b if a == lang else a
        if other in TARGETS:
            seen.add(cid)
            extra.append((cid, other, "divergent"))
    rng.shuffle(extra)
    chosen = (pairs + extra)[:n]
    ids = [cid for cid, _, _ in chosen]
    forms = {
        (f.concept_id, f.lang): f
        for f in (await session.execute(select(m.Form).where(m.Form.concept_id.in_(ids)))).scalars()
    }
    concepts = {
        x.id: x
        for x in (await session.execute(select(m.Concept).where(m.Concept.id.in_(ids)))).scalars()
    }
    notes: dict[tuple[str, str], str] = {}
    for ln in (
        await session.execute(
            select(m.Link).where(
                m.Link.concept_id.in_(ids),
                m.Link.type.in_(["divergent", "false_friend", "partial_cognate"]),
                m.Link.note.is_not(None),
            )
        )
    ).scalars():
        notes.setdefault((ln.concept_id, "".join(sorted([ln.a, ln.b]))), ln.note or "")
    items = []
    for cid, other, source in chosen:
        mine, theirs = forms.get((cid, lang)), forms.get((cid, other))
        if not mine or not theirs or fold(mine.lemma) == fold(theirs.lemma) or cid not in concepts:
            continue
        opts = [
            ds.ContrastOption(
                lang=f.lang,
                lemma=f.lemma,
                article=f.article,  # type: ignore[arg-type]
                display=with_article(f.lemma, f.article),
            )
            for f in (mine, theirs)
        ]
        rng.shuffle(opts)
        items.append(
            ds.ContrastItem(
                concept_id=cid, gloss_en=concepts[cid].gloss_en, emoji=concepts[cid].emoji,
                options=opts, answer_lang=lang,  # type: ignore[arg-type]
                note=notes.get((cid, "".join(sorted([lang, other])))) or None,
                source=source,  # type: ignore[arg-type]
            )
        )  # fmt: skip
    return ds.ContrastList(unlocked=True, items=items)
