from __future__ import annotations

import json
import re
import time
import unicodedata
from functools import lru_cache
from pathlib import Path
from typing import Any

import romkan

from app.core.ai import ai_client
from app.core.config import settings
from app.schemas.vocab import VocabEnrichRequest, VocabEnrichSchema, VocabMiniQuizSchema  # noqa: F401
from app.services.nlp_tokenizer import (
    CONTENT_POS,
    KANJI_PATTERN,
    _lemma_of,
    _pos1_of,
    get_tagger,
)

HANVIET_MAP_PATH = Path(__file__).resolve().parents[1] / "data" / "hanviet_map.json"
HANVIET_OVERRIDES_PATH = (
    Path(__file__).resolve().parents[1] / "data" / "hanviet_overrides.json"
)
DICTIONARY_PATH = Path(__file__).resolve().parents[1] / "data" / "dictionary_full.json"
KANJIDIC_PATH = Path(__file__).resolve().parents[1] / "data" / "kanjidic.json"
LATIN_PATTERN = re.compile(r"[A-Za-z]")
KYUJITAI_FALLBACK = {
    "学": "學",
    "気": "氣",
    "実": "實",
    "悪": "惡",
    "対": "對",
    "広": "廣",
    "発": "發",
    "来": "來",
    "転": "轉",
    "覚": "覺",
    "楽": "樂",
    "帰": "歸",
    "経": "經",
    "訳": "譯",
    "数": "數",
    "辺": "邊",
    "縁": "緣",
    "応": "應",
    "済": "濟",
    "続": "續",
    "円": "圓",
    "遅": "遲",
}
SENTENCE_PATTERN = re.compile(r"[\s。！？!?\u3001,.\uff0c]")
HIRAGANA_PATTERN = re.compile(r"[\u3040-\u309F]")


def _katakana_to_hiragana(text: str) -> str:
    """Chuyển Katakana sang Hiragana (U+30A1–U+30F6 → U+3041–U+3096)."""
    return "".join(
        chr(ord(ch) - 0x60) if 0x30A1 <= ord(ch) <= 0x30F6 else ch for ch in text
    )


def _split_okurigana(surface: str) -> tuple[str, str]:
    """
    Tách surface thành (phần không-hiragana, okurigana suffix).
    Ví dụ: '食べます' → ('食', 'べます'), '毎朝' → ('毎朝', '').
    """
    i = len(surface)
    while i > 0 and HIRAGANA_PATTERN.match(surface[i - 1]):
        i -= 1
    return surface[:i], surface[i:]


def annotate_furigana(text: str) -> list[dict]:
    """
    Tokenize văn bản tiếng Nhật và trả về list segment.
    """
    if not text or not text.strip():
        return [{"text": text, "ruby": None}]

    tagger = get_tagger()
    segments: list[dict] = []

    for token in tagger(text):
        surface = token.surface
        raw_kana = getattr(token.feature, "kana", None) or ""
        reading = _katakana_to_hiragana(raw_kana)

        if not reading or not KANJI_PATTERN.search(surface):
            segments.append({"text": surface, "ruby": None})
            continue

        if reading == surface:
            segments.append({"text": surface, "ruby": None})
            continue

        kanji_prefix, hira_suffix = _split_okurigana(surface)

        if hira_suffix and reading.endswith(hira_suffix):
            kanji_reading = reading[: -len(hira_suffix)]
            if kanji_reading:
                segments.append({"text": kanji_prefix, "ruby": kanji_reading})
                segments.append({"text": hira_suffix, "ruby": None})
            else:
                segments.append({"text": surface, "ruby": reading})
        else:
            segments.append({"text": surface, "ruby": reading})

    return segments


SIMPLIFIED_TO_JAPANESE_KANJI = {
    "远": "遠",
    "近": "近",
    "语": "語",
    "话": "話",
    "读": "読",
    "写": "書",
    "学": "学",
    "气": "気",
    "车": "車",
    "电": "電",
    "见": "見",
    "买": "買",
    "卖": "売",
    "会": "会",
    "国": "国",
    "时": "時",
    "间": "間",
    "对": "対",
    "发": "発",
    "来": "来",
    "东": "東",
    "广": "広",
    "开": "開",
    "关": "関",
    "头": "頭",
}


@lru_cache(maxsize=1)
def _load_hanviet_map() -> dict[str, str]:
    hanviet_map: dict[str, str] = {}
    if HANVIET_MAP_PATH.exists():
        with HANVIET_MAP_PATH.open(encoding="utf-8") as file:
            hanviet_map.update(json.load(file))
    if HANVIET_OVERRIDES_PATH.exists():
        with HANVIET_OVERRIDES_PATH.open(encoding="utf-8") as file:
            hanviet_map.update(json.load(file))
    return hanviet_map


