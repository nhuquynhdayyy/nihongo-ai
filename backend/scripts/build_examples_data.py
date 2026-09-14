from __future__ import annotations

import argparse
import csv
import logging
import socket
import shutil
import sys
import tarfile
import urllib.error
import urllib.request
from pathlib import Path
from typing import Iterator


ROOT_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT_DIR / "app" / "data"
DICTIONARY_PATH = DATA_DIR / "dictionary_full.json"
TATOEBA_DIR = DATA_DIR / "tatoeba"
SENTENCES_URL = "https://downloads.tatoeba.org/exports/sentences.tar.bz2"
LINKS_URL = "https://downloads.tatoeba.org/exports/links.tar.bz2"
MAX_JPN_LENGTH = 40

sys.path.insert(0, str(ROOT_DIR))

import json  # noqa: E402


logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
logger = logging.getLogger(__name__)


def _download(url: str, destination: Path, timeout: int = 120) -> Path:
    request = urllib.request.Request(url, headers={"User-Agent": "nihongo-ai-example-builder"})
    with urllib.request.urlopen(request, timeout=timeout) as response, destination.open("wb") as file:
        shutil.copyfileobj(response, file)
    return destination


def _extract_tar_bz2(archive_path: Path, output_dir: Path) -> Path:
    with tarfile.open(archive_path, "r:bz2") as archive:
        member = next(
            item for item in archive.getmembers()
            if item.isfile() and item.name.lower().endswith(".csv")
        )
        archive.extract(member, output_dir)
        return output_dir / member.name


def _ensure_tatoeba_file(filename: str, url: str, data_dir: Path, download: bool) -> Path:
    csv_path = data_dir / filename
    if csv_path.exists():
        return csv_path

    if not download:
        raise FileNotFoundError(
            f"Missing {csv_path}. Download it from Tatoeba or run with --download."
        )

    data_dir.mkdir(parents=True, exist_ok=True)
    archive_path = data_dir / f"{filename}.tar.bz2"
    logger.info("Downloading %s", url)
    _download(url, archive_path)
    extracted_path = _extract_tar_bz2(archive_path, data_dir)
    if extracted_path != csv_path:
        extracted_path.replace(csv_path)
    return csv_path


def _ensure_optional_tatoeba_file(
    filename: str,
    url: str,
    data_dir: Path,
    download: bool,
) -> Path | None:
    try:
        return _ensure_tatoeba_file(filename, url, data_dir, download)
    except (FileNotFoundError, OSError, socket.timeout, urllib.error.URLError) as exc:
        logger.warning("Skipping optional %s: %s", filename, exc)
        return None


def _read_dictionary(path: Path) -> list[dict]:
    with path.open(encoding="utf-8") as file:
        return json.load(file)


def _write_dictionary(path: Path, entries: list[dict]) -> None:
    path.write_text(json.dumps(entries, ensure_ascii=False, indent=2), encoding="utf-8")


def _iter_tsv_rows(path: Path) -> Iterator[list[str]]:
    with path.open(encoding="utf-8", newline="") as file:
        yield from csv.reader(file, delimiter="\t")


def _collect_translation_ids(sentences_path: Path) -> tuple[set[int], set[int]]:
    vie_ids: set[int] = set()
    eng_ids: set[int] = set()

    for row in _iter_tsv_rows(sentences_path):
        if len(row) < 3:
            continue
        sentence_id, lang, _ = row[:3]
        if lang == "vie":
            vie_ids.add(int(sentence_id))
        elif lang == "eng":
            eng_ids.add(int(sentence_id))

    return vie_ids, eng_ids


def _collect_japanese_sentences(sentences_path: Path, max_length: int) -> list[tuple[int, str]]:
    sentences: list[tuple[int, str]] = []

    for row in _iter_tsv_rows(sentences_path):
        if len(row) < 3:
            continue
        sentence_id, lang, text = row[:3]
        if lang == "jpn" and len(text) < max_length:
            sentences.append((int(sentence_id), text))

    return sentences


def _collect_japanese_translation_rank(
    links_path: Path,
    jpn_ids: set[int],
    vie_ids: set[int],
    eng_ids: set[int],
) -> dict[int, int]:
    rank_by_jpn_id: dict[int, int] = {}

    for row in _iter_tsv_rows(links_path):
        if len(row) < 2:
            continue
        left_id = int(row[0])
        right_id = int(row[1])
        if left_id not in jpn_ids:
            continue
        if right_id in vie_ids:
            rank_by_jpn_id[left_id] = 2
        elif right_id in eng_ids and rank_by_jpn_id.get(left_id, 0) < 1:
            rank_by_jpn_id[left_id] = 1

    return rank_by_jpn_id


