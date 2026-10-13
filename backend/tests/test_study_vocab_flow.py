from types import SimpleNamespace
from uuid import uuid4

import pytest

from app.api import ai, study
from app.core.ai_exceptions import AIConnectionError
from app.models.database import Vocabulary
from app.schemas.notebook import NotebookAddRequest


def test_study_item_prefers_database_metadata(monkeypatch):
    monkeypatch.setattr(study, "lookup_word", lambda _: [])
    item = Vocabulary(
        id=uuid4(), word="表記", furigana="ひょうき", meaning_vi="cách ghi", jlpt_level="N2",
        romaji="hyouki", part_of_speech="n", tips="Đừng nhầm với 標記.",
        examples=[{"jp": "商品名の表記を統一する。", "vi": "Thống nhất cách ghi tên sản phẩm."}],
    )

    result = study._to_study_item(item)

    assert result.romaji == "hyouki"
    assert result.tips == "Đừng nhầm với 標記."
    assert result.examples[0].vi == "Thống nhất cách ghi tên sản phẩm."


def test_study_vocab_filters_by_lesson_id():
    class FakeQuery:
        def __init__(self):
            self.filters = []

        def filter(self, expression):
            self.filters.append(expression)
            return self

        def order_by(self, *_):
            return self

        def limit(self, *_):
            return self

        def all(self):
            return []

    query = FakeQuery()
    db = SimpleNamespace(query=lambda _: query)

    study.get_study_vocab(level="N2", lesson_id="lesson-3", db=db)

    assert len(query.filters) == 2
    assert "lesson_id" in str(query.filters[1])


def test_notebook_requires_word_id_or_legacy_word():
    assert NotebookAddRequest(word_id=uuid4()).word_id is not None
    assert NotebookAddRequest(vocab_word="表記").vocab_word == "表記"
    with pytest.raises(ValueError):
        NotebookAddRequest()


@pytest.mark.asyncio
async def test_sensei_connection_error_becomes_503(monkeypatch):
    async def fail(**_kwargs):
        raise AIConnectionError("offline")

    monkeypatch.setattr(ai.ai_client, "chat_json", fail)

    with pytest.raises(Exception) as error:
        await ai.ask_sensei(ai.SenseiRequest(word="表記"))

    assert getattr(error.value, "status_code", None) == 503