def get_hanviet(dictionary_form: str) -> str:
    hanviet_map = _load_hanviet_map()
    readings = []
    for char in dictionary_form:
        reading = hanviet_map.get(char)
        if reading is None:
            reading = hanviet_map.get(KYUJITAI_FALLBACK.get(char, ""))
        if reading:
            readings.append(reading)
    return " ".join(readings)


@lru_cache(maxsize=1)
def _load_kanjidic() -> dict[str, dict]:
    if not KANJIDIC_PATH.exists():
        return {}
    with KANJIDIC_PATH.open(encoding="utf-8") as file:
        return json.load(file)


def get_kanji_details(kanji_chars: list[str]) -> dict[str, dict]:
    kanjidic = _load_kanjidic()
    result: dict[str, dict] = {}
    for char in kanji_chars:
        entry = kanjidic.get(char)
        if entry:
            result[char] = entry
    return result


@lru_cache(maxsize=1)
def _load_dictionary() -> list[dict[str, Any]]:
    if not DICTIONARY_PATH.exists():
        return []
    with DICTIONARY_PATH.open(encoding="utf-8") as file:
        return json.load(file)


@lru_cache(maxsize=1)
def _build_lookup_index() -> tuple[
    dict[str, list[dict[str, Any]]], dict[str, list[dict[str, Any]]]
]:
    by_dictionary_form: dict[str, list[dict[str, Any]]] = {}
    by_reading: dict[str, list[dict[str, Any]]] = {}

    for entry in _load_dictionary():
        dictionary_form = entry.get("dictionary_form")
        reading = entry.get("reading")
        if dictionary_form:
            by_dictionary_form.setdefault(dictionary_form, []).append(entry)
        if reading:
            by_reading.setdefault(reading, []).append(entry)

    return by_dictionary_form, by_reading


def _is_single_word(text: str) -> bool:
    return bool(text) and SENTENCE_PATTERN.search(text) is None


def _normalize_query(q: str) -> list[str]:
    query = q.strip()
    if not query:
        return []

    normalized: list[str] = [query]
    if LATIN_PATTERN.search(query):
        hiragana = romkan.to_hiragana(query.lower())
        if hiragana and hiragana not in normalized:
            normalized.append(hiragana)

    if _is_single_word(normalized[-1]):
        tagger = get_tagger()
        for token in tagger(normalized[-1]):
            if _pos1_of(token) in CONTENT_POS:
                lemma = _lemma_of(token)
                if lemma and lemma not in normalized:
                    normalized.append(lemma)
                break

    return normalized


def _format_furigana(dictionary_form: str, reading: str) -> str:
    if not reading or dictionary_form == reading:
        return dictionary_form
    return f"{dictionary_form}（{reading}）"


def _format_result(entry: dict[str, Any]) -> dict[str, Any]:
    dictionary_form = entry.get("dictionary_form") or ""
    reading = entry.get("reading") or ""
    meaning = entry.get("meaning_vi") or entry.get("meaning_en")
    kanji_chars = KANJI_PATTERN.findall(dictionary_form)

    return {
        "word": dictionary_form,
        "furigana": _format_furigana(dictionary_form, reading),
        "kanji": kanji_chars,
        "pos": entry.get("pos"),
        "meaning_vi": meaning,
        "jlpt_level": entry.get("jlpt_level"),
        "hanviet": get_hanviet(dictionary_form) or entry.get("hanviet") or None,
        "example_sentence": entry.get("example_sentence"),
        "kanji_details": get_kanji_details(kanji_chars) or None,
    }


def lookup_word(q: str) -> list[dict]:
    by_dictionary_form, by_reading = _build_lookup_index()
    matches: list[dict[str, Any]] = []
    seen: set[tuple[str, str]] = set()

    for query in _normalize_query(q):
        for entry in [*by_dictionary_form.get(query, []), *by_reading.get(query, [])]:
            key = (entry.get("dictionary_form") or "", entry.get("reading") or "")
            if key in seen:
                continue
            seen.add(key)
            matches.append(entry)

    return [_format_result(entry) for entry in matches]


def _fold(text: str) -> str:
    return "".join(
        ch
        for ch in unicodedata.normalize("NFD", text)
        if unicodedata.category(ch) != "Mn"
    )


