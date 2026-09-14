"""
Build app/data/kanjidic.json từ KANJIDIC2 XML (EDRDG).

Output format:
    {
        "食": {"onyomi": ["ショク", "ジキ"], "kunyomi": ["た.べる", "く.う"]},
        ...
    }

Chạy:
    python scripts/build_kanjidic_data.py
    python scripts/build_kanjidic_data.py --url <custom-url>
    python scripts/build_kanjidic_data.py --local kanjidic2.xml.gz

Note:
  - Onyomi lưu dạng Katakana (chuẩn KANJIDIC2).
  - Kunyomi lưu nguyên dạng, giữ dấu '.' phân cách okurigana
    (ví dụ: 'た.べる' — phần trước '.' là gốc, phần sau là okurigana).
  - Chỉ ghi entry nếu có ít nhất 1 trong 2 loại reading.
"""
from __future__ import annotations

import argparse
import gzip
import json
import logging
import shutil
import sys
import tempfile
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT_DIR / "app" / "data"
OUTPUT_PATH = DATA_DIR / "kanjidic.json"

KANJIDIC2_URL = "https://www.edrdg.org/kanjidic/kanjidic2.xml.gz"

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
logger = logging.getLogger(__name__)


def _download_gz(url: str, dest: Path) -> Path:
    logger.info("Downloading %s …", url)
    request = urllib.request.Request(
        url,
        headers={"User-Agent": "nihongo-ai-kanjidic-builder"},
    )
    with urllib.request.urlopen(request) as response, dest.open("wb") as out:
        shutil.copyfileobj(response, out)
    logger.info("Saved to %s (%d bytes)", dest, dest.stat().st_size)
    return dest


def _open_source(path: Path):
    """Trả về file-like object đã giải nén (hỗ trợ .gz và plain XML)."""
    if path.suffix == ".gz":
        return gzip.open(path, "rb")
    return path.open("rb")


def parse_kanjidic2(source_path: Path) -> dict[str, dict]:
    """
    Parse KANJIDIC2 XML bằng iterparse (stream) để tiết kiệm RAM.
    Trả về dict {literal: {onyomi: list[str], kunyomi: list[str]}}.
    """
    result: dict[str, dict] = {}
    current: dict | None = None
    literal: str | None = None

    with _open_source(source_path) as file:
        for event, elem in ET.iterparse(file, events=("start", "end")):
            tag = elem.tag

            if event == "start":
                if tag == "character":
                    current = {"onyomi": [], "kunyomi": []}
                    literal = None

            elif event == "end":
                if tag == "literal" and current is not None:
                    literal = elem.text

                elif tag == "reading" and current is not None:
                    r_type = elem.get("r_type", "")
                    value = (elem.text or "").strip()
                    if value:
                        if r_type == "ja_on":
                            current["onyomi"].append(value)
                        elif r_type == "ja_kun":
                            current["kunyomi"].append(value)

                elif tag == "character":
                    if literal and current and (current["onyomi"] or current["kunyomi"]):
                        result[literal] = current
                    # Giải phóng bộ nhớ element đã xử lý
                    elem.clear()
                    current = None
                    literal = None

    return result


def build_kanjidic_data(
    url: str = KANJIDIC2_URL,
    local_path: Path | None = None,
    output_path: Path = OUTPUT_PATH,
) -> dict[str, dict]:
    DATA_DIR.mkdir(parents=True, exist_ok=True)

    if local_path and local_path.exists():
        source = local_path
        logger.info("Using local file: %s", source)
    else:
        with tempfile.TemporaryDirectory() as tmp_dir:
            gz_path = Path(tmp_dir) / "kanjidic2.xml.gz"
            _download_gz(url, gz_path)
            # Giải nén sang thư mục tạm để iterparse đọc lại nhiều lần nếu cần
            xml_path = Path(tmp_dir) / "kanjidic2.xml"
            with gzip.open(gz_path, "rb") as gz_in, xml_path.open("wb") as xml_out:
                shutil.copyfileobj(gz_in, xml_out)
            source = xml_path
            logger.info("Parsing KANJIDIC2 XML (%d bytes)…", source.stat().st_size)
            result = parse_kanjidic2(source)

        output_path.write_text(
            json.dumps(result, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        logger.info(
            "Wrote %d kanji entries → %s (%d bytes)",
            len(result),
            output_path,
            output_path.stat().st_size,
        )
        return result

    # Local path
    logger.info("Parsing KANJIDIC2 from local source…")
    result = parse_kanjidic2(source)
    output_path.write_text(
        json.dumps(result, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    logger.info(
        "Wrote %d kanji entries → %s (%d bytes)",
        len(result),
        output_path,
        output_path.stat().st_size,
    )
    return result


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Build app/data/kanjidic.json from KANJIDIC2 XML (EDRDG)."
    )
    parser.add_argument(
        "--url",
        default=KANJIDIC2_URL,
        help=f"URL to kanjidic2.xml.gz. Default: {KANJIDIC2_URL}",
    )
    parser.add_argument(
        "--local",
        type=Path,
        default=None,
        help="Path to local kanjidic2.xml or .xml.gz (skips download).",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=OUTPUT_PATH,
        help=f"Output path. Default: {OUTPUT_PATH}",
    )
    args = parser.parse_args()

    result = build_kanjidic_data(
        url=args.url,
        local_path=args.local,
        output_path=args.output,
    )
    # Summary
    on_only = sum(1 for v in result.values() if v["onyomi"] and not v["kunyomi"])
    kun_only = sum(1 for v in result.values() if not v["onyomi"] and v["kunyomi"])
    both = sum(1 for v in result.values() if v["onyomi"] and v["kunyomi"])
    logger.info("  Both on+kun : %d", both)
    logger.info("  On only     : %d", on_only)
    logger.info("  Kun only    : %d", kun_only)


if __name__ == "__main__":
    main()
