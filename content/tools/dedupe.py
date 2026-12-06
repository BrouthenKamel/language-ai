#!/usr/bin/env python3
"""Merge exact cross-theme duplicate concepts.

Two concepts are duplicates when they have the same part of speech and the same
primary lemma (accent-insensitive) in all three target languages. The copy in the
theme that "owns" the word (THEME_PRIORITY, earlier wins; ties → higher freq) is
kept; the others are removed and their packs are merged into the survivor.

Homographs (only some lemmas shared, different senses) are left alone on purpose.

Usage: python content/tools/dedupe.py [--apply]
"""

from __future__ import annotations

import argparse
import json
import unicodedata
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONCEPTS = ROOT / "content" / "concepts"
THEME_PRIORITY = [
    "core", "verbs", "describe", "time", "people", "city", "transport", "home", "food",
    "eating_out", "health", "money", "shopping", "admin", "uni", "tech", "social", "work",
    "travel", "leisure",
]
TARGETS = ("es", "ca", "it")


def norm(s: str) -> str:
    s = unicodedata.normalize("NFD", s.lower().strip())
    return "".join(ch for ch in s if unicodedata.category(ch) != "Mn")


STOP = {"a", "an", "the", "to", "of", "in", "on", "at", "for", "and", "or", "be", "is", "it",
        "with", "s", "person", "thing", "verb", "noun", "e", "g"}


def gloss_words(g: str) -> set[str]:
    import re

    return {w for w in re.findall(r"[a-z]+", g.lower()) if w not in STOP and len(w) > 2}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true")
    args = ap.parse_args()

    files = {p: json.loads(p.read_text(encoding="utf-8")) for p in sorted(CONCEPTS.rglob("*.json"))}
    groups: dict[tuple[str, ...], list[tuple[Path, dict]]] = defaultdict(list)
    for path, data in files.items():
        for c in data["concepts"]:
            key = (c["pos"], *(norm(c["forms"][t]["lemma"]) for t in TARGETS))
            groups[key].append((path, c))

    removed: set[str] = set()
    for _key, items in groups.items():
        themes = {c["id"].split(".")[0] for _, c in items}
        if len(items) < 2 or len(themes) < 2:
            continue
        items.sort(key=lambda pc: (THEME_PRIORITY.index(pc[1]["id"].split(".")[0]), -pc[1]["freq"]))
        keep = items[0][1]
        for _, dup in items[1:]:
            if dup["id"].split(".")[0] == keep["id"].split(".")[0]:
                continue
            if not gloss_words(keep["gloss_en"]) & gloss_words(dup["gloss_en"]):
                print(f"keep  {dup['id']:40s} (homograph of {keep['id']}: "
                      f"{dup['gloss_en']!r} vs {keep['gloss_en']!r})")
                continue
            keep["packs"] = sorted(set(keep.get("packs", [])) | set(dup.get("packs", [])))
            keep["freq"] = max(keep["freq"], dup["freq"])
            removed.add(dup["id"])
            print(f"merge {dup['id']:40s} -> {keep['id']}")

    print(f"\n{len(removed)} duplicate concepts")
    if not args.apply:
        print("(dry run; pass --apply to write)")
        return
    for path, data in files.items():
        before = len(data["concepts"])
        data["concepts"] = [c for c in data["concepts"] if c["id"] not in removed]
        if True:  # rewrite: removals and/or merged packs on survivors
            if data["concepts"]:
                path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            else:
                path.unlink()


if __name__ == "__main__":
    main()
