from __future__ import annotations

import argparse
import json
import logging
import sys
import time
from pathlib import Path
from typing import Any

from pydantic import BaseModel, Field


ROOT_DIR = Path(__file__).resolve().parents[1]
DICTIONARY_PATH = ROOT_DIR / "app" / "data" / "dictionary_full.json"

sys.path.insert(0, str(ROOT_DIR))

from app.core.ai import generate_structured_ai  # noqa: E402


logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
logger = logging.getLogger(__name__)


class TranslationBatchSchema(BaseModel):
    translations: list[str] = Field(
        description="Vietnamese translations in exactly the same order as the input words."
    )


def _load_dictionary(path: Path) -> list[dict[str, Any]]:
    with path.open(encoding="utf-8") as file:
        return json.load(file)


def _write_dictionary(path: Path, entries: list[dict[str, Any]]) -> None:
    path.write_text(json.dumps(entries, ensure_ascii=False, indent=2), encoding="utf-8")


def _chunks(items: list[tuple[int, dict[str, Any]]], size: int) -> list[list[tuple[int, dict[str, Any]]]]:
    return [items[index:index + size] for index in range(0, len(items), size)]


def _build_prompt(batch: list[tuple[int, dict[str, Any]]]) -> str:
    lines = []
    for position, (_, entry) in enumerate(batch, start=1):
        lines.append(
            "\n".join(
                [
                    f"{position}. dictionary_form: {entry.get('dictionary_form')}",
                    f"   reading: {entry.get('reading')}",
                    f"   meaning_en: {entry.get('meaning_en')}",
                    f"   pos: {entry.get('pos')}",
                    f"   jlpt_level: {entry.get('jlpt_level')}",
                    f"   hanviet: {entry.get('hanviet')}",
                ]
            )
        )

    return f"""Bạn là biên tập viên từ điển Nhật-Việt cho người học JLPT.

Dịch meaning_en của từng mục dưới đây sang tiếng Việt tự nhiên, ngắn gọn, dễ hiểu.
Không dịch từng chữ máy móc. Có thể dùng ngữ cảnh dictionary_form, reading, pos,
hanviet để chọn nghĩa phù hợp.

Yêu cầu bắt buộc:
- Trả về JSON đúng schema TranslationBatchSchema.
- translations phải có đúng {len(batch)} phần tử.
- Thứ tự bản dịch phải khớp chính xác thứ tự danh sách bên dưới.
- Mỗi bản dịch là một chuỗi ngắn; nếu có nhiều nghĩa phổ biến, nối bằng "; ".
- Không thêm số thứ tự, không thêm giải thích.

Danh sách từ:
{chr(10).join(lines)}
"""


def _translate_batch(batch: list[tuple[int, dict[str, Any]]]) -> list[str]:
    result = generate_structured_ai(
        prompt=_build_prompt(batch),
        response_schema=TranslationBatchSchema,
        temperature=0.2,
    )
    translations = [item.strip() for item in result.translations]
    if len(translations) != len(batch):
        raise ValueError(
            f"Expected {len(batch)} translations, got {len(translations)}."
        )
    return translations


def translate_dictionary_vi(
    dictionary_path: Path = DICTIONARY_PATH,
    batch_size: int = 25,
    max_batches: int | None = None,
    skip_existing: bool = False,
) -> None:
    started_at = time.perf_counter()
    entries = _load_dictionary(dictionary_path)
    indexed_entries = list(enumerate(entries))
    entries_to_translate = [
        entry
        for _, entry in indexed_entries
        if entry.get("jlpt_level") is not None
        and not (skip_existing and entry.get("meaning_vi"))
    ]
    logger.info("Entries to translate after JLPT filter: %s", len(entries_to_translate))
    indexed_entries_to_translate = [
        (index, entry)
        for index, entry in indexed_entries
        if entry.get("jlpt_level") is not None
        and not (skip_existing and entry.get("meaning_vi"))
    ]
    batches = _chunks(indexed_entries_to_translate, batch_size)
    if max_batches is not None:
        batches = batches[:max_batches]

    success_count = 0
    failed_count = 0

    logger.info("Total JLPT entries to translate: %s", len(entries_to_translate))
    logger.info("Batch size: %s", batch_size)
    logger.info("Total batches: %s", len(batches))
    logger.info("Skip existing translations: %s", skip_existing)

    for batch_number, batch in enumerate(batches, start=1):
        try:
            translations = _translate_batch(batch)
        except Exception as exc:
            failed_count += 1
            for index, _ in batch:
                entries[index]["meaning_vi"] = None
            logger.exception(
                "Skipped batch %s/%s (entries %s-%s): %s",
                batch_number,
                len(batches),
                batch[0][0],
                batch[-1][0],
                exc,
            )
            continue

        for (index, _), translation in zip(batch, translations):
            entries[index]["meaning_vi"] = translation or None

        success_count += 1
        _write_dictionary(dictionary_path, entries)
        logger.info("Translated batch %s/%s", batch_number, len(batches))

    _write_dictionary(dictionary_path, entries)
    elapsed_seconds = time.perf_counter() - started_at

    logger.info("Successful batches: %s", success_count)
    logger.info("Failed batches: %s", failed_count)
    logger.info("Total elapsed time: %.2f seconds", elapsed_seconds)


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Translate JLPT entries in app/data/dictionary_full.json to Vietnamese."
    )
    parser.add_argument(
        "--dictionary",
        type=Path,
        default=DICTIONARY_PATH,
        help="Path to dictionary_full.json.",
    )
    parser.add_argument(
        "--batch-size",
        type=int,
        default=25,
        help="Number of JLPT entries per AI request.",
    )
    parser.add_argument(
        "--max-batches",
        type=int,
        default=None,
        help="Maximum number of batches to process in this run.",
    )
    parser.add_argument(
        "--skip-existing",
        action="store_true",
        help="Skip JLPT entries that already have meaning_vi.",
    )
    args = parser.parse_args()

    if args.batch_size <= 0:
        raise ValueError("--batch-size must be greater than 0.")
    if args.max_batches is not None and args.max_batches <= 0:
        raise ValueError("--max-batches must be greater than 0.")

    translate_dictionary_vi(
        dictionary_path=args.dictionary,
        batch_size=args.batch_size,
        max_batches=args.max_batches,
        skip_existing=args.skip_existing,
    )


if __name__ == "__main__":
    main()
