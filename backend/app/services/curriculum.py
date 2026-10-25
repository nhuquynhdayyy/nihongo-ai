import json
import logging
import math
import re
import unicodedata
from collections import defaultdict
from pathlib import Path
from typing import Any

from app.schemas.curriculum import CurriculumItem

logger = logging.getLogger(__name__)


class CurriculumSourceError(Exception):
    pass


DATA_DIR = Path(__file__).resolve().parent.parent / "data"
TAILIEU_DIR = DATA_DIR / "tailieu"
LEVEL_RE = re.compile(r"^N[1-5]$")
NUMBER_RE = re.compile(r"\d+")
_ITEMS: dict[tuple[str, str], list[dict[str, Any]]] = {}
_ALPHABET: list[dict[str, Any]] = []
_LOADED = False
_LOAD_ERROR: CurriculumSourceError | None = None
def extract_lesson_number(lesson: Any) -> int | None:
    match = NUMBER_RE.search(str(lesson or ""))
    return int(match.group()) if match else None


def _lesson_sort(lesson: Any) -> tuple[int, int, str]:
    value = str(lesson or "")
    n = extract_lesson_number(value)
    # Appendices follow numbered lessons while preserving a stable numeric order.
    return (1 if " phụ lục " in f" {value.lower()} " else 0, n if n is not None else 10**9, value)


def build_grammar_groups(level: str, points: list[dict[str, Any]]) -> dict[str, tuple[str, str]]:
    """Return item-id -> (group id, title), balancing ordered points into ceil(n/10) groups."""
    ordered = sorted(points, key=lambda p: (_lesson_sort(p.get("lesson")), p.get("_source_index", 0)))
    n = len(ordered)
    if not n:
        return {}
    groups = math.ceil(n / 10)
    base, extra = divmod(n, groups)
    result: dict[str, tuple[str, str]] = {}
    cursor = 0
    for group_no in range(1, groups + 1):
        size = base + (1 if group_no <= extra else 0)
        chunk = ordered[cursor:cursor + size]
        title = f"Chặng {group_no:02d} · {chunk[0].get('lesson_raw', '')}–{chunk[-1].get('lesson_raw', '')}"
        for point in chunk:
            result[point["id"]] = (f"stage{group_no:02d}", title)
        cursor += size
    return result


def _read(path: Path) -> list[dict[str, Any]]:
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(payload, list):
            raise ValueError("expected JSON array")
        return [r for r in payload if isinstance(r, dict)]
    except (OSError, json.JSONDecodeError, ValueError) as exc:
        logger.exception("Curriculum source unavailable: %s", path.name)
        raise CurriculumSourceError from exc


def _files(level: str, kind: str) -> list[tuple[str, Path]]:
    folder = TAILIEU_DIR / level.lower()
    if kind == "vocab":
        minna = folder / f"{level.lower()}_vocab_minna.json"
        if minna.is_file():
            return [("minna", minna)]
        sub = folder / "vocab_mimikara"
        return [("mimikara", p) for p in sorted(sub.glob(f"{level.lower()}_vocab_mimikara_*.json"))]
    candidate = folder / f"{level.lower()}_grammar_minna.json"
    if not candidate.is_file():
        candidate = folder / f"{level.lower()}_grammar.json"
    return [("minna" if "minna" in candidate.name else "grammar_self", candidate)] if candidate.is_file() else []


def _stable_word(word: str) -> str:
    return re.sub(r"\s+", "", word.strip()) or "unknown"


def _confusable_key(value: str) -> str:
    return re.sub(r"[～~\s\[\]［］()（）「」『』【】]", "", value)


