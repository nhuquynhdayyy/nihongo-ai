from sqlalchemy import func

from app.core.database import SessionLocal
from app.models.database import Grammar
from scripts.seed_grammars import seed


def _grammar_count(db):
    return db.query(Grammar).count()


def test_seed_first_run_creates_at_least_30_grammar_rows():
    seed()

    db = SessionLocal()
    try:
        assert _grammar_count(db) >= 300
    finally:
        db.close()


def test_seed_second_run_is_idempotent():
    seed()

    db = SessionLocal()
    try:
        before = _grammar_count(db)
    finally:
        db.close()

    seed()

    db = SessionLocal()
    try:
        after = _grammar_count(db)
        assert after == before
    finally:
        db.close()


def test_seed_has_records_for_n5_n4_n3():
    seed()

    db = SessionLocal()
    try:
        levels = {row[0] for row in db.query(Grammar.jlpt_level).distinct().all()}
        assert {"N5", "N4", "N3"}.issubset(levels)
        counts = dict(
            db.query(Grammar.jlpt_level, func.count(Grammar.id))
            .group_by(Grammar.jlpt_level)
            .all()
        )
        assert counts["N5"] >= 70
        assert counts["N4"] >= 100
        assert counts["N3"] >= 140
    finally:
        db.close()


def test_seed_does_not_create_empty_pattern_or_example_rows():
    seed()

    db = SessionLocal()
    try:
        empty_count = (
            db.query(func.count(Grammar.id))
            .filter(
                (Grammar.pattern.is_(None))
                | (func.trim(Grammar.pattern) == "")
                | (Grammar.usage_notes.is_(None))
                | (func.trim(Grammar.usage_notes) == "")
            )
            .scalar()
        )
        assert empty_count == 0
    finally:
        db.close()
