"""Transfer score (see docs/engineering/API_CONTRACT.md, "Transfer score").

Pure functions over plain dataclasses so the maths is unit-testable without a database.
"""

from __future__ import annotations

import re
from collections.abc import Sequence
from dataclasses import dataclass

from content_schema.models import (
    ALL_LANGS,
    TARGET_LANGS,
    Concept,
    Confidence,
    Lang,
    LinkType,
    SoundRule,
)

from app.services.textutil import norm, similarity

ARABIC_SIM = 0.85
SIBLING_FACTOR = 0.6
FALSE_FRIEND_CAP = 35
KNOWN_BRIDGES: tuple[Lang, ...] = (Lang.fr, Lang.en)


@dataclass(frozen=True)
class TransferResult:
    score: int
    label: str  # free | bridge | new | trap
    via: str | None
    via_word: str | None
    rule_id: str | None


def label_for(score: int, trap: bool) -> str:
    if trap:
        return "trap"
    if score >= 75:
        return "free"
    if score >= 45:
        return "bridge"
    return "new"


def _arabic_bridge(concept: Concept, target: Lang) -> bool:
    for link in concept.links:
        if link.type == LinkType.loan and {link.a, link.b} == {target, Lang.ar}:
            return True
    return any(
        e.source_lang == "ar" and target in e.langs and e.confidence != Confidence.low
        for e in concept.etymology
    )


def transfer_for_target(
    concept: Concept, target: Lang, rules: Sequence[SoundRule]
) -> TransferResult:
    """Score how easy the ``target`` form of ``concept`` is for this learner (0..100)."""
    t_norm = norm(concept.forms[target].lemma)

    best_sim = 0.0
    best_via: str | None = None
    best_word: str | None = None
    best_rule: str | None = None

    # 1. known bridges (fr, en), plain and through sound rules
    for k in KNOWN_BRIDGES:
        k_lemma = concept.forms[k].lemma
        sim = similarity(t_norm, norm(k_lemma))
        rule_id: str | None = None
        for rule in rules:
            if rule.from_lang != k or rule.to_lang != target:
                continue
            rule_sim = similarity(t_norm, norm(rule.apply(k_lemma)))
            if rule_sim > sim:
                sim, rule_id = rule_sim, rule.id
        if sim > best_sim:
            best_sim, best_via, best_word, best_rule = sim, k.value, k_lemma, rule_id

    # 2. Arabic loans
    if _arabic_bridge(concept, target) and best_sim < ARABIC_SIM:
        best_sim, best_via = ARABIC_SIM, Lang.ar.value
        best_word, best_rule = concept.forms[Lang.ar].lemma, None

    # 3. sibling bridge, reduced; only wins the `via` hint if it beats the known languages
    for sib in TARGET_LANGS:
        if sib == target:
            continue
        sib_lemma = concept.forms[sib].lemma
        sim = similarity(t_norm, norm(sib_lemma)) * SIBLING_FACTOR
        if sim > best_sim:
            best_sim, best_via, best_word, best_rule = sim, sib.value, sib_lemma, None

    # 4. link adjustments
    score = round(100 * best_sim)
    bridge_links = [
        link.type
        for link in concept.links
        if target in (link.a, link.b) and ({link.a, link.b} & set(KNOWN_BRIDGES))
    ]
    if LinkType.cognate in bridge_links:
        score = min(100, score + 10)
    elif LinkType.partial_cognate in bridge_links:
        score = min(100, score + 5)
    trap = any(
        link.type == LinkType.false_friend and target in (link.a, link.b) for link in concept.links
    )
    if trap:
        score = min(score, FALSE_FRIEND_CAP)

    if score == 0:
        best_via = best_word = best_rule = None
    return TransferResult(score, label_for(score, trap), best_via, best_word, best_rule)


def transfer_for_concept(
    concept: Concept, rules: Sequence[SoundRule]
) -> dict[Lang, TransferResult]:
    return {t: transfer_for_target(concept, t, rules) for t in TARGET_LANGS}


def rule_explains(concept: Concept, rule: SoundRule) -> bool:
    """True if the rule maps the concept's from-form onto its to-form (and changes it).

    Exact: the rewritten word equals the target. Ending agreement: the pattern matches the
    source, the rewrite really changes it, and the target ends with the rewritten segment
    (from the match onwards) while being similar overall (so ``-ism -> -ismo`` explains
    *tourism / turismo*).
    """
    if rule.from_lang not in ALL_LANGS or rule.to_lang not in ALL_LANGS:
        return False
    src = concept.forms[rule.from_lang].lemma
    hit = re.search(rule.pattern, src.lower())
    if not hit:
        return False
    rewritten = rule.apply(src)
    produced, plain_src = norm(rewritten), norm(src)
    if produced == plain_src:
        return False
    target = norm(concept.forms[rule.to_lang].lemma)
    if produced == target:
        return True
    if rule.pattern.startswith("^"):  # word-initial rule: the rewritten beginning must agree
        head = norm(rewritten[: hit.end() + len(rewritten) - len(src)])
        return (
            len(head) >= 2
            and head != norm(src[: hit.end()])
            and target.startswith(head)
            and similarity(produced, target) >= 0.6
        )
    segment = norm(rewritten[hit.start() :])
    return (
        len(segment) >= 2
        and segment != norm(src[hit.start() :])
        and target.endswith(segment)
        and similarity(produced, target) >= 0.6
    )
