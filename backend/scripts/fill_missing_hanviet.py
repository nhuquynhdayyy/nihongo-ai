"""
Script chạy một lần: dùng Gemini điền Hán Việt cho tất cả Kanji JLPT còn thiếu.

Cách dùng:
    python scripts/fill_missing_hanviet.py

Kết quả: cập nhật app/data/hanviet_overrides.json với các chữ còn thiếu.
"""

from __future__ import annotations

import json
import re
import time
from pathlib import Path

# Thêm root vào sys.path để import được app
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.ai import generate_structured_ai
from pydantic import BaseModel

# ── Cấu hình ──────────────────────────────────────────────────────────────────
DATA_DIR   = Path(__file__).resolve().parents[1] / "app" / "data"
OVERRIDES  = DATA_DIR / "hanviet_overrides.json"
JLPT_PATH  = DATA_DIR / "jlpt_wordlist.json"
HV_MAP_PATH = DATA_DIR / "hanviet_map.json"
KANJI_RE   = re.compile(r"[\u4E00-\u9FFF]")
BATCH_SIZE = 30   # số ký tự mỗi lần gọi Gemini
SLEEP_SEC  = 1.5  # nghỉ giữa các batch để tránh rate-limit

KYUJITAI_FALLBACK = {
    "学": "學", "気": "氣", "実": "實", "悪": "惡", "対": "對",
    "広": "廣", "発": "發", "来": "來", "転": "轉", "覚": "覺",
    "楽": "樂", "帰": "歸", "経": "經", "訳": "譯", "数": "數",
    "辺": "邊", "縁": "緣", "応": "應", "済": "濟", "続": "續",
    "円": "圓", "遅": "遲",
}

# ── Schema cho Gemini ──────────────────────────────────────────────────────────
class KanjiReading(BaseModel):
    kanji: str
    hanviet: str

class HanVietBatch(BaseModel):
    """Danh sách cặp Kanji - âm Hán Việt."""
    readings: list[KanjiReading]


# ── Hàm tiện ích ──────────────────────────────────────────────────────────────
def load_json(path: Path) -> dict:
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def save_json(path: Path, data: dict) -> None:
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    print(f"  → Đã lưu {path.name} ({len(data)} entries)")


def find_missing_kanji(hv_map: dict, jlpt: dict) -> list[str]:
    """Tìm tất cả Kanji JLPT chưa có trong map (kể cả sau Kyujitai fallback)."""
    missing = set()
    for words in jlpt.values():
        for word in words:
            for ch in KANJI_RE.findall(word):
                if ch not in hv_map and KYUJITAI_FALLBACK.get(ch, "") not in hv_map:
                    missing.add(ch)
    return sorted(missing)


def build_prompt(chars: list[str]) -> str:
    chars_str = "、".join(chars)
    return f"""Cho các chữ Kanji/Hán tự sau: {chars_str}

Hãy trả về cách đọc Hán Việt (âm Hán Việt tiếng Việt) cho từng chữ.

YÊU CẦU:
- Mỗi chữ trả về 1 âm đọc Hán Việt CHÍNH (phổ biến nhất trong tiếng Việt)
- Chữ thường, có dấu tiếng Việt đầy đủ (ví dụ: thiết, tuyến, truyền)
- Nếu chữ có nhiều âm, chọn âm phổ biến nhất khi dùng trong từ ghép
- Trả về dạng dict: key là ký tự Kanji, value là âm Hán Việt"""


# ── Main ───────────────────────────────────────────────────────────────────────
def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    print("=== Fill Missing Han Viet ===\n")

    hv_map    = load_json(HV_MAP_PATH)
    overrides = load_json(OVERRIDES)
    jlpt      = load_json(JLPT_PATH)

    # Kết hợp map + overrides để tránh generate trùng
    combined = {**hv_map, **overrides}
    missing  = find_missing_kanji(combined, jlpt)

    if not missing:
        print("✅ Tất cả Kanji JLPT đã có Hán Việt đầy đủ!")
        return

    print(f"Tìm thấy {len(missing)} Kanji còn thiếu. Bắt đầu gọi Gemini...\n")

    new_entries: dict[str, str] = {}
    batches = [missing[i:i+BATCH_SIZE] for i in range(0, len(missing), BATCH_SIZE)]

    for i, batch in enumerate(batches, 1):
        print(f"  Batch {i}/{len(batches)}: {''.join(batch)[:20]}...")
        try:
            result: HanVietBatch = generate_structured_ai(
                prompt=build_prompt(batch),
                response_schema=HanVietBatch,
                temperature=0.1,
            )
            for item in result.readings:
                ch, reading = item.kanji, item.hanviet
                if KANJI_RE.match(ch) and reading and ch in batch:
                    new_entries[ch] = reading.lower().strip()
                    print(f"    {ch} → {reading}")

        except Exception as e:
            print(f"    ⚠️  Lỗi batch {i}: {e}")

        time.sleep(SLEEP_SEC)

    if not new_entries:
        print("\n⚠️  Không thêm được entry nào.")
        return

    # Gộp vào overrides và lưu
    overrides.update(new_entries)
    save_json(OVERRIDES, dict(sorted(overrides.items())))
    print(f"\n✅ Xong! Thêm {len(new_entries)} entries mới vào hanviet_overrides.json")

    # Kiểm tra còn thiếu không
    combined_final = {**hv_map, **overrides}
    still_missing  = find_missing_kanji(combined_final, jlpt)
    if still_missing:
        print(f"⚠️  Vẫn còn {len(still_missing)} chữ chưa có (Gemini không generate được):")
        print("   ", "、".join(still_missing[:20]))
    else:
        print("✅ 100% Kanji JLPT đã có Hán Việt!")


if __name__ == "__main__":
    main()
