from __future__ import annotations

import argparse
import json
import logging
import re
import shutil
import sys
import tempfile
import urllib.request
import zipfile
from pathlib import Path
from typing import Any


ROOT_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT_DIR / "app" / "data"
RAW_PATH = DATA_DIR / "jmdict_raw.json"
OUTPUT_PATH = DATA_DIR / "dictionary_full.json"
JLPT_PATH = DATA_DIR / "jlpt_wordlist.json"
GITHUB_LATEST_RELEASE_API = "https://api.github.com/repos/scriptin/jmdict-simplified/releases/latest"

sys.path.insert(0, str(ROOT_DIR))

from app.services.vocab_service import get_hanviet  # noqa: E402


logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
logger = logging.getLogger(__name__)

KANJI_RE = re.compile(r"[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]")


def _download(url: str, destination: Path) -> Path:
    request = urllib.request.Request(url, headers={"User-Agent": "nihongo-ai-dictionary-builder"})
    with urllib.request.urlopen(request) as response, destination.open("wb") as file:
        shutil.copyfileobj(response, file)
    return destination


def _latest_jmdict_eng_asset_url() -> str:
    request = urllib.request.Request(
        GITHUB_LATEST_RELEASE_API,
        headers={
            "Accept": "application/vnd.github+json",
            "User-Agent": "nihongo-ai-dictionary-builder",
        },
    )
    with urllib.request.urlopen(request) as response:
        release = json.load(response)

    for asset in release.get("assets", []):
        name = asset.get("name", "")
        if re.fullmatch(r"jmdict-eng-[^/]+\.json\.zip", name):
            return asset["browser_download_url"]

    raise RuntimeError("Could not find jmdict-eng-*.json.zip in the latest release assets.")


def _download_raw_jmdict(raw_path: Path) -> Path:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    asset_url = _latest_jmdict_eng_asset_url()
    logger.info("Downloading JMdict JSON from %s", asset_url)

    with tempfile.TemporaryDirectory() as tmp_dir:
        zip_path = _download(asset_url, Path(tmp_dir) / "jmdict-eng.json.zip")
        with zipfile.ZipFile(zip_path) as archive:
            json_name = next(
                name for name in archive.namelist()
                if name.lower().endswith(".json") and not name.endswith("/")
            )
            raw_path.write_bytes(archive.read(json_name))

    logger.info("Saved raw JMdict to %s", raw_path)
    return raw_path


def _load_json(path: Path) -> Any:
    with path.open(encoding="utf-8") as file:
        return json.load(file)


def _build_jlpt_lookup(path: Path) -> dict[str, str]:
    jlpt_data = _load_json(path)
    lookup: dict[str, str] = {}

    for level, words in jlpt_data.items():
        for item in words:
            for variant in re.split(r"\s*;\s*|\s*、\s*", item):
                variant = variant.strip()
                if variant:
                    lookup.setdefault(variant, level)

    return lookup


def _has_kanji(text: str) -> bool:
    return bool(KANJI_RE.search(text))


def _pick_dictionary_form(word: dict[str, Any]) -> str:
    kanji_items = word.get("kanji", [])
    common_kanji = next((item["text"] for item in kanji_items if item.get("common")), None)
    if common_kanji:
        return common_kanji
    if kanji_items:
        return kanji_items[0]["text"]

    kana_items = word.get("kana", [])
    return kana_items[0]["text"] if kana_items else ""


def _pick_reading(word: dict[str, Any], dictionary_form: str) -> str:
    kana_items = word.get("kana", [])
    matching = [
        item for item in kana_items
        if item.get("appliesToKanji") == ["*"] or dictionary_form in item.get("appliesToKanji", [])
    ]
    candidates = matching or kana_items
    common_reading = next((item["text"] for item in candidates if item.get("common")), None)
    if common_reading:
        return common_reading
    return candidates[0]["text"] if candidates else ""


def _extract_meanings(word: dict[str, Any], limit: int = 3) -> list[str]:
    meanings: list[str] = []
    seen: set[str] = set()

    for sense in word.get("sense", []):
        for gloss in sense.get("gloss", []):
            if gloss.get("lang") != "eng":
                continue
            text = gloss.get("text", "").strip()
            if text and text not in seen:
                seen.add(text)
                meanings.append(text)
            if len(meanings) >= limit:
                return meanings

    return meanings


def _extract_pos(word: dict[str, Any]) -> list[str]:
    pos: list[str] = []
    seen: set[str] = set()

    for sense in word.get("sense", []):
        for tag in sense.get("partOfSpeech", []):
            if tag not in seen:
                seen.add(tag)
                pos.append(tag)

    return pos


def _resolve_jlpt_level(dictionary_form: str, reading: str, jlpt_lookup: dict[str, str]) -> str | None:
    return jlpt_lookup.get(dictionary_form) or jlpt_lookup.get(reading)


def _join_or_none(values: list[str]) -> str | None:
    return "; ".join(values) if values else None


def build_dictionary_data(
    raw_path: Path = RAW_PATH,
    output_path: Path = OUTPUT_PATH,
    download: bool = False,
) -> list[dict[str, Any]]:
    if download or not raw_path.exists():
        _download_raw_jmdict(raw_path)

    jmdict = _load_json(raw_path)
    jlpt_lookup = _build_jlpt_lookup(JLPT_PATH)
    entries: list[dict[str, Any]] = []

    for word in jmdict.get("words", []):
        dictionary_form = _pick_dictionary_form(word)
        reading = _pick_reading(word, dictionary_form)
        meanings = _extract_meanings(word)
        if not dictionary_form or not reading or not meanings:
            continue

        hanviet = get_hanviet(dictionary_form) if _has_kanji(dictionary_form) else ""
        entries.append(
            {
                "dictionary_form": dictionary_form,
                "reading": reading,
                "meaning_en": _join_or_none(meanings),
                "pos": _join_or_none(_extract_pos(word)),
                "jlpt_level": _resolve_jlpt_level(dictionary_form, reading, jlpt_lookup),
                "hanviet": hanviet or None,
            }
        )

    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(
        json.dumps(entries, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    total_entries = len(entries)
    jlpt_count = sum(1 for entry in entries if entry["jlpt_level"])
    hanviet_count = sum(1 for entry in entries if entry["hanviet"])
    file_size = output_path.stat().st_size

    logger.info("Total entries: %s", total_entries)
    logger.info("Entries with jlpt_level: %s", jlpt_count)
    logger.info("Entries with hanviet: %s", hanviet_count)
    logger.info("Output file: %s (%s bytes)", output_path, file_size)
    return entries


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Build app/data/dictionary_full.json from jmdict-simplified and JLPT wordlist."
    )
    parser.add_argument(
        "--raw",
        type=Path,
        default=RAW_PATH,
        help="Path to jmdict_raw.json. Defaults to backend/app/data/jmdict_raw.json.",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=OUTPUT_PATH,
        help="Output JSON path. Defaults to backend/app/data/dictionary_full.json.",
    )
    parser.add_argument(
        "--download",
        action="store_true",
        help="Force download the latest jmdict-eng JSON from scriptin/jmdict-simplified.",
    )
    args = parser.parse_args()

    build_dictionary_data(raw_path=args.raw, output_path=args.output, download=args.download)


if __name__ == "__main__":
    main()
