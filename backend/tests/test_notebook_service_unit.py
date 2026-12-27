import uuid
from datetime import datetime
from unittest.mock import MagicMock, call

from app.models.database import UserNotebook, Vocabulary
from app.schemas.notebook import NotebookAddRequest
from app.services.notebook_service import (
    add_to_notebook,
    delete_from_notebook,
    get_notebook,
    toggle_memorized,
)


class _NotebookQuery:
    def __init__(self, rows, offset=0, limit=None):
        self.rows = rows
        self.row_offset = offset
        self.row_limit = limit

    def filter(self, *criteria):
        rows = self.rows
        for criterion in criteria:
            key = criterion.left.key
            if criterion.operator.__name__ == "is_":
                expected = str(criterion.right) == "true"
            else:
                expected = criterion.right.value
            rows = [row for row in rows if getattr(row, key) == expected]
        return _NotebookQuery(rows, self.row_offset, self.row_limit)

    def count(self):
        return len(self.rows)

    def order_by(self, *_columns):
        return self

    def offset(self, value):
        return _NotebookQuery(self.rows, value, self.row_limit)

    def limit(self, value):
        return _NotebookQuery(self.rows, self.row_offset, value)

    def all(self):
        end = None if self.row_limit is None else self.row_offset + self.row_limit
        return self.rows[self.row_offset:end]


def _entry(case):
    return UserNotebook(
        id=uuid.UUID(case["entry_id"]),
        user_id=uuid.UUID(case["user_id"]),
        vocabulary_id=None,
        vocab_word=case["word"],
        vocab_reading=case["reading"],
        vocab_meaning=case["meaning"],
        jlpt_level=case["jlpt_level"],
        is_memorized=case["memorized"],
        is_hard=case["hard"],
        created_at=datetime.fromisoformat(case["created_at"]),
    )


def test_add_to_notebook_copies_vocabulary_defaults(notebook_service_cases):
    case = notebook_service_cases["vocabulary_defaults"]
    user_id = uuid.UUID(case["user_id"])
    vocabulary = Vocabulary(
        id=uuid.UUID(case["vocabulary_id"]),
        word=case["word"],
        furigana=case["reading"],
        meaning_vi=case["meaning"],
        jlpt_level=case["jlpt_level"],
    )
    db = MagicMock()
    db.get.return_value = vocabulary
    db.query.return_value.filter.return_value.filter.return_value.first.return_value = None
    db.refresh.side_effect = lambda saved: setattr(saved, "is_hard", case["expected_is_hard"])
    request = NotebookAddRequest(word_id=vocabulary.id)

    result, created = add_to_notebook(db, user_id, request)

    saved = db.add.call_args.args[0]
    assert created is case["expected_created"]
    assert (result.vocab_word, result.vocab_reading, result.vocab_meaning) == (
        case["word"], case["reading"], case["meaning"]
    )
    assert saved.vocabulary_id == vocabulary.id
    assert saved.user_id == user_id
    assert result.is_memorized is case["expected_is_memorized"]
    assert result.is_hard is case["expected_is_hard"]
    db.commit.assert_called_once_with()


def test_add_to_notebook_returns_existing_entry_without_duplicate_write(notebook_service_cases):
    case = notebook_service_cases["duplicate_entry"]
    existing = _entry(case)
    db = MagicMock()
    db.get.return_value = None
    db.query.return_value.filter.return_value.filter.return_value.first.return_value = existing
    request = NotebookAddRequest(vocab_word=case["word"], vocab_reading=case["reading"])

    result, created = add_to_notebook(db, uuid.UUID(case["user_id"]), request)

    assert created is case["expected_created"]
    assert result.id == uuid.UUID(case["entry_id"])
    db.add.assert_not_called()
    db.commit.assert_not_called()


def test_notebook_mutations_reject_entry_owned_by_another_user(notebook_service_cases):
    case = notebook_service_cases["foreign_entry_access"]
    db = MagicMock()
    db.query.return_value.filter_by.return_value.first.return_value = None

    deleted = delete_from_notebook(
        db, uuid.UUID(case["other_user_id"]), uuid.UUID(case["entry_id"])
    )
    toggled = toggle_memorized(
        db, uuid.UUID(case["other_user_id"]), uuid.UUID(case["entry_id"])
    )

    assert deleted is case["expected_delete_result"]
    assert toggled is case["expected_toggle_result"]
    assert db.query.return_value.filter_by.call_args_list == [
        call(id=uuid.UUID(case["entry_id"]), user_id=uuid.UUID(case["other_user_id"])),
        call(id=uuid.UUID(case["entry_id"]), user_id=uuid.UUID(case["other_user_id"])),
    ]
    db.delete.assert_not_called()
    db.commit.assert_not_called()


def test_get_notebook_hides_meaning_and_returns_pagination(notebook_service_cases):
    case = notebook_service_cases["hide_meaning"]
    entries = [_entry(case), _entry(case["foreign_entry"])]
    db = MagicMock()
    db.query.return_value = _NotebookQuery(entries)

    result = get_notebook(
        db,
        uuid.UUID(case["user_id"]),
        page=case["page"],
        page_size=case["page_size"],
        hide_meaning=case["hide_meaning"],
    )

    assert result.total == case["expected_total"]
    assert result.page == case["page"]
    assert result.page_size == case["page_size"]
    assert [str(item.id) for item in result.items] == case["expected_entry_ids"]
    assert result.items[0].vocab_meaning is case["expected_meaning"]
