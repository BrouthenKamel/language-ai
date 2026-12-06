"""Load and cross-check the content tree into validated in-memory models.

The Pydantic models come from ``content_schema`` (single source of truth). Missing files and
directories yield empty collections; invalid files are reported in ``errors`` and skipped so one
bad file being edited never blocks everything else (``strict`` turns that into an exception).
"""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass, field
from pathlib import Path

from content_schema.models import (
    Concept,
    ConceptFile,
    FalseFriend,
    FalseFriendsFile,
    Pack,
    RulesFile,
    Scenario,
    SoundRule,
    Theme,
    ThemesFile,
)
from pydantic import ValidationError

log = logging.getLogger(__name__)


class ContentError(RuntimeError):
    pass


@dataclass
class ContentBundle:
    themes: list[Theme] = field(default_factory=list)
    packs: list[Pack] = field(default_factory=list)
    concepts: list[Concept] = field(default_factory=list)
    rules: list[SoundRule] = field(default_factory=list)
    false_friends: list[FalseFriend] = field(default_factory=list)
    scenarios: list[Scenario] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)

    @property
    def concept_theme(self) -> dict[str, str]:
        return {c.id: c.id.split(".", 1)[0] for c in self.concepts}


def _read(path: Path, errors: list[str]) -> object | None:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        errors.append(f"{path}: {exc}")
        return None


def _validate[M](model: type[M], path: Path, errors: list[str]) -> M | None:
    data = _read(path, errors)
    if data is None:
        return None
    try:
        return model.model_validate(data)  # type: ignore[attr-defined, no-any-return]
    except ValidationError as exc:
        first = "; ".join(f"{'.'.join(map(str, e['loc']))}: {e['msg']}" for e in exc.errors()[:3])
        errors.append(f"{path}: {first}")
        return None


def load_content(content_dir: Path, *, strict: bool = False) -> ContentBundle:
    bundle = ContentBundle()
    errors = bundle.errors

    themes_path = content_dir / "themes.json"
    if themes_path.exists() and (tf := _validate(ThemesFile, themes_path, errors)):
        bundle.themes, bundle.packs = list(tf.themes), list(tf.packs)

    subthemes = {t.id: set(t.subthemes) for t in bundle.themes}
    pack_ids = {p.id for p in bundle.packs}

    seen: set[str] = set()
    for path in sorted((content_dir / "concepts").rglob("*.json")):
        cf = _validate(ConceptFile, path, errors)
        if cf is None:
            continue
        if cf.theme not in subthemes:
            errors.append(f"{path}: unknown theme '{cf.theme}'")
            continue
        for c in cf.concepts:
            if c.id in seen:
                errors.append(f"{path}: duplicate concept id {c.id}")
            elif c.subtheme not in subthemes[cf.theme]:
                errors.append(f"{path}: {c.id}: undeclared subtheme '{c.subtheme}'")
            elif unknown := [p for p in c.packs if p not in pack_ids]:
                errors.append(f"{path}: {c.id}: unknown packs {unknown}")
            else:
                seen.add(c.id)
                bundle.concepts.append(c)

    rules_path = content_dir / "rules.json"
    if rules_path.exists() and (rf := _validate(RulesFile, rules_path, errors)):
        bundle.rules = _dedupe(rf.rules, "rule", errors)

    ff_path = content_dir / "false_friends.json"
    if ff_path.exists() and (ff := _validate(FalseFriendsFile, ff_path, errors)):
        bundle.false_friends = _dedupe(ff.false_friends, "false friend", errors)

    for path in sorted((content_dir / "scenarios").glob("*.json")):
        if (scenario := _validate(Scenario, path, errors)) is not None:
            bundle.scenarios.append(scenario)
    bundle.scenarios = _dedupe(bundle.scenarios, "scenario", errors)

    for message in errors:
        log.warning("content: %s", message)
    if strict and errors:
        raise ContentError("\n".join(errors))
    return bundle


def _dedupe[T: (SoundRule, FalseFriend, Scenario)](
    items: list[T], what: str, errors: list[str]
) -> list[T]:
    out: dict[str, T] = {}
    for item in items:
        if item.id in out:
            errors.append(f"duplicate {what} id {item.id}")
        else:
            out[item.id] = item
    return list(out.values())
