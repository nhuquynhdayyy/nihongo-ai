"""
Test cho app/services/nlp_tokenizer.py.

Không gọi AI thật (module này vốn không phụ thuộc AI) và không kết nối DB
thật — process_passage() được test bằng cách giả lập (mock) Session/Query
của SQLAlchemy, không dùng SessionLocal thật như tests/test_reading.py.
"""
import uuid
from unittest.mock import MagicMock

import pytest

from app.services.nlp_tokenizer import (
    classify_jlpt_level,
    extract_vocabulary,
    process_passage,
    reload_jlpt_wordlist,
    tokenize,
)

# Câu mẫu cố định để test:
# "私は今日、新しい本を読みました。" (Tôi đã đọc một cuốn sách mới hôm nay.)
SAMPLE_TEXT = "私は今日、新しい本を読みました。"


@pytest.fixture(autouse=True)
def _clear_wordlist_cache():
    """Đảm bảo mỗi test đọc lại jlpt_wordlist.json từ đầu, không dính cache
    từ test khác (đặc biệt khi có test ghi đè file tạm)."""
    reload_jlpt_wordlist()
    yield
    reload_jlpt_wordlist()


class TestTokenize:
    def test_tokenize_returns_list_of_dicts_with_expected_keys(self):
        tokens = tokenize(SAMPLE_TEXT)
        assert len(tokens) > 0
        for tok in tokens:
            assert set(tok.keys()) == {"surface", "pos", "pos_vi", "lemma"}

    def test_tokenize_empty_text_returns_empty_list(self):
        assert tokenize("") == []
        assert tokenize("   ") == []
        assert tokenize(None) == []

    def test_tokenize_recovers_dictionary_form_lemma(self):
        # 読みました (đã đọc, thể lịch sự quá khứ) phải quy về dạng gốc 読む
        tokens = tokenize(SAMPLE_TEXT)
        lemmas = [t["lemma"] for t in tokens]
        assert "読む" in lemmas


class TestExtractVocabulary:
    def test_extract_vocabulary_shape(self):
        vocab = extract_vocabulary(SAMPLE_TEXT)
        assert isinstance(vocab, list)
        assert len(vocab) > 0
        for item in vocab:
            assert set(item.keys()) == {"word", "dictionary_form", "reading", "pos", "kanji"}
            assert isinstance(item["word"], str)
            assert isinstance(item["dictionary_form"], str)
            assert isinstance(item["reading"], str)
            assert isinstance(item["pos"], str)
            assert isinstance(item["kanji"], list)

    def test_extract_vocabulary_contains_expected_content_words(self):
        vocab = extract_vocabulary(SAMPLE_TEXT)
        # dictionary_form giờ chứa dạng gốc (lemma)
        dict_forms = {item["dictionary_form"] for item in vocab}
        assert "今日" in dict_forms       # danh từ: hôm nay
        assert "本" in dict_forms         # danh từ: sách
        assert "読む" in dict_forms       # động từ (dạng gốc của 読みました)
        assert "新しい" in dict_forms     # tính từ: mới

    def test_extract_vocabulary_word_is_surface_form(self):
        """word field phải là mặt chữ thật xuất hiện trong câu (surface)."""
        vocab = extract_vocabulary(SAMPLE_TEXT)
        surfaces = {item["word"] for item in vocab}
        # "読み" là surface từ "読みました" (fugashi tách thành "読み" + "まし" + "た")
        assert "読み" in surfaces

    def test_extract_vocabulary_excludes_particles(self):
        vocab = extract_vocabulary(SAMPLE_TEXT)
        words = {item["word"] for item in vocab}
        dict_forms = {item["dictionary_form"] for item in vocab}
        # は, を là trợ từ -> không được coi là "từ vựng"
        assert "は" not in words
        assert "を" not in words
        assert "は" not in dict_forms
        assert "を" not in dict_forms

    def test_extract_vocabulary_pos_is_vietnamese_label(self):
        vocab = extract_vocabulary(SAMPLE_TEXT)
        by_df = {item["dictionary_form"]: item for item in vocab}
        assert by_df["本"]["pos"] == "Danh từ"
        assert by_df["読む"]["pos"] == "Động từ"
        assert by_df["新しい"]["pos"] == "Tính từ (i)"

    def test_extract_vocabulary_kanji_extraction_from_dictionary_form(self):
        vocab = extract_vocabulary(SAMPLE_TEXT)
        by_df = {item["dictionary_form"]: item for item in vocab}
        # "今日" gồm 2 ký tự Hán: 今, 日
        assert by_df["今日"]["kanji"] == ["今", "日"]
        # "本" gồm 1 ký tự Hán
        assert by_df["本"]["kanji"] == ["本"]

    def test_extract_vocabulary_reading_is_hiragana(self):
        """reading phải là Hiragana (convert từ UniDic kana Katakana)."""
        vocab = extract_vocabulary(SAMPLE_TEXT)
        by_df = {item["dictionary_form"]: item for item in vocab}
        assert by_df["今日"]["reading"] == "きょう"
        assert by_df["本"]["reading"] == "ほん"
        assert by_df["読む"]["reading"] == "よみ"

    def test_extract_vocabulary_filters_out_no_kanji_words(self):
        """Từ không có Hán tự nào trong dictionary_form phải bị loại bỏ."""
        vocab = extract_vocabulary("これはペンです。")
        # "これ" (代名詞 → not CONTENT_POS), "は" (trợ từ), "です" (trợ động từ)
        # "ペン" (名詞, lemma "ペン-pen" → không có Hán tự → bị loại)
        assert vocab == []

    # --- Test cases mới cho NHK hiragana style ---

    def test_nhk_hiragana_surface_with_kanji_lemma(self):
        """
        NHK News Easy viết nhiều từ bằng Hiragana thuần (ví dụ ひなん thay vì 避難).
        extract_vocabulary phải:
        - word = "ひなん" (surface thật trong bài)
        - dictionary_form = "避難" (lemma có Hán tự)
        - kanji = ["避", "難"] (lấy từ dictionary_form)
        - reading vẫn đúng
        """
        vocab = extract_vocabulary("ひなんする")
        by_df = {item["dictionary_form"]: item for item in vocab}

        assert "避難" in by_df
        hinan = by_df["避難"]
        assert hinan["word"] == "ひなん"            # surface giữ nguyên Hiragana
        assert hinan["dictionary_form"] == "避難"   # lemma có Hán tự
        assert hinan["kanji"] == ["避", "難"]
        assert hinan["reading"] == "ひなん"

    def test_pure_hiragana_grammar_words_excluded(self):
        """
        Từ thuần Hiragana thật sự cả trong từ điển (trợ từ, trợ động từ như
        ある→或る sẽ vẫn qua vì lemma có kanji, nhưng です thì không) — xác nhận
        trợ từ/trợ động từ thuần grammar không xuất hiện trong kết quả.
        """
        vocab = extract_vocabulary("これはきれいです。")
        dict_forms = {item["dictionary_form"] for item in vocab}
        # "です" (trợ động từ) và "は" (trợ từ) không nên xuất hiện
        assert "です" not in dict_forms
        assert "は" not in dict_forms
        # "これ" (代名詞) cũng không thuộc CONTENT_POS
        assert "此れ" not in dict_forms

    def test_extract_vocabulary_empty_input(self):
        assert extract_vocabulary("") == []
        assert extract_vocabulary("   ") == []
        assert extract_vocabulary(None) == []


