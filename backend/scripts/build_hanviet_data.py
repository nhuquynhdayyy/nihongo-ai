from __future__ import annotations

import argparse
import json
import logging
import tempfile
import urllib.request
import zipfile
from pathlib import Path


UNIHAN_URL = "https://www.unicode.org/Public/UCD/latest/ucd/Unihan.zip"
ROOT_DIR = Path(__file__).resolve().parents[1]
OUTPUT_PATH = ROOT_DIR / "app" / "data" / "hanviet_map.json"

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
logger = logging.getLogger(__name__)


def _download_unihan_zip(destination: Path) -> Path:
    logger.info("Downloading Unihan.zip from %s", UNIHAN_URL)
    urllib.request.urlretrieve(UNIHAN_URL, destination)
    return destination


def _read_unihan_readings(source: Path | None) -> str:
    if source is None:
        with tempfile.TemporaryDirectory() as tmp_dir:
            zip_path = _download_unihan_zip(Path(tmp_dir) / "Unihan.zip")
            with zipfile.ZipFile(zip_path) as archive:
                return archive.read("Unihan_Readings.txt").decode("utf-8")

    source = source.resolve()
    if source.suffix.lower() == ".zip":
        with zipfile.ZipFile(source) as archive:
            return archive.read("Unihan_Readings.txt").decode("utf-8")

    return source.read_text(encoding="utf-8")


def _parse_hanviet_map(unihan_readings: str) -> dict[str, str]:
    hanviet_map: dict[str, str] = {}

    for line in unihan_readings.splitlines():
        if not line or line.startswith("#"):
            continue

        parts = line.split("\t")
        if len(parts) != 3:
            continue

        codepoint, field, value = parts
        if field != "kVietnamese":
            continue

        char = chr(int(codepoint.removeprefix("U+"), 16))
        readings = value.strip().lower().split()
        if readings:
            hanviet_map[char] = readings[0]

    return hanviet_map


def build_hanviet_data(source: Path | None = None, output_path: Path = OUTPUT_PATH) -> dict[str, str]:
    unihan_readings = _read_unihan_readings(source)
    hanviet_map = _parse_hanviet_map(unihan_readings)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(
        json.dumps(hanviet_map, ensure_ascii=False, indent=2, sort_keys=True),
        encoding="utf-8",
    )

    file_size = output_path.stat().st_size
    logger.info("Han-Viet characters: %s", len(hanviet_map))
    logger.info("Output file: %s (%s bytes)", output_path, file_size)
    return hanviet_map


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Build app/data/hanviet_map.json from Unicode Unihan kVietnamese readings."
    )
    parser.add_argument(
        "--source",
        type=Path,
        default=None,
        help="Path to Unihan_Readings.txt or Unihan.zip. If omitted, downloads the official Unihan.zip.",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=OUTPUT_PATH,
        help="Output JSON path. Defaults to backend/app/data/hanviet_map.json.",
    )
    args = parser.parse_args()
    build_hanviet_data(source=args.source, output_path=args.output)


if __name__ == "__main__":
    main()
