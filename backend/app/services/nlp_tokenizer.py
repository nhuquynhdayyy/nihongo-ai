"""
Module NLP: tokenize câu tiếng Nhật bằng fugashi (UniDic-lite), trích xuất
từ vựng (word / pos / kanji) và đối chiếu cấp độ JLPT (N5-N1) dựa trên
danh sách từ tại app/data/jlpt_wordlist.json.

Không phụ thuộc MeCab hệ điều hành — fugashi + unidic-lite là thuần Python
(unidic-lite được đóng gói sẵn dictionary nhỏ, cài qua pip là dùng được ngay).
"""
from __future__ import annotations

import json
import re
import threading
import uuid
from functools import lru_cache
from pathlib import Path
from typing import Optional

import fugashi
from sqlalchemy.orm import Session

from app.models.database import ReadingPassage

# ---------------------------------------------------------------------------
# Cấu hình đường dẫn & hằng số
# ---------------------------------------------------------------------------

# app/data/jlpt_wordlist.json (nằm cùng cấp app/, không phụ thuộc CWD khi chạy)
JLPT_WORDLIST_PATH = Path(__file__).resolve().parent.parent / "data" / "jlpt_wordlist.json"

# Unicode range của khối CJK Unified Ideographs (Hán tự / Kanji)
KANJI_PATTERN = re.compile(r"[\u4E00-\u9FFF]")

# unidic-lite trả về feature.pos1 bằng tiếng Nhật (名詞, 動詞, ...).
# Map sang tên tiếng Việt để tiện dùng ở tầng UI/AI-prompt.
POS_VI_MAP: dict[str, str] = {
    "名詞": "Danh từ",
    "動詞": "Động từ",
    "形容詞": "Tính từ (i)",
    "形状詞": "Tính từ (na)",
    "副詞": "Phó từ",
    "助詞": "Trợ từ",
    "助動詞": "Trợ động từ",
    "連体詞": "Liên thể từ",
    "接続詞": "Liên từ",
    "感動詞": "Thán từ",
    "接頭辞": "Tiếp đầu ngữ",
    "接尾辞": "Tiếp vĩ ngữ",
    "記号": "Ký hiệu",
    "補助記号": "Ký hiệu phụ trợ",
    "代名詞": "Đại từ",
    "フィラー": "Từ đệm",
    "空白": "Khoảng trắng",
}

# Các POS gốc (tiếng Nhật) coi là "từ có nội dung" (content word) — dùng để
# lọc bớt trợ từ/dấu câu khi sinh ứng viên câu hỏi ở process_passage().
CONTENT_POS = {"名詞", "動詞", "形容詞", "形状詞", "副詞", "連体詞"}

_tagger_lock = threading.Lock()


# ---------------------------------------------------------------------------
# Tagger (fugashi) — khởi tạo 1 lần, dùng lại (tránh load dictionary mỗi call)
# ---------------------------------------------------------------------------

@lru_cache(maxsize=1)
def get_tagger():
    """
    Khởi tạo fugashi.Tagger dùng dictionary UniDic / UniDic-lite.
    Thử fugashi.Tagger() mặc định, nếu UniDic chưa download thì fallback về unidic-lite.
    """
    with _tagger_lock:
        try:
            return fugashi.Tagger()
        except Exception:
            try:
                import unidic_lite
                return fugashi.GenericTagger(f'-d "{unidic_lite.DICDIR}"')
            except Exception as e:
                raise RuntimeError(
                    "Không thể khởi tạo fugashi Tagger. Hãy đảm bảo đã chạy `python -m unidic download` "
                    "hoặc cài `pip install unidic-lite`."
                ) from e


def _pos1_of(word) -> str:
    """Lấy POS bậc 1 (tiếng Nhật) từ 1 token fugashi, kèm fallback an toàn."""
    feature = word.feature
    pos1 = getattr(feature, "pos1", None)
    if not pos1 or pos1 == "*":
        return "不明"  # "không xác định"
    return pos1


def _lemma_of(word) -> str:
    """
    Lấy dạng gốc (lemma/dictionary form). unidic-lite luôn có feature.lemma;
    nếu vì lý do nào đó bị rỗng (từ ngoài từ điển), fallback về surface.
    """
    lemma = getattr(word.feature, "lemma", None)
    if not lemma or lemma == "*":
        return word.surface
    return lemma


# ---------------------------------------------------------------------------
# 1 & 2. Tokenize + extract_vocabulary
# ---------------------------------------------------------------------------

