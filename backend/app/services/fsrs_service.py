"""FSRS scheduling on top of ``srs_card`` rows (py-fsrs).

A never-reviewed card is stored with state ``new``; py-fsrs has no such state (a fresh
``Card`` starts in Learning at step 0), so we map it on the way in and out.
"""

from __future__ import annotations

from datetime import UTC, datetime

from fsrs import Card, Rating, Scheduler, State

from app.db.models import SrsCard

_STATE_TO_STR = {State.Learning: "learning", State.Review: "review", State.Relearning: "relearning"}
_STR_TO_STATE = {v: k for k, v in _STATE_TO_STR.items()}

scheduler = Scheduler(desired_retention=0.9)


def to_fsrs(row: SrsCard) -> Card:
    if row.state == "new":
        return Card(card_id=row.id, due=row.due)
    return Card(
        card_id=row.id,
        state=_STR_TO_STATE[row.state],
        step=row.step,
        stability=row.stability,
        difficulty=row.difficulty,
        due=row.due,
        last_review=row.last_review,
    )


def apply_review(row: SrsCard, rating: int, now: datetime | None = None) -> str:
    """Schedule ``row`` in place; return the state it had before the review."""
    now = now or datetime.now(UTC)
    before = row.state
    card, _log = scheduler.review_card(to_fsrs(row), Rating(rating), review_datetime=now)
    row.state = _STATE_TO_STR[card.state]
    row.step = card.step
    row.stability = card.stability
    row.difficulty = card.difficulty
    row.due = card.due
    row.last_review = card.last_review
    row.reps += 1
    if rating == 1 and before in ("review", "relearning"):
        row.lapses += 1
    if row.first_reviewed_at is None:
        row.first_reviewed_at = now
    return before


def preview_due(row: SrsCard, rating: int, now: datetime) -> datetime:
    """Due date the card would get for ``rating`` (does not modify ``row``)."""
    card, _log = scheduler.review_card(to_fsrs(row), Rating(rating), review_datetime=now)
    return card.due