@lru_cache(maxsize=1)
def _build_search_index() -> list[tuple[str, str, str, str, dict[str, Any]]]:
    """Chuẩn hóa dữ liệu một lần, các lần tra sau chỉ việc so chuỗi."""
    index = []
    for entry in _load_dictionary():
        word = str(entry.get("dictionary_form") or "")
        reading = str(entry.get("reading") or "")
        meaning = str(entry.get("meaning_vi") or "")
        text = "\0".join((word, reading, meaning)).casefold()
        index.append((word, reading, text, _fold(text), entry))
    return index


def lookup_words(
    q: str, limit: int = 20, offset: int = 0
) -> tuple[list[dict], dict[str, Any]]:
    """Lazy in-memory dictionary search; source JSON remains untouched."""
    started = time.perf_counter()
    index = _build_search_index()
    query = q.strip().casefold()
    if not query:
        return [], {"loaded": bool(index), "count": len(index)}
    folded_query = _fold(query)
    normalized = set(_normalize_query(q))
    exact: list[dict[str, Any]] = []
    partial: list[dict[str, Any]] = []
    for word, reading, text, folded, entry in index:
        if (word and word in normalized) or (reading and reading in normalized):
            exact.append(entry)
        elif query in text or folded_query in folded:
            partial.append(entry)
    found = exact + partial
    selected = found[offset : offset + limit]
    formatted = [_format_result(entry) for entry in selected]
    elapsed_ms = round((time.perf_counter() - started) * 1000, 1)
    return formatted, {
        "loaded": True,
        "count": len(index),
        "elapsed_ms": elapsed_ms,
        "first_lookup_over_3s": elapsed_ms > 3000,
    }


def lookup_kanji(character: str) -> dict[str, Any] | None:
    return _load_kanjidic().get(character)


def _build_enrich_messages(request: VocabEnrichRequest) -> list[dict[str, str]]:
    system_prompt = """Bạn là chuyên gia ngôn ngữ tiếng Nhật và khảo thí luyện thi JLPT.
Nhiệm vụ của bạn là phân tích từ vựng mục tiêu thật sâu sắc, chuẩn xác về mặt ngữ nghĩa và văn hóa doanh nghiệp/đời sống Nhật Bản.

QUY TẮC BẮT BUỘC:
1. NGÔN NGỮ: 100% phần dịch nghĩa, giải thích ngữ cảnh, sắc thái, lý do nhầm lẫn và giải thích đáp án trắc nghiệm PHẢI VIẾT BẰNG TIẾNG VIỆT HOÀN TOÀN. TUYỆT ĐỐI KHÔNG dùng chữ Hán giản thể Trung Quốc và KHÔNG tự ý chêm phiên âm Romaji.
2. CHUẨN KANJI: Từ vựng tiếng Nhật luôn dùng chuẩn Kanji Shinjitai của Nhật Bản kèm cách đọc Furigana Hiragana chuẩn.
3. BẮT BUỘC ĐẦY ĐỦ CÁC TRƯỜNG DỮ LIỆU (TUYỆT ĐỐI CẤM ĐỂ MẢNG RỖNG):
   - "synonyms": Danh sách các từ đồng nghĩa, mỗi từ là một object gồm: {"word": "...", "reading": "...", "meaning": "..."}.
   - "antonyms": Danh sách các từ trái nghĩa, mỗi từ là một object gồm: {"word": "...", "reading": "...", "meaning": "..."}.
   - "nuance_note": Đi thẳng vào bản chất: Đối tượng sử dụng, cấp bậc, tính trang trọng, văn cảnh tự nhiên và các kết hợp từ (collocations) chuẩn mực.
   - "confusable_words": Danh sách chuỗi so sánh rạch ròi ranh giới giữa các từ tương đồng.
4. QUY TẮC BẮT BUỘC CHO MINI QUIZ (TRẮC NGHIỆM TỪ VỰNG):
   - ĐÂY LÀ BÀI TEST TỪ VỰNG, TUYỆT ĐỐI CẤM RA BÀI TEST TRỢ TỪ.
   - Chỗ trống '___' BẮT BUỘC phải là vị trí của chính từ đang xét.
   - "question_text": Câu hỏi tiếng Nhật có chứa '___'.
   - 4 phương án (option_a, option_b, option_c, option_d) PHẢI LÀ 4 TỪ TIẾNG NHẬT có liên quan.
   - "correct_option": Chữ cái (A, B, C hoặc D) chứa đáp án đúng.
   - "explanation": Giải thích chi tiết bằng tiếng Việt."""

    user_prompt = f"""Hãy phân tích chuyên sâu từ vựng tiếng Nhật sau:
- Từ mục tiêu: "{request.word}"
- Cấp độ JLPT: "{request.jlpt_level}"

YÊU CẦU:
- "synonyms" và "antonyms" phải là danh sách các object: [{{"word": "...", "reading": "...", "meaning": "..."}}].
- Trong "mini_quiz", trường câu hỏi BẮT BUỘC đặt tên key là "question_text"."""

    return [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt},
    ]