def tokenize(text: str) -> list[dict]:
    """
    Tokenize 1 đoạn văn tiếng Nhật, trả về danh sách token thô với đầy đủ
    surface / pos (tiếng Nhật gốc) / pos_vi (đã dịch) / lemma.

    Trả về [] nếu text rỗng/None — không raise, để caller (API layer) tự
    quyết định xử lý input rỗng.
    """
    if not text or not text.strip():
        return []

    tagger = get_tagger()
    tokens: list[dict] = []
    for word in tagger(text):
        pos1 = _pos1_of(word)
        tokens.append(
            {
                "surface": word.surface,
                "pos": pos1,
                "pos_vi": POS_VI_MAP.get(pos1, pos1),
                "lemma": _lemma_of(word),
            }
        )
    return tokens


def _katakana_to_hiragana(text: str) -> str:
    """Chuyển chuỗi Katakana sang Hiragana (offset 0x60 giữa 2 bảng Unicode)."""
    chars: list[str] = []
    for ch in text:
        cp = ord(ch)
        # Katakana range: 0x30A0-0x30FF → Hiragana range: 0x3040-0x309F
        if 0x30A1 <= cp <= 0x30F6:
            chars.append(chr(cp - 0x60))
        else:
            chars.append(ch)
    return "".join(chars)


def extract_vocabulary(text: str) -> list[dict]:
    """
    Trích xuất từ vựng từ 1 câu/đoạn tiếng Nhật.

    Trả về list[dict] với cấu trúc:
        {
            "word": str,             # mặt chữ thật xuất hiện trong bài (surface)
            "dictionary_form": str,  # dạng từ điển (lemma) — dùng để tra reading + tạo câu hỏi
            "reading": str,          # cách đọc dạng Hiragana (convert từ UniDic kana)
            "pos": str,              # từ loại tiếng Việt
            "kanji": list[str],      # ký tự Hán tách từ dictionary_form
        }

    - "word": mặt chữ xuất hiện trong bài (surface) — giữ nguyên dạng NHK viết
      (có thể là Hiragana thuần dù từ gốc có Hán tự).
    - "dictionary_form": dạng chuẩn hóa/từ điển lấy từ fugashi lemma. Với các
      từ NHK viết bằng Hiragana (ví dụ ひなん), lemma sẽ trả về dạng có Hán tự
      (避難) — đây là field dùng để tra cứu JLPT, tạo câu hỏi vocab.
    - "reading": cách đọc Hiragana (convert từ UniDic kana — dạng Katakana).
    - "kanji": danh sách ký tự Hán (unicode \\u4E00-\\u9FFF) trích từ
      "dictionary_form" (KHÔNG phải từ surface), giữ thứ tự, loại trùng.

    Trợ từ, trợ động từ, ký hiệu/dấu câu bị loại (không phải "từ vựng").
    Ngoài ra, các từ có "kanji" rỗng (không có ký tự Hán nào trong dictionary_form)
    cũng bị loại — đây là từ thuần Hiragana/Katakana thật sự, không dùng được
    cho câu hỏi VOCAB_READING / KANJI_IDENTIFY.
    """
    if not text or not text.strip():
        return []

    tagger = get_tagger()
    result: list[dict] = []

    for word in tagger(text):
        pos1 = _pos1_of(word)
        if pos1 not in CONTENT_POS:
            continue

        # dictionary_form: lấy từ lemma (dạng chuẩn hóa có Hán tự)
        dictionary_form = _lemma_of(word)

        # Trích ký tự Hán từ dictionary_form (KHÔNG phải surface)
        seen: set[str] = set()
        kanji_chars: list[str] = []
        for ch in dictionary_form:
            if KANJI_PATTERN.match(ch) and ch not in seen:
                seen.add(ch)
                kanji_chars.append(ch)

        # Lọc bỏ từ không có Hán tự nào trong dictionary_form
        if not kanji_chars:
            continue

        # reading: lấy kana (Katakana) từ UniDic, convert sang Hiragana
        raw_kana = getattr(word.feature, "kana", None) or ""
        reading = _katakana_to_hiragana(raw_kana)

        result.append(
            {
                "word": word.surface,
                "dictionary_form": dictionary_form,
                "reading": reading,
                "pos": POS_VI_MAP.get(pos1, pos1),
                "kanji": kanji_chars,
            }
        )

    return result


# ---------------------------------------------------------------------------
# 3. classify_jlpt_level
# ---------------------------------------------------------------------------

