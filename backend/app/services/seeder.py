"""Idempotent content seeder.

Upserts every content table from a :class:`ContentBundle`, precomputes transfer scores and
rule coverage, and deletes content rows that vanished from ``content/``. User tables are never
written; removed concepts take their study state with them through ``ON DELETE CASCADE``.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Any, cast

from content_schema.models import HIGHLIGHT_RE, TARGET_LANGS, Concept
from sqlalchemy import Table, delete, select, tuple_, update
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import InstrumentedAttribute

from app.db import models as m
from app.services.loader import ContentBundle
from app.services.textutil import fold, norm
from app.services.transfer import rule_explains, transfer_for_concept

log = logging.getLogger(__name__)
CHUNK = 1000
USER_ID = 1


@dataclass(frozen=True)
class SeedReport:
    themes: int
    concepts: int
    examples: int
    rules: int
    false_friends: int
    scenarios: int
    errors: int


async def _upsert(session: AsyncSession, model: type[m.Base], rows: list[dict[str, Any]]) -> None:
    if not rows:
        return
    table = cast(Table, model.__table__)
    pk = [c.name for c in table.primary_key.columns]
    update_cols = [c for c in rows[0] if c not in pk]
    for i in range(0, len(rows), CHUNK):
        stmt = pg_insert(table).values(rows[i : i + CHUNK])
        if update_cols:
            stmt = stmt.on_conflict_do_update(
                index_elements=pk, set_={c: stmt.excluded[c] for c in update_cols}
            )
        else:
            stmt = stmt.on_conflict_do_nothing(index_elements=pk)
        await session.execute(stmt)


async def _insert(session: AsyncSession, model: type[m.Base], rows: list[dict[str, Any]]) -> None:
    for i in range(0, len(rows), CHUNK):
        await session.execute(pg_insert(cast(Table, model.__table__)).values(rows[i : i + CHUNK]))


async def _prune(
    session: AsyncSession, cols: list[InstrumentedAttribute[Any]], keep: set[tuple[Any, ...]]
) -> int:
    existing = {tuple(r) for r in (await session.execute(select(*cols))).all()}
    gone = list(existing - keep)
    for i in range(0, len(gone), CHUNK):
        part = gone[i : i + CHUNK]
        cond = cols[0].in_([g[0] for g in part]) if len(cols) == 1 else tuple_(*cols).in_(part)
        await session.execute(delete(cols[0].class_).where(cond))
    return len(gone)


def split_highlight(text: str) -> tuple[str, int | None, int | None]:
    """Remove ``[brackets]``; return (clean text, start, end) of the first highlight."""
    match = HIGHLIGHT_RE.search(text)
    if not match:
        return text, None, None
    before = HIGHLIGHT_RE.sub(r"\1", text[: match.start()])
    inner = match.group(1)
    clean = HIGHLIGHT_RE.sub(r"\1", text)
    return clean, len(before), len(before) + len(inner)


def _concept_rows(
    concepts: list[Concept], bundle: ContentBundle
) -> dict[str, list[dict[str, Any]]]:
    out: dict[str, list[dict[str, Any]]] = {
        k: [] for k in ("concept", "pack", "form", "etym", "link", "example", "text")
    }
    for c in concepts:
        theme = c.id.split(".", 1)[0]
        out["concept"].append(
            dict(
                id=c.id, theme_id=theme, subtheme_id=c.subtheme, pos=c.pos.value,
                cefr=c.cefr.value, freq=c.freq, emoji=c.emoji, gloss_en=c.gloss_en,
                gloss_norm=fold(c.gloss_en), note=c.note,
            )
        )  # fmt: skip
        out["pack"] += [dict(concept_id=c.id, pack_id=p) for p in dict.fromkeys(c.packs)]
        scores = transfer_for_concept(c, bundle.rules)
        for lang, f in c.forms.items():
            t = scores.get(lang)
            out["form"].append(
                dict(
                    concept_id=c.id, lang=lang.value, lemma=f.lemma,
                    gender=f.gender.value if f.gender else None, article=f.article,
                    plural=f.plural, ipa=f.ipa, register=f.reg.value, alt=list(f.alt),
                    vocalized=f.vocalized, note=f.note,
                    transfer_score=t.score if t else None,
                    transfer_label=t.label if t else None,
                    transfer_via=t.via if t else None,
                    transfer_via_word=t.via_word if t else None,
                    transfer_rule_id=t.rule_id if t else None,
                    search_norm="|".join(fold(x) for x in [f.lemma, *f.alt]),
                )
            )  # fmt: skip
        for i, e in enumerate(c.etymology):
            out["etym"].append(
                dict(
                    concept_id=c.id, position=i, langs=[x.value for x in e.langs],
                    source_lang=e.source_lang, form=e.form, form_native=e.form_native,
                    gloss=e.gloss, note=e.note, confidence=e.confidence.value,
                )
            )  # fmt: skip
        for i, link in enumerate(c.links):
            out["link"].append(
                dict(
                    concept_id=c.id, position=i, a=link.a.value, b=link.b.value,
                    type=link.type.value, note=link.note,
                )
            )  # fmt: skip
        for i, ex in enumerate(c.examples):
            ex_id = f"{c.id}#{i}"
            out["example"].append(dict(id=ex_id, concept_id=c.id, idx=i, register=ex.reg.value))
            for lang, raw in ex.text.items():
                clean, start, end = split_highlight(raw)
                keep = lang in TARGET_LANGS
                out["text"].append(
                    dict(
                        example_id=ex_id, lang=lang.value, text=clean,
                        hl_start=start if keep else None, hl_end=end if keep else None,
                    )
                )  # fmt: skip
    return out


async def seed(session: AsyncSession, bundle: ContentBundle) -> SeedReport:
    """Make the database content tables equal to ``bundle``. Caller commits."""
    await session.execute(
        pg_insert(m.AppUser).values(id=USER_ID).on_conflict_do_nothing(index_elements=["id"])
    )

    # themes / subthemes / packs
    await _upsert(
        session, m.Theme,
        [dict(id=t.id, ord=t.order, emoji=t.emoji, title={k.value: v for k, v in t.title.items()},
              description_en=t.description_en) for t in bundle.themes],
    )  # fmt: skip
    subs = [
        dict(
            theme_id=t.id, id=s, ord=i,
            title=t.subtheme_titles.get(s) or s.replace("_", " ").capitalize(),
        )
        for t in bundle.themes
        for i, s in enumerate(t.subthemes)
    ]  # fmt: skip
    await _upsert(session, m.Subtheme, subs)
    await _upsert(
        session, m.Pack,
        [dict(id=p.id, ord=p.order, emoji=p.emoji, title_en=p.title_en,
              description_en=p.description_en, context=p.context) for p in bundle.packs],
    )  # fmt: skip

    # rules (before forms: form.transfer_rule_id references them)
    await _upsert(
        session, m.SoundRule,
        [dict(id=r.id, title=r.title, from_lang=r.from_lang.value, to_lang=r.to_lang.value,
              category=r.category, reliability=r.reliability.value, pattern=r.pattern,
              replacement=r.replacement, explanation_md=r.explanation_md, coverage=0)
         for r in bundle.rules],
    )  # fmt: skip
    # concepts
    rows = _concept_rows(bundle.concepts, bundle)
    await _upsert(session, m.Concept, rows["concept"])

    # children are rebuilt wholesale: nothing user-owned points at them
    for model in (m.ConceptPack, m.Form, m.Etymology, m.Link, m.Example, m.RuleExample,
                  m.RuleConcept):  # fmt: skip
        await session.execute(delete(model))
    await _insert(session, m.ConceptPack, rows["pack"])
    await _insert(session, m.Form, rows["form"])
    await _insert(session, m.Etymology, rows["etym"])
    await _insert(session, m.Link, rows["link"])
    await _insert(session, m.Example, rows["example"])
    await _insert(session, m.ExampleText, rows["text"])

    rule_examples = [
        dict(rule_id=r.id, position=i, source=ex.source, target=ex.target,
             gloss_en=ex.gloss_en, exception=ex.exception)
        for r in bundle.rules for i, ex in enumerate(r.examples)
    ]  # fmt: skip
    await _insert(session, m.RuleExample, rule_examples)

    coverage: dict[str, int] = {}
    rule_concepts: list[dict[str, Any]] = []
    for r in bundle.rules:
        hits = [c.id for c in bundle.concepts if rule_explains(c, r)]
        coverage[r.id] = len(hits)
        rule_concepts += [dict(rule_id=r.id, concept_id=cid) for cid in hits]
    await _insert(session, m.RuleConcept, rule_concepts)
    for rule_id, n in coverage.items():
        await session.execute(
            update(m.SoundRule).where(m.SoundRule.id == rule_id).values(coverage=n)
        )

    # false friends, scenarios
    await _upsert(
        session, m.FalseFriend,
        [dict(id=f.id, word=f.word, lang=f.lang.value, real_meaning_en=f.real_meaning_en,
              looks_like=f.looks_like, looks_like_lang=f.looks_like_lang.value,
              looks_like_meaning_en=f.looks_like_meaning_en, say_instead=f.say_instead,
              explanation_en=f.explanation_en, trap_sentence=f.trap_sentence,
              correct_sentence=f.correct_sentence, severity=f.severity,
              word_norm=norm(f.word), say_norm=norm(f.say_instead))
         for f in bundle.false_friends],
    )  # fmt: skip
    await _upsert(
        session, m.Scenario,
        [dict(id=s.id, title_en=s.title_en, emoji=s.emoji, context=s.context,
              langs=[x.value for x in s.langs], theme_id=s.theme, cefr=s.cefr.value,
              npc_role_en=s.npc_role_en, npc_voice=s.npc_voice, node_count=len(s.nodes),
              document=s.model_dump(mode="json")) for s in bundle.scenarios],
    )  # fmt: skip

    # prune vanished content (concepts first, then the containers they pointed at)
    await _prune(session, [m.Concept.id], {(c.id,) for c in bundle.concepts})
    await _prune(
        session, [m.Subtheme.theme_id, m.Subtheme.id], {(s["theme_id"], s["id"]) for s in subs}
    )
    await _prune(session, [m.Theme.id], {(t.id,) for t in bundle.themes})
    await _prune(session, [m.Pack.id], {(p.id,) for p in bundle.packs})
    await _prune(session, [m.SoundRule.id], {(r.id,) for r in bundle.rules})
    await _prune(session, [m.FalseFriend.id], {(f.id,) for f in bundle.false_friends})
    await _prune(session, [m.Scenario.id], {(s.id,) for s in bundle.scenarios})

    return SeedReport(
        themes=len(bundle.themes),
        concepts=len(bundle.concepts),
        examples=len(rows["example"]),
        rules=len(bundle.rules),
        false_friends=len(bundle.false_friends),
        scenarios=len(bundle.scenarios),
        errors=len(bundle.errors),
    )
