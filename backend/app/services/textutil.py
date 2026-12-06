"""Pure text helpers shared by transfer scoring, grading and search."""

from __future__ import annotations

import re
import unicodedata

_ARTICLE_RE = re.compile(
    r"^(?:(?:el|la|los|las|un|una|il|lo|gli|le|les|els|uno|des|du|the|an|a|i)\s+|(?:l|un|d)['’]\s*)",
    re.IGNORECASE,
)
_ARABIC_FOLD = str.maketrans({"أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ى": "ي", "ـ": ""})
_WS_RE = re.compile(r"\s+")


def strip_accents(s: str) -> str:
    """Remove combining marks (Latin accents, Arabic harakat) after NFD decomposition."""
    decomposed = unicodedata.normalize("NFD", s)
    return unicodedata.normalize(
        "NFC", "".join(c for c in decomposed if not unicodedata.combining(c))
    )


def fold(s: str) -> str:
    """Lowercase, accent/harakat-insensitive, whitespace-collapsed form for comparisons."""
    s = strip_accents(s.casefold()).translate(_ARABIC_FOLD)
    s = s.replace("·", "")  # Catalan l·l: 'col·legi' ~ 'collegi'
    return _WS_RE.sub(" ", s).strip()


def collapse(s: str) -> str:
    """Lowercase + whitespace collapse, accents preserved."""
    return _WS_RE.sub(" ", s.casefold()).strip()


def strip_article(s: str) -> str:
    stripped = _ARTICLE_RE.sub("", s.strip(), count=1)
    return stripped or s.strip()


def norm(s: str) -> str:
    """Transfer-scoring normalisation: fold, drop article, first word of long phrases."""
    words = strip_article(fold(s)).split(" ")
    if len(words) > 2:
        words = words[:1]
    return " ".join(w for w in words if w)


def levenshtein(a: str, b: str) -> int:
    if a == b:
        return 0
    if not a:
        return len(b)
    if not b:
        return len(a)
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def similarity(a: str, b: str) -> float:
    """1 - lev/max(len); 0 when either side is empty."""
    longest = max(len(a), len(b))
    if longest == 0 or not a or not b:
        return 0.0
    return 1.0 - levenshtein(a, b) / longest