@lru_cache(maxsize=1)
def _load_jlpt_wordlist() -> dict[str, str]:
    """
    Load app/data/jlpt_wordlist.json và đảo ngược thành map {từ: cấp độ}
    để tra cứu O(1). Cache lại (đọc file 1 lần / process).

    Format file JSON kỳ vọng:
        {"N5": ["私", "食べる", ...], "N4": [...], "N3": [...], "N2": [...], "N1": [...]}

    Nếu file không tồn tại hoặc lỗi định dạng -> trả về dict rỗng (không
    raise) để classify_jlpt_level luôn trả None thay vì crash toàn service.
    """
    if not JLPT_WORDLIST_PATH.exists():
        return {}

    try:
        with open(JLPT_WORDLIST_PATH, encoding="utf-8") as f:
            raw = json.load(f)
    except (json.JSONDecodeError, OSError):
        return {}

    word_to_level: dict[str, str] = {}
    for level, words in raw.items():
        if not isinstance(words, list):
            continue
        for w in words:
            # Nếu 1 từ xuất hiện ở nhiều cấp trong file (không nên xảy ra),
            # ưu tiên giữ cấp độ DỄ HƠN khi 1 từ xuất hiện ở nhiều cấp (N5 khai báo
            # trước N4/N3/N2/N1 trong file) — coi như từ đã "biết" ở mức cơ bản nhất.
            word_to_level.setdefault(w, level)
    return word_to_level


def reload_jlpt_wordlist() -> None:
    """Xoá cache để nạp lại file jlpt_wordlist.json (dùng khi file được cập nhật)."""
    _load_jlpt_wordlist.cache_clear()


def classify_jlpt_level(word: str) -> Optional[str]:
    """
    Đối chiếu 1 từ với danh sách từ vựng JLPT (N5-N1, đầy đủ 5 cấp) tại
    app/data/jlpt_wordlist.json.

    Trả về "N5" / "N4" / "N3" / "N2" / "N1" (tuỳ file cấu hình) nếu tìm thấy, ngược lại
    trả về None (bao gồm cả trường hợp word rỗng hoặc file chưa tồn tại).
    """
    if not word:
        return None
    return _load_jlpt_wordlist().get(word)


# ---------------------------------------------------------------------------
# 4. process_passage
# ---------------------------------------------------------------------------

# Dấu kết câu tiếng Nhật thường gặp: 。(chấm câu), ！(chấm than), ？(chấm hỏi).
SENTENCE_END_PATTERN = re.compile(r"(?<=[。！？])")


def _split_into_sentences(text: str) -> list[str]:
    """
    Tách 1 đoạn văn tiếng Nhật thành từng câu riêng lẻ, dựa theo dấu kết câu
    thường gặp (。！？). Dấu kết câu được giữ lại ở cuối mỗi câu (không bị cắt
    rời), để "context_sentence" trả về nguyên văn giống bài đọc gốc.

    Trả về [] nếu text rỗng/None.
    """
    if not text or not text.strip():
        return []

    raw_sentences = SENTENCE_END_PATTERN.split(text)
    return [s.strip() for s in raw_sentences if s.strip()]


def process_passage(passage_id: uuid.UUID, db: Session) -> list[dict]:
    """
    Đọc clean_content của 1 ReadingPassage, tách thành từng câu, tokenize
    riêng biệt từng câu (để biết chính xác từ nào thuộc câu nào), trích xuất
    từ vựng và lọc ra các từ thuộc N5-N1 (dựa trên jlpt_wordlist.json) để làm
    nguyên liệu sinh câu hỏi từ vựng (Task 1.3).

    Trả về list[dict]:
        {
            "word": str, "dictionary_form": str, "reading": str, "pos": str,
            "kanji": list[str], "jlpt_level": str,
            "context_sentence": str,  # câu nguyên văn chứa từ đó (kèm dấu kết câu)
        }

    Raises:
        ValueError: nếu không tìm thấy ReadingPassage với passage_id cho trước
                    (theo đúng convention lỗi đang dùng ở reading_service.py).
    """
    passage = db.query(ReadingPassage).filter_by(id=passage_id).first()
    if not passage:
        raise ValueError("Không tìm thấy bài đọc với ID cung cấp")

    sentences = _split_into_sentences(passage.clean_content)

    candidates: list[dict] = []
    seen_words: set[str] = set()
    for sentence in sentences:
        vocabulary = extract_vocabulary(sentence)
        for item in vocabulary:
            df = item["dictionary_form"]
            level = classify_jlpt_level(df)
            if level is None:
                continue
            if df in seen_words:
                continue
            seen_words.add(df)

            candidates.append(
                {
                    "word": item["word"],
                    "dictionary_form": df,
                    "reading": item["reading"],
                    "pos": item["pos"],
                    "kanji": item["kanji"],
                    "jlpt_level": level,
                    "context_sentence": sentence,
                }
            )

    return candidates