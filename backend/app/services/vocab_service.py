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
from app.services.nlp_tokenizer import (
    CONTENT_POS, KANJI_PATTERN,
    _lemma_of, _pos1_of, get_tagger,
)

HANVIET_MAP_PATH = Path(__file__).resolve().parents[1] / "data" / "hanviet_map.json"
HANVIET_OVERRIDES_PATH = Path(__file__).resolve().parents[1] / "data" / "hanviet_overrides.json"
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
        chr(ord(ch) - 0x60) if 0x30A1 <= ord(ch) <= 0x30F6 else ch
        for ch in text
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


def _build_enrich_messages(request: VocabEnrichRequest) -> list[dict[str, str]]:
    system_prompt = """Bạn là chuyên gia ngôn ngữ tiếng Nhật và khảo thí luyện thi JLPT.
Nhiệm vụ của bạn là phân tích từ vựng mục tiêu thật sâu sắc, thực tế, hữu ích cho người học.

QUY TẮC CỐT LÕI:
1. Mọi phần dịch nghĩa, giải thích ngữ cảnh, sắc thái và giải thích đáp án trắc nghiệm BẮT BUỘC 100% VIẾT BẰNG TIẾNG VIỆT TỰ NHIÊN, DỄ HIỂU. Tuyệt đối KHÔNG dùng chữ Hán giản thể Trung Quốc.
2. Từ vựng tiếng Nhật luôn dùng chuẩn Shinjitai (chữ Hán hiện đại của Nhật Bản).
3. KHÔNG ĐƯỢC để trống dữ liệu. Bắt buộc cung cấp đầy đủ:
   - synonyms (Từ đồng nghĩa/gần nghĩa): 1-3 từ, mỗi từ gồm {"word": str, "reading": str, "meaning": str}.
   - antonyms (Từ trái nghĩa/ngược sắc thái): 1-3 từ, mỗi từ gồm {"word": str, "reading": str, "meaning": str}.
   - nuance_note: Phân tích sâu 2-3 câu: Hoàn cảnh sử dụng, mức độ trang trọng (văn nói/văn viết), các kết hợp từ hay gặp (collocations).
   - confusable_words: Danh sách các chuỗi (string) chỉ rõ từ dễ nhầm kèm lý do. Định dạng: "Từ_Kanji (cách đọc) - lý do dễ nhầm".
   - mini_quiz: Một câu trắc nghiệm điền từ vào chỗ trống (dấu ___). Dấu ___ CHÍNH LÀ VỊ TRÍ CỦA TỪ ĐANG XÉT. 4 phương án A, B, C, D phải là 4 từ tiếng Nhật dễ gây nhầm lẫn để người học chọn đúng từ mục tiêu trong ngữ cảnh cụ thể.

VÍ DỤ MẪU:
Input: word="毎日", jlpt_level="N5"
Output JSON:
{
  "synonyms": [
    {"word": "日々", "reading": "ひび", "meaning": "ngày ngày, từng ngày một"},
    {"word": "日常", "reading": "にちじょう", "meaning": "thường ngày, thường nhật"}
  ],
  "antonyms": [
    {"word": "たまに", "reading": "たまに", "meaning": "thỉnh thoảng, hiếm khi"},
    {"word": "時々", "reading": "ときどき", "meaning": "đôi khi, thỉnh thoảng"}
  ],
  "nuance_note": "毎日 diễn tả tần suất diễn ra đều đặn không ngắt quãng ngày nào. Thường đứng đầu câu hoặc làm phó từ bổ nghĩa trực tiếp cho động từ chỉ thói quen mà không cần thêm trợ từ に.",
  "confusable_words": [
    "日々 (ひび) - Nhấn mạnh dòng chảy thời gian từng ngày trôi qua, mang tính văn chương hơn",
    "毎度 (まいど) - Mang nghĩa 'mỗi lần', hay dùng trong ngữ cảnh kinh doanh, chào khách hàng",
    "日頃 (ひごろ) - Chỉ thói quen thông thường trong cuộc sống hằng ngày"
  ],
  "mini_quiz": {
    "question_text": "健康のために、___ 朝6時に起きてジョギングをしています。",
    "option_a": "毎日",
    "option_b": "毎度",
    "option_c": "日々",
    "option_d": "日頃",
    "correct_option": "A",
    "explanation": "Để diễn tả thói quen lặp lại đều đặn mỗi ngày (朝6時に起きて), ta dùng '毎日'. '毎度' dùng cho mỗi lần phục vụ/gặp mặt, '日々' mang tính chiêm nghiệm thời gian."
  }
}"""

    user_prompt = f"""Hãy phân tích chuyên sâu từ vựng tiếng Nhật sau:
- word: "{request.word}"
- jlpt_level: "{request.jlpt_level}"

YÊU CẦU:
- Bắt buộc trả về đúng cấu trúc JSON, không để trống trường nào.
- confusable_words phải là danh sách các chuỗi (list of string).
- Dấu ___ trong mini_quiz bắt buộc là vị trí của "{request.word}", và 3 phương án nhiễu phải là các từ gần nghĩa hoặc dễ gây nhầm lẫn để thử thách người học."""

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
            # Chuẩn hóa nếu model lỡ trả về list dict cho confusable_words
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


async def enrich_word(request: VocabEnrichRequest) -> VocabEnrichSchema:
    messages = _build_enrich_messages(request)
    json_schema = VocabEnrichSchema.model_json_schema()

    raw_dict = await ai_client.chat_json(
        messages=messages,
        temperature=0.2,
        ollama_schema=json_schema,
    )

    cleaned_dict = _sanitize_enrich_dict(raw_dict)
    return VocabEnrichSchema.model_validate(cleaned_dict)