def _prepare(level: str, kind: str) -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []
    scope_counts: defaultdict[tuple[str, str, str], int] = defaultdict(int)
    grammar_id_counts: defaultdict[str, int] = defaultdict(int)
    full_seen: set[str] = set()
    for source, path in _files(level, kind):
        for index, row in enumerate(_read(path), 1):
            lesson = row.get("lesson")
            num = extract_lesson_number(lesson)
            if kind == "vocab":
                if source == "minna":
                    group_id = f"lesson-{num}" if num else "lesson-unknown"
                    title = str(lesson or "Chưa phân bài")
                else:
                    stem = path.stem
                    unit_match = re.search(r"unit(\d+)", stem, re.I)
                    unit = f"unit{int(unit_match.group(1)):02d}" if unit_match else ("unit07" if "matome2" in stem else "unit-unknown")
                    group_id, title = ("unit07", "Unit 07") if "matome2" in stem else (unit, f"Unit {unit[-2:]}")
                word = str(row.get("word") or "")
                scope = (level, group_id, word)
                scope_counts[scope] += 1
                suffix = scope_counts[scope]
                item_id = f"{level.lower()}:v:{group_id.removeprefix('unit') if group_id.startswith('unit') else group_id}:{_stable_word(word)}"
                if group_id.startswith("unit"):
                    item_id = f"{level.lower()}:v:u{group_id[4:]}:{_stable_word(word)}"
                if suffix > 1:
                    logger.info("Homograph retained: %s %s word=%s", path.name, lesson, word)
                    item_id += f"#{suffix}"
                if not row.get("furigana"):
                    logger.warning("Missing furigana: %s record=%d", path.name, index)
                if not row.get("meaning_vi"):
                    logger.warning("Missing meaning_vi: %s record=%d", path.name, index)
                examples = row.get("examples") if isinstance(row.get("examples"), list) else []
                if not examples:
                    logger.warning("Empty examples: %s record=%d", path.name, index)
                exact = [i for i, ex in enumerate(examples) if isinstance(ex, dict) and isinstance(ex.get("jp"), str) and any(x and x in ex["jp"] for x in (word, row.get("furigana")))]
            else:
                group_id, title = "", ""
                item_id = f"{level.lower()}:g:{index:04d}"
                point = str(row.get("grammar_point") or "").strip()
                # Stable across file reordering unless duplicate source points exist.
                base_id = f"{level.lower()}:g:{point or index}"
                grammar_id_counts[base_id] += 1
                item_id = base_id if grammar_id_counts[base_id] == 1 else f"{base_id}#{grammar_id_counts[base_id]}"
                examples = row.get("examples") if isinstance(row.get("examples"), list) else []
                exact = []
                if not examples:
                    logger.warning("Empty examples: %s record=%d", path.name, index)
            fingerprint = json.dumps(row, ensure_ascii=False, sort_keys=True)
            if fingerprint in full_seen:
                logger.warning("Duplicate full record merged: %s record=%d", path.name, index)
                continue
            full_seen.add(fingerprint)
            rec = dict(row)
            rec.update(id=item_id, kind=kind, level=level, source=source,
                       source_file=path.relative_to(DATA_DIR).as_posix(),
                       source_index=index, group_id=group_id, group_title=title,
                       lesson_raw=lesson, lesson_number=num, examples=examples,
                       homograph_group=f"{level.lower()}:{group_id}:{row.get('word')}" if kind == "vocab" and scope_counts[scope] > 1 else None,
                       siblings=[], confusable_ids=[], blank_ok=bool(exact), blank_sentence_indices=exact,
                       raw=row)
            records.append(rec)
    if kind == "vocab":
        by_scope: defaultdict[tuple[str, str, str], list[dict[str, Any]]] = defaultdict(list)
        for rec in records:
            by_scope[(level, rec["group_id"], str(rec.get("word") or ""))].append(rec)
        for group in by_scope.values():
            if len(group) > 1:
                ids = [r["id"] for r in group]
                for r in group:
                    r["homograph_group"] = f"{level.lower()}:{r['group_id']}:{r.get('word')}"
                    r["siblings"] = [x for x in ids if x != r["id"]]
    else:
        point_ids = {_confusable_key(str(r.get("grammar_point") or "")): r["id"] for r in records}
        hits = 0
        for rec in records:
            tips = str(rec.get("tips") or "")
            candidates = re.findall(r"～[^，。；;\n]+", tips)
            for candidate in candidates:
                target = point_ids.get(_confusable_key(candidate))
                if target and target != rec["id"] and target not in rec["confusable_ids"]:
                    rec["confusable_ids"].append(target)
            hits += bool(rec["confusable_ids"])
        logger.info("Grammar confusable coverage %s: %d/%d (%.1f%%)", level, hits, len(records), hits * 100 / len(records) if records else 0)
        if level in {"N1", "N2", "N3"}:
            mapping = build_grammar_groups(level, records)
            for rec in records:
                rec["group_id"], rec["group_title"] = mapping[rec["id"]]
        else:
            for rec in records:
                rec["group_id"] = f"lesson-{rec['lesson_number']}" if rec["lesson_number"] else "lesson-unknown"
                rec["group_title"] = str(rec.get("lesson_raw") or "Chưa phân bài")
    return records