def _build_term_index(entries: list[dict]) -> dict[str, list[tuple[int, str]]]:
    index: dict[str, list[tuple[int, str]]] = {}
    seen_terms: set[tuple[int, str]] = set()

    for entry_index, entry in enumerate(entries):
        if entry.get("jlpt_level") is None:
            continue

        dictionary_form = entry.get("dictionary_form")
        if not dictionary_form:
            continue

        key = (entry_index, dictionary_form)
        if key in seen_terms:
            continue
        seen_terms.add(key)
        index.setdefault(dictionary_form[0], []).append((entry_index, dictionary_form))

    for terms in index.values():
        terms.sort(key=lambda item: len(item[1]), reverse=True)

    return index


def _assign_examples(
    entries: list[dict],
    japanese_sentences: list[tuple[int, str]],
    translation_rank: dict[int, int],
) -> int:
    term_index = _build_term_index(entries)
    found_indices: set[int] = set()
    total_targets = sum(1 for entry in entries if entry.get("jlpt_level") is not None)

    japanese_sentences.sort(
        key=lambda item: (
            -translation_rank.get(item[0], 0),
            len(item[1]),
            item[0],
        )
    )

    for _, sentence in japanese_sentences:
        if len(found_indices) >= total_targets:
            break

        first_chars = set(sentence)
        for char in first_chars:
            for entry_index, dictionary_form in term_index.get(char, []):
                if entry_index in found_indices:
                    continue
                if dictionary_form in sentence:
                    entries[entry_index]["example_sentence"] = sentence
                    found_indices.add(entry_index)

    return len(found_indices)


def build_examples_data(
    dictionary_path: Path = DICTIONARY_PATH,
    tatoeba_dir: Path = TATOEBA_DIR,
    download: bool = False,
    max_length: int = MAX_JPN_LENGTH,
) -> None:
    entries = _read_dictionary(dictionary_path)
    total_jlpt = sum(1 for entry in entries if entry.get("jlpt_level") is not None)

    sentences_path = _ensure_tatoeba_file("sentences.csv", SENTENCES_URL, tatoeba_dir, download)
    links_path = _ensure_optional_tatoeba_file("links.csv", LINKS_URL, tatoeba_dir, download)

    logger.info("Loading Japanese sentences under %s chars", max_length)
    japanese_sentences = _collect_japanese_sentences(sentences_path, max_length)
    jpn_ids = {sentence_id for sentence_id, _ in japanese_sentences}

    translation_rank: dict[int, int] = {}
    if links_path is not None:
        logger.info("Loading Tatoeba sentence ids")
        vie_ids, eng_ids = _collect_translation_ids(sentences_path)

        logger.info("Loading translation links")
        translation_rank = _collect_japanese_translation_rank(links_path, jpn_ids, vie_ids, eng_ids)
    else:
        logger.info("No links.csv available; matching Japanese example sentences only")

    for entry in entries:
        if entry.get("jlpt_level") is not None:
            entry["example_sentence"] = None

    found_count = _assign_examples(entries, japanese_sentences, translation_rank)
    _write_dictionary(dictionary_path, entries)

    logger.info("Examples found: %s / %s", found_count, total_jlpt)


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Add Tatoeba example_sentence to JLPT entries in dictionary_full.json."
    )
    parser.add_argument(
        "--dictionary",
        type=Path,
        default=DICTIONARY_PATH,
        help="Path to dictionary_full.json.",
    )
    parser.add_argument(
        "--tatoeba-dir",
        type=Path,
        default=TATOEBA_DIR,
        help="Directory containing sentences.csv and links.csv.",
    )
    parser.add_argument(
        "--download",
        action="store_true",
        help="Download Tatoeba files if missing. links.csv is optional and skipped if download fails.",
    )
    parser.add_argument(
        "--max-length",
        type=int,
        default=MAX_JPN_LENGTH,
        help="Maximum Japanese sentence length.",
    )
    args = parser.parse_args()

    build_examples_data(
        dictionary_path=args.dictionary,
        tatoeba_dir=args.tatoeba_dir,
        download=args.download,
        max_length=args.max_length,
    )


if __name__ == "__main__":
    main()