def _clean_chinese_characters(text: str) -> str:
    """Tự động thay thế chữ Hán giản thể sang Kanji tiếng Nhật."""
    if not isinstance(text, str):
        return text
    for simp, jpn in SIMPLIFIED_TO_JAPANESE_KANJI.items():
        text = text.replace(simp, jpn)
    return text


def _sanitize_enrich_dict(data: Any) -> Any:
    """Làm sạch JSON trả về từ LLM và chuẩn hóa kiểu dữ liệu confusable_words."""
    if isinstance(data, dict):
        cleaned = {}
        for k, v in data.items():
            if k == "confusable_words" and isinstance(v, list):
                norm_list = []
                for item in v:
                    if isinstance(item, dict):
                        word = item.get("word", "")
                        reading = item.get("reading", "")
                        meaning = item.get("meaning", "")
                        norm_list.append(f"{word} ({reading}) - {meaning}".strip(" -"))
                    elif isinstance(item, str):
                        norm_list.append(_clean_chinese_characters(item))
                cleaned[k] = norm_list
            else:
                cleaned[k] = _sanitize_enrich_dict(v)
        return cleaned
    elif isinstance(data, list):
        return [_sanitize_enrich_dict(item) for item in data]
    elif isinstance(data, str):
        return _clean_chinese_characters(data)
    return data


def _normalize_enrich_data_for_schema(data: dict[str, Any]) -> dict[str, Any]:
    """
    Chuẩn hóa cấu trúc trả về từ LLM để đảm bảo khớp 100% với Pydantic VocabEnrichSchema.
    """
    if not isinstance(data, dict):
        return data

    def _normalize_word_items(items: Any) -> list[dict[str, str]]:
        if not isinstance(items, list):
            return []
        result: list[dict[str, str]] = []
        for item in items:
            if isinstance(item, dict):
                result.append(
                    {
                        "word": str(item.get("word") or item.get("vocab") or ""),
                        "reading": str(item.get("reading") or item.get("kana") or ""),
                        "meaning": str(
                            item.get("meaning") or item.get("meaning_vi") or ""
                        ),
                    }
                )
            elif isinstance(item, str):
                result.append(
                    {
                        "word": item,
                        "reading": "",
                        "meaning": "",
                    }
                )
        return result

    # 1. Chuẩn hóa synonyms & antonyms
    data["synonyms"] = _normalize_word_items(data.get("synonyms"))
    data["antonyms"] = _normalize_word_items(data.get("antonyms"))

    # 2. Chuẩn hóa mini_quiz
    quiz = data.get("mini_quiz")
    if isinstance(quiz, dict):
        # Đổi 'question' -> 'question_text' nếu model trả về sai tên key
        if "question_text" not in quiz and "question" in quiz:
            quiz["question_text"] = quiz.pop("question")
        elif "question_text" not in quiz:
            quiz["question_text"] = "次の文の（ ）に入る最も適当なものを選びなさい。"

        # Đảm bảo có đầy đủ 4 options
        quiz.setdefault("option_a", "A")
        quiz.setdefault("option_b", "B")
        quiz.setdefault("option_c", "C")
        quiz.setdefault("option_d", "D")
        quiz.setdefault("correct_option", "A")
        quiz.setdefault("explanation", "")

    # 3. Đảm bảo nuance_note không bị None
    if not data.get("nuance_note"):
        data["nuance_note"] = "Chưa có ghi chú sắc thái chi tiết."

    return data


async def enrich_word(request: VocabEnrichRequest) -> VocabEnrichSchema:
    messages = _build_enrich_messages(request)
    json_schema = VocabEnrichSchema.model_json_schema()

    raw_dict = await ai_client.chat_json(
        messages=messages,
        temperature=0.2,
        ollama_schema=json_schema,
        num_predict=1200,
    )

    cleaned_dict = _sanitize_enrich_dict(raw_dict)
    normalized_dict = _normalize_enrich_data_for_schema(cleaned_dict)

    return VocabEnrichSchema.model_validate(normalized_dict)