def load_curriculum() -> None:
    global _LOADED, _ALPHABET, _LOAD_ERROR
    if _LOADED:
        if _LOAD_ERROR:
            raise _LOAD_ERROR
        return
    try:
        _ALPHABET = _read(TAILIEU_DIR / "japanese_alphabet.json")
        for level in (f"N{i}" for i in range(1, 6)):
            for kind in ("vocab", "grammar"):
                _ITEMS[(level, kind)] = _prepare(level, kind)
        for i, row in enumerate(_ALPHABET, 1):
            typ = str(row.get("alphabet_type") or "")
            char = str(row.get("character") or "")
            row.update(id=f"kana:{'hira' if typ == 'Hiragana' else 'kata'}:{char}", kind="kana", level=None,
                       source="alphabet", source_file="japanese_alphabet.json", source_index=i,
                       lesson_raw=None, lesson_number=None, raw=dict(row))
            audio = _audio_path(char)
            if not row.get("audio_url") and audio.is_file():
                row["audio_url"] = f"/static/audio/kana/{_audio_name(char)}"
        _LOADED = True
    except CurriculumSourceError as exc:
        # Keep the API process available so requests can receive the documented 500.
        _LOAD_ERROR = exc
        _LOADED = True


def _audio_name(character: str) -> str:
    return "-".join(f"{ord(c):04x}" for c in character) + ".mp3"


def _audio_path(character: str) -> Path:
    return Path(__file__).resolve().parent.parent / "static" / "audio" / "kana" / _audio_name(character)


def vocab_audio_name(item_id: str) -> str:
    """Stable short filename derived from the complete curriculum id."""
    import hashlib
    return hashlib.sha256(item_id.encode("utf-8")).hexdigest()[:12] + ".mp3"


def _vocab_audio_path(item_id: str) -> Path:
    return Path(__file__).resolve().parent.parent / "static" / "audio" / "vocab" / vocab_audio_name(item_id)


def reset_cache_for_tests() -> None:
    global _LOADED, _ITEMS, _ALPHABET, _LOAD_ERROR
    _LOADED, _ITEMS, _ALPHABET, _LOAD_ERROR = False, {}, [], None


def items(level: str, kind: str) -> list[dict[str, Any]]:
    load_curriculum()
    rows = _ITEMS.get((level, kind), [])
    if kind == "vocab":
        for row in rows:
            audio = _vocab_audio_path(row["id"])
            row["audio_url"] = f"/static/audio/vocab/{audio.name}" if audio.is_file() else ""
    return rows


def alphabet(alphabet_type: str | None = None) -> list[dict[str, Any]]:
    load_curriculum()
    rows = [r for r in _ALPHABET if not alphabet_type or r.get("alphabet_type") == alphabet_type]
    buckets: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)
    basic = {"a", "i", "u", "e", "o", "ka", "ki", "ku", "ke", "ko", "sa", "shi", "su", "se", "so", "ta", "chi", "tsu", "te", "to", "na", "ni", "nu", "ne", "no", "ha", "hi", "fu", "he", "ho", "ma", "mi", "mu", "me", "mo", "ya", "yu", "yo", "ra", "ri", "ru", "re", "ro", "wa", "wo", "n"}
    for r in rows:
        category, sub = str(r.get("category") or "Khác"), str(r.get("subcategory") or "")
        romaji = str(r.get("romaji") or "").lower()
        row_label = romaji[0] if romaji in basic and romaji else ""
        key = (str(r.get("alphabet_type") or ""), f"row:{row_label}" if row_label else f"{category}:{sub}")
        buckets[key].append(r)
    result = []
    for (typ, key), group in buckets.items():
        is_row = key.startswith("row:")
        title = f"{typ} · Hàng {group[0].get('character')}" if is_row else f"{typ} · {group[0].get('category', 'Khác')}" + (f" · {group[0].get('subcategory')}" if group[0].get('subcategory') else "")
        for start in range(0, len(group), 10):
            chunk = group[start:start + 10]
            result.append({"id": f"kana-group:{typ}:{key}:{start // 10 + 1}", "title": title, "count": len(chunk), "items": chunk})
    return result


def catalog(level: str, kind: str) -> list[dict[str, Any]]:
    rows = items(level, kind)
    groups: dict[str, dict[str, Any]] = {}
    for row in rows:
        gid = row["group_id"]
        group = groups.setdefault(gid, {"id": gid, "title": row["group_title"], "source": row["source"], "lesson_number": row["lesson_number"], "count": 0})
        group["count"] += 1
    return sorted(groups.values(), key=lambda x: (x["lesson_number"] is None, x["lesson_number"] or 0, x["id"]))


def distractors(correct: dict[str, Any], candidates: list[dict[str, Any]], limit: int = 3) -> list[dict[str, Any]]:
    result = []
    for candidate in candidates:
        if candidate.get("id") == correct.get("id") or candidate.get("word") == correct.get("word") or candidate.get("furigana") == correct.get("furigana"):
            continue
        result.append(candidate)
        if len(result) == limit:
            break
    return result