class TestClassifyJlptLevel:
    def test_classify_known_n5_word(self):
        # "食べる" có trong file mẫu app/data/jlpt_wordlist.json ở mục N5
        assert classify_jlpt_level("食べる") == "N5"

    def test_classify_unknown_word_returns_none(self):
        assert classify_jlpt_level("超弩級難読単語") is None

    def test_classify_empty_word_returns_none(self):
        assert classify_jlpt_level("") is None
        assert classify_jlpt_level(None) is None


class TestProcessPassage:
    def _make_fake_db(self, passage):
        """Giả lập Session.query(...).filter_by(...).first() -> passage,
        không đụng tới DB thật."""
        fake_db = MagicMock()
        fake_db.query.return_value.filter_by.return_value.first.return_value = passage
        return fake_db

    def test_process_passage_returns_only_known_jlpt_words(self):
        fake_passage = MagicMock()
        fake_passage.clean_content = SAMPLE_TEXT
        fake_db = self._make_fake_db(fake_passage)

        candidates = process_passage(uuid.uuid4(), fake_db)

        assert isinstance(candidates, list)
        for item in candidates:
            assert set(item.keys()) == {
                "word", "dictionary_form", "reading", "pos", "kanji",
                "jlpt_level", "context_sentence",
            }
            assert item["jlpt_level"] in {"N5", "N4", "N3", "N2", "N1"}

    def test_process_passage_no_duplicate_words(self):
        fake_passage = MagicMock()
        # "本" lặp lại 2 lần -> chỉ giữ 1 ứng viên
        fake_passage.clean_content = "本を読みます。この本は面白いです。"
        fake_db = self._make_fake_db(fake_passage)

        candidates = process_passage(uuid.uuid4(), fake_db)
        dict_forms = [c["dictionary_form"] for c in candidates]
        assert dict_forms.count("本") <= 1

    def test_process_passage_raises_value_error_when_passage_not_found(self):
        fake_db = self._make_fake_db(passage=None)

        with pytest.raises(ValueError):
            process_passage(uuid.uuid4(), fake_db)

    def test_process_passage_context_sentence_matches_correct_sentence(self):
        """
        context_sentence phải là ĐÚNG câu chứa từ đó — không phải cả đoạn
        văn, cũng không phải câu khác trong cùng bài đọc.
        """
        fake_passage = MagicMock()
        fake_passage.clean_content = (
            "今も2400人以上が避難所で生活しています。"
            "私は今日、新しい本を読みました。"
        )
        fake_db = self._make_fake_db(fake_passage)

        candidates = process_passage(uuid.uuid4(), fake_db)
        by_df = {c["dictionary_form"]: c for c in candidates}

        # "避難" (N1) thuộc câu 1 -> context_sentence phải là nguyên văn câu 1
        assert by_df["避難"]["context_sentence"] == "今も2400人以上が避難所で生活しています。"
        # "本" (N5) thuộc câu 2 -> context_sentence phải là nguyên văn câu 2
        assert by_df["本"]["context_sentence"] == "私は今日、新しい本を読みました。"

        # Không được là cả đoạn văn
        assert by_df["避難"]["context_sentence"] != fake_passage.clean_content
        assert by_df["本"]["context_sentence"] != fake_passage.clean_content
        # Không được lấy nhầm sang câu khác
        assert "本" not in by_df["避難"]["context_sentence"]
        assert "避難" not in by_df["本"]["context_sentence"]