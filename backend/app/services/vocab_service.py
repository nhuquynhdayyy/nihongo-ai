from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path
from typing import Any

import romkan

from app.core.ai import ai_client
from app.core.config import settings
from app.schemas.vocab import VocabEnrichRequest, VocabEnrichSchema, VocabMiniQuizSchema  # noqa: F401
from app.services.nlp_tokenizer import CONTENT_POS, KANJI_PATTERN, _lemma_of, _pos1_of, get_tagger


HANVIET_MAP_PATH = Path(__file__).resolve().parents[1] / "data" / "hanviet_map.json"
HANVIET_OVERRIDES_PATH = Path(__file__).resolve().parents[1] / "data" / "hanviet_overrides.json"
DICTIONARY_PATH = Path(__file__).resolve().parents[1] / "data" / "dictionary_full.json"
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
SENTENCE_PATTERN = re.compile(r"[\s。！？!?、,.，]")

# Bảng ánh xạ chuyển đổi chữ Hán giản thể Trung Quốc sang Kanji chuẩn Nhật (Shinjitai)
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
def _load_dictionary() -> list[dict[str, Any]]:
    if not DICTIONARY_PATH.exists():
        return []

    with DICTIONARY_PATH.open(encoding="utf-8") as file:
        return json.load(file)


@lru_cache(maxsize=1)
def _build_lookup_index() -> tuple[dict[str, list[dict[str, Any]]], dict[str, list[dict[str, Any]]]]:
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

    return {
        "word": dictionary_form,
        "furigana": _format_furigana(dictionary_form, reading),
        "kanji": KANJI_PATTERN.findall(dictionary_form),
        "meaning_vi": meaning,
        "jlpt_level": entry.get("jlpt_level"),
        "hanviet": entry.get("hanviet") or get_hanviet(dictionary_form) or None,
        "example_sentence": entry.get("example_sentence"),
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


def _build_enrich_messages(request: VocabEnrichRequest) -> list[dict[str, str]]:
    system_prompt = """Bạn là trợ lý tiếng Nhật chuyên sâu cho người Việt học JLPT.
Quy tắc bất biến:
1. Mọi phần dịch nghĩa, giải thích ngữ pháp, giải thích câu hỏi (meaning, nuance_note, explanation) BẮT BUỘC viết 100% bằng TIẾNG VIỆT HOÀN TOÀN. Tuyệt đối KHÔNG viết tiếng Trung Quốc (không dùng giản thể, không xuất hiện từ tiếng Trung như 亲近, 接近).
2. Kanji luôn dùng chuẩn tiếng Nhật (Shinjitai), ví dụ: 遠さ, 気, 勉強 (cấm dùng 远, 气, 学习).
3. Trong mini_quiz:
   - Câu hỏi question_text PHẢI tự nhiên và TUÂN THỦ NGHIÊM NGẶT ngữ pháp tiếng Nhật:
     + Nếu từ là danh từ (như 〜さ, 〜み): Thường đi kèm trợ từ (〜の [từ] が..., [từ] を感じる, [từ] がある). TUYỆT ĐỐI KHÔNG ghép dạng cụt ngủn sai ngữ pháp như "〜から [danh từ] です".
     + Nếu từ là tính từ hoặc động từ: Chia đúng thể ngữ pháp trong câu.
   - Đáp án đúng (correct_option) bắt buộc phải là từ vựng đang xét.

Ví dụ mẫu chuẩn:
Input: word="近さ", jlpt_level="N4"
Output JSON:
{
  "synonyms": [{"word": "間近", "reading": "まぢか", "meaning": "sự gần kề, cận kề"}],
  "antonyms": [{"word": "遠さ", "reading": "とおさ", "meaning": "độ xa, khoảng cách xa"}],
  "nuance_note": "近さ (ちかさ) là danh từ biểu thị mức độ gần gũi về khoảng cách địa lý hoặc thời gian.",
  "confusable_words": [{"word": "近い", "reading": "ちかい", "meaning": "gần (tính từ đuôi i)"}],
  "mini_quiz": {
    "question_text": "駅からの___がこのアパートの一番の魅力です。",
    "option_a": "近さ",
    "option_b": "近い",
    "option_c": "近く",
    "option_d": "近所",
    "correct_option": "A",
    "explanation": "Đứng sau trợ từ 'の' và làm chủ ngữ cho vị ngữ phía sau nên cần một danh từ '近さ' (sự gần)."
  }
}"""

    user_prompt = f"""Hãy phân tích từ vựng sau và trả về JSON theo đúng định dạng trên:
- word: "{request.word}"
- jlpt_level: "{request.jlpt_level}"

Nhắc lại: Giữ nguyên Kanji "{request.word}", không đổi thành chữ Hán giản thể. meaning, nuance_note và explanation phải là TIẾNG VIỆT 100%."""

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
    """Đệ quy làm sạch toàn bộ JSON trả về từ LLM."""
    if isinstance(data, dict):
        return {k: _sanitize_enrich_dict(v) for k, v in data.items()}
    elif isinstance(data, list):
        return [_sanitize_enrich_dict(item) for item in data]
    elif isinstance(data, str):
        return _clean_chinese_characters(data)
    return data


async def enrich_word(request: VocabEnrichRequest) -> VocabEnrichSchema:
    messages = _build_enrich_messages(request)
    json_schema = VocabEnrichSchema.model_json_schema()

    raw_dict = await ai_client.chat_json(
        messages=messages,
        temperature=0.1,
        ollama_schema=json_schema,
    )

    # Lọc sạch chữ Hán giản thể trước khi validate schema
    cleaned_dict = _sanitize_enrich_dict(raw_dict)

    return VocabEnrichSchema.model_validate(cleaned_dict)