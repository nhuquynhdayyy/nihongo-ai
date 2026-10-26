#!/usr/bin/env python3
"""Read-only inspection of JSON files under backend/app/data/tailieu.

The script never edits the source data. It writes only docs/data_report.md.
"""

from __future__ import annotations

import json
import re
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any, Iterable


ROOT = Path(__file__).resolve().parents[1]
DATA_ROOT = ROOT / "backend" / "app" / "data" / "tailieu"
REPORT_PATH = ROOT / "docs" / "data_report.md"
CLASSIFICATION_KEYS = (
    "level", "lesson", "type", "category", "subcategory", "alphabet_type",
    "unit", "unit_id", "group", "group_id", "topic", "grammar_type",
)
REQUIRED_VOCAB_KEYS = ("furigana", "meaning_vi", "tips")
MOJIBAKE_MARKERS = ("Ã", "Â", "â€", "ï¿½", "�")
GRAMMAR_LEVELS = {"n1", "n2", "n3"}


def compact(value: Any, limit: int = 180) -> str:
    rendered = json.dumps(value, ensure_ascii=False, sort_keys=True)
    return rendered if len(rendered) <= limit else rendered[: limit - 1] + "…"


def value_type(value: Any) -> str:
    if isinstance(value, dict):
        return "object"
    if isinstance(value, list):
        return "array"
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "boolean"
    if isinstance(value, int):
        return "integer"
    if isinstance(value, float):
        return "number"
    if isinstance(value, str):
        return "string"
    return type(value).__name__


def flatten_paths(value: Any, prefix: str = "") -> dict[str, Any]:
    """Return observed nested fields; array members are represented with []."""
    found: dict[str, Any] = {}
    if isinstance(value, dict):
        for key, child in value.items():
            path = f"{prefix}.{key}" if prefix else str(key)
            found[path] = child
            found.update(flatten_paths(child, path))
    elif isinstance(value, list):
        array_path = f"{prefix}[]"
        found[array_path] = value[0] if value else None
        for child in value:
            if isinstance(child, (dict, list)):
                found.update(flatten_paths(child, array_path))
    return found


def classify_file(path: Path) -> str:
    relative = path.relative_to(DATA_ROOT).as_posix().lower()
    if path.name.lower() == "japanese_alphabet.json":
        return "kana"
    if "vocab_mimikara/" in relative:
        return "vocab_mimikara"
    if re.search(r"n[45]_vocab_minna\.json$", relative):
        return "vocab_minna"
    if re.search(r"n[45]_grammar_minna\.json$", relative):
        return "grammar_minna"
    if re.search(r"n[123]_grammar\.json$", relative):
        return "grammar_self"
    return "other"


def parse_file(path: Path) -> dict[str, Any]:
    raw = path.read_text(encoding="utf-8")
    parsed = json.loads(raw)
    root_type = "array" if isinstance(parsed, list) else "object" if isinstance(parsed, dict) else value_type(parsed)
    rows = parsed if isinstance(parsed, list) else [parsed] if isinstance(parsed, dict) else []
    records = [row for row in rows if isinstance(row, dict)]
    return {
        "path": path,
        "relative": path.relative_to(ROOT).as_posix(),
        "bytes": path.stat().st_size,
        "root_type": root_type,
        "root_count": len(rows),
        "records": records,
        "ignored_non_object": len(rows) - len(records),
        "kind": classify_file(path),
    }


def field_stats(records: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    stats: dict[str, dict[str, Any]] = {}
    for record in records:
        fields = flatten_paths(record)
        for name, value in fields.items():
            row = stats.setdefault(name, {"present": 0, "types": Counter(), "examples": Counter()})
            row["present"] += 1
            row["types"][value_type(value)] += 1
            row["examples"][compact(value, 120)] += 1
    return stats


def format_counter(counter: Counter, max_items: int = 80) -> str:
    if not counter:
        return "(không có)"
    parts = [f"{compact(value, 100)} × {count}" for value, count in counter.most_common(max_items)]
    if len(counter) > max_items:
        parts.append(f"… và {len(counter) - max_items} giá trị khác")
    return "; ".join(parts)


def empty_value(value: Any) -> bool:
    return value is None or value == "" or value == [] or value == {}


def suspicious_text(record: dict[str, Any]) -> list[str]:
    found: list[str] = []
    for key, value in flatten_paths(record).items():
        if not isinstance(value, str):
            continue
        if any(marker in value for marker in MOJIBAKE_MARKERS):
            found.append(f"{key}={compact(value, 100)}")
        controls = [ch for ch in value if unicodedata.category(ch) in {"Cc", "Cs", "Co"} and ch not in "\n\r\t"]
        if controls:
            found.append(f"{key}: ký tự Unicode điều khiển/riêng tư {len(controls)} ký tự")
    return found


def record_issues(info: dict[str, Any]) -> dict[str, Any]:
    records = info["records"]
    key_counts = Counter(key for row in records for key in row)
    empty_counts: Counter[str] = Counter()
    missing_counts: Counter[str] = Counter()
    examples_counts = Counter()
    suspicious: list[str] = []
    for index, row in enumerate(records, 1):
        for key in row:
            if empty_value(row[key]):
                empty_counts[key] += 1
        for key in REQUIRED_VOCAB_KEYS:
            if key not in row:
                missing_counts[key] += 1
        examples = row.get("examples")
        examples_counts["missing"] += "examples" not in row
        examples_counts["empty_or_non_array"] += not isinstance(examples, list) or not examples
        examples_counts["at_least_1"] += isinstance(examples, list) and len(examples) >= 1
        examples_counts["at_least_2"] += isinstance(examples, list) and len(examples) >= 2
        if len(suspicious) < 25:
            suspicious.extend(f"bản ghi {index}: {issue}" for issue in suspicious_text(row))
            suspicious = suspicious[:25]
    return {
        "key_counts": key_counts,
        "empty_counts": empty_counts,
        "missing_counts": missing_counts,
        "examples_counts": examples_counts,
        "suspicious": suspicious,
    }


def lesson_value(row: dict[str, Any]) -> str:
    value = row.get("lesson")
    return str(value) if value is not None else "(không có lesson)"


def group_rows(files: list[dict[str, Any]]) -> list[dict[str, Any]]:
    grouped: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for info in files:
        grouped[info["kind"]].append(info)
    return grouped


def duplicate_vocab(files: list[dict[str, Any]]) -> list[tuple[tuple[str, str, str], list[str]]]:
    seen: dict[tuple[str, str, str], list[str]] = defaultdict(list)
    for info in files:
        if info["kind"] not in {"vocab_minna", "vocab_mimikara"}:
            continue
        for row in info["records"]:
            key = (str(row.get("level", "")), lesson_value(row), str(row.get("word", "")))
            if key[2]:
                seen[key].append(info["relative"])
    return [(key, paths) for key, paths in seen.items() if len(paths) > 1]


def examples_summary(files: list[dict[str, Any]]) -> str:
    counts = Counter()
    for info in files:
        for row in info["records"]:
            examples = row.get("examples")
            counts["mục"] += 1
            counts[">=1 ví dụ"] += isinstance(examples, list) and len(examples) >= 1
            counts[">=2 ví dụ"] += isinstance(examples, list) and len(examples) >= 2
            counts["examples không phải mảng"] += "examples" in row and not isinstance(examples, list)
            counts["có ví dụ JP+VI"] += isinstance(examples, list) and any(
                isinstance(example, dict) and str(example.get("jp") or "").strip() and str(example.get("vi") or "").strip()
                for example in examples
            )
            if "word" in row:
                counts["từ vựng"] += 1
                counts["word xuất hiện trong JP"] += bool(row.get("word")) and isinstance(examples, list) and any(
                    isinstance(example, dict) and str(row["word"]) in str(example.get("jp") or "")
                    for example in examples
                )
    vocab_hint = f"; vocab có word xuất hiện trong JP: {counts['word xuất hiện trong JP']}/{counts['từ vựng']}" if counts["từ vựng"] else ""
    return f"{counts['mục']} mục; >=1 ví dụ: {counts['>=1 ví dụ']}; >=2 ví dụ: {counts['>=2 ví dụ']}; có ví dụ JP+VI: {counts['có ví dụ JP+VI']}; examples sai kiểu: {counts['examples không phải mảng']}{vocab_hint}"


def lesson_counts(files: list[dict[str, Any]]) -> Counter:
    counts: Counter[str] = Counter()
    for info in files:
        for row in info["records"]:
            counts[lesson_value(row)] += 1
    return counts


def markdown_file(info: dict[str, Any]) -> list[str]:
    records = info["records"]
    stats = field_stats(records)
    issues = record_issues(info)
    lines = [
        f"### `{info['relative']}`",
        "",
        f"- Dung lượng: {info['bytes']:,} byte ({info['bytes'] / 1024:.1f} KiB). Kiểu gốc: **{info['root_type']}**; số phần tử gốc: {info['root_count']}; bản ghi object: {len(records)}.",
        f"- Nhóm suy ra từ đường dẫn: `{info['kind']}`. Phần tử gốc không phải object: {info['ignored_non_object']}.",
        "- Trường và tỷ lệ có mặt (trường lồng nhau dùng đường dẫn dấu chấm; `[]` là phần tử mảng):",
    ]
    if not records:
        lines.append("  - Không có bản ghi dạng object.")
    for name in sorted(stats):
        stat = stats[name]
        pct = stat["present"] / len(records) * 100 if records else 0
        type_info = ", ".join(f"{kind}: {count}" for kind, count in stat["types"].most_common())
        sample_values = ", ".join(f"{value} ({count})" for value, count in stat["examples"].most_common(3))
        lines.append(f"  - `{name}`: {stat['present']}/{len(records)} ({pct:.1f}%); kiểu {type_info}; ví dụ giá trị {sample_values}.")
    missing = [key for key, count in issues["key_counts"].items() if count < len(records)]
    if missing:
        lines.append("- Key top-level không đồng nhất trong file: " + "; ".join(
            f"`{key}` thiếu {len(records) - issues['key_counts'][key]}/{len(records)}" for key in sorted(missing)
        ) + ".")
    lines.append("- Giá trị phân loại:")
    classify_present = False
    for key in CLASSIFICATION_KEYS:
        values = Counter(str(row[key]) for row in records if key in row)
        if values:
            classify_present = True
            lines.append(f"  - `{key}`: {format_counter(values)}.")
    if not classify_present:
        lines.append("  - Không có key phân loại chuẩn trong danh sách kiểm tra.")
    lines.append("- Trường rỗng: " + (format_counter(issues["empty_counts"]) if issues["empty_counts"] else "không thấy") + ".")
    if any(key in {"vocab_minna", "vocab_mimikara"} for key in [info["kind"]]):
        lines.append("- Trường từ vựng bắt buộc thiếu: " + (format_counter(issues["missing_counts"]) if issues["missing_counts"] else "không thiếu furigana/meaning_vi/tips theo tên key") + ".")
    lines.append(f"- Examples: {issues['examples_counts']['at_least_1']} mục có >=1; {issues['examples_counts']['at_least_2']} mục có >=2; {issues['examples_counts']['empty_or_non_array']} thiếu/rỗng/không phải mảng; thiếu key: {issues['examples_counts']['missing']}.")
    lines.append("- Ký tự nghi vấn (phát hiện dấu mojibake, ký tự thay thế, điều khiển/riêng tư; tối đa 25 phát hiện): " + ("; ".join(issues["suspicious"]) if issues["suspicious"] else "không phát hiện theo bộ dò") + ".")
    if records:
        middle_index = (len(records) - 1) // 2
        lines.extend([
            "- Bản ghi mẫu đầu (JSON nguyên giá trị):",
            "```json",
            json.dumps(records[0], ensure_ascii=False, indent=2),
            "```",
            f"- Bản ghi mẫu giữa (vị trí {middle_index + 1}/{len(records)}, JSON nguyên giá trị):",
            "```json",
            json.dumps(records[middle_index], ensure_ascii=False, indent=2),
            "```",
        ])
    lines.append("")
    return lines


def group_section(title: str, files: list[dict[str, Any]], detail: str) -> list[str]:
    rows = [row for info in files for row in info["records"]]
    schemas = [set(row) for row in rows]
    union = set().union(*schemas) if schemas else set()
    intersection = set.intersection(*schemas) if schemas else set()
    lesson_map = lesson_counts(files)
    lines = [f"## {title}", "", detail, f"- Số file: {len(files)}; số mục: {len(rows)}."]
    if lesson_map:
        lines.append(f"- Nhãn lesson khác nhau: {len(lesson_map)}; số mục theo lesson: {format_counter(lesson_map, 250)}.")
    if files:
        lines.append("- File và số mục: " + "; ".join(f"`{info['relative']}` ({len(info['records'])})" for info in files) + ".")
        lines.append("- Schema chung (có trong mọi bản ghi): " + (", ".join(f"`{key}`" for key in sorted(intersection)) or "(không có") + ".")
        lines.append("- Key xuất hiện không đồng đều trong nhóm: " + (", ".join(f"`{key}` ({sum(key in row for row in rows)}/{len(rows)})" for key in sorted(union - intersection)) or "không có") + ".")
        lines.append("- Ví dụ schema theo file: " + "; ".join(f"`{info['path'].name}`: {', '.join(sorted(set().union(*(set(row) for row in info['records']))))}" for info in files) + ".")
    if rows:
        lines.append("- Examples: " + examples_summary(files) + ".")
    lines.append("")
    return lines


def build_report(files: list[dict[str, Any]], errors: list[str]) -> str:
    by_kind = group_rows(files)
    lines = [
        "# Báo cáo kiểm kê dữ liệu giáo trình `tailieu`",
        "",
        "> Báo cáo được sinh bởi `scripts/inspect_tailieu.py`. Script chỉ đọc JSON trong `backend/app/data/tailieu/`; chỉ file báo cáo này được ghi khi chạy.",
        "",
        f"- Số file JSON tìm thấy đệ quy: {len(files) + len(errors)}; đọc được: {len(files)}; lỗi đọc/parse: {len(errors)}.",
        "- Phân nhóm dựa trên tên file và đường dẫn thực tế. Thống kê key/type tính trên object records; field lồng nhau ghi bằng path.",
        "",
        "## Tổng quan các nhóm",
        "",
    ]
    kana_files = by_kind.get("kana", [])
    if kana_files:
        kana_rows = [row for info in kana_files for row in info["records"]]
        categories = Counter(str(row.get("category", "(thiếu)")) for row in kana_rows)
        subcategories = Counter(str(row.get("subcategory", "(thiếu)")) for row in kana_rows)
        scripts = Counter(str(row.get("alphabet_type", "(thiếu)")) for row in kana_rows)
        lines.extend(group_section("Kana", kana_files, f"Category: {format_counter(categories)}. Subcategory: {format_counter(subcategories)}. alphabet_type: {format_counter(scripts)}."))
        no_tip = [str(row.get("character", "(không tên)")) for row in kana_rows if not row.get("mnemonic_tip")]
        lines.append("- Chữ thiếu/rỗng `mnemonic_tip`: " + (", ".join(f"`{char}`" for char in no_tip) if no_tip else "không có") + ".")
        lines.append("")

    group_specs = [
        ("Từ vựng N5 (Minna)", "vocab_minna", "Một file gộp nhiều bài; phân nhóm theo giá trị `lesson` trong bản ghi."),
        ("Từ vựng N4 (Minna)", "vocab_minna", "Một file gộp nhiều bài; phân nhóm theo giá trị `lesson` trong bản ghi."),
        ("Từ vựng N3–N1 (Mimikara)", "vocab_mimikara", "Mỗi file tương ứng tên unit/matome; báo cáo giữ cả `lesson` trong record để phát hiện mục tổng hợp hoặc lesson khác trong cùng file."),
        ("Ngữ pháp N5 (Minna)", "grammar_minna", "Một file cấp độ N5; phân mục theo `lesson` thực tế."),
        ("Ngữ pháp N4 (Minna)", "grammar_minna", "Một file cấp độ N4; phân mục theo `lesson` thực tế."),
        ("Ngữ pháp N3–N1 (tự soạn)", "grammar_self", "Một file mỗi cấp độ; kiểm tra riêng trường phân nhóm/loại và các giá trị `lesson`, không suy diễn nhóm từ tên grammar point."),
    ]
    for title, kind, detail in group_specs:
        matching = by_kind.get(kind, [])
        if title.startswith("Từ vựng N5"):
            matching = [f for f in matching if "/n5/" in f["relative"].lower()]
        elif title.startswith("Từ vựng N4"):
            matching = [f for f in matching if "/n4/" in f["relative"].lower()]
        elif title.startswith("Ngữ pháp N5"):
            matching = [f for f in matching if "/n5/" in f["relative"].lower()]
        elif title.startswith("Ngữ pháp N4"):
            matching = [f for f in matching if "/n4/" in f["relative"].lower()]
        elif title.startswith("Ngữ pháp N3"):
            matching = [f for f in matching if any(f"/{level}/" in f["relative"].lower() for level in ("n1", "n2", "n3"))]
        lines.extend(group_section(title, matching, detail))

    vocab_files = by_kind.get("vocab_minna", []) + by_kind.get("vocab_mimikara", [])
    dupes = duplicate_vocab(vocab_files)
    lines.extend(["## Kiểm tra chéo và câu hỏi trọng tâm", ""])

    # Cross-file schema consistency within each curricular kind.
    for kind, label in (("vocab_minna", "vocab Minna"), ("vocab_mimikara", "vocab Mimikara"), ("grammar_minna", "grammar Minna"), ("grammar_self", "grammar tự soạn")):
        matching = by_kind.get(kind, [])
        if len(matching) < 2:
            continue
        file_keys = {info["relative"]: set().union(*(set(row) for row in info["records"])) if info["records"] else set() for info in matching}
        union = set().union(*file_keys.values())
        intersection = set.intersection(*file_keys.values())
        lines.append(f"- Schema top-level giữa các file {label}: chung `{', '.join(sorted(intersection))}`; không đồng nhất: " + ("; ".join(f"`{path}` thiếu/thừa so với schema nhóm: thiếu {', '.join(sorted(union - keys)) or 'không có'}" for path, keys in file_keys.items()) if union != intersection else "không thấy") + ".")
        nested_keys = {
            info["relative"]: set(field_stats(info["records"])) - (set().union(*(set(row) for row in info["records"])) if info["records"] else set())
            for info in matching
        }
        nested_union = set().union(*nested_keys.values())
        nested_intersection = set.intersection(*nested_keys.values())
        lines.append(f"  - Schema key lồng nhau giữa các file {label}: chung `{', '.join(sorted(nested_intersection)) or '(không có)'}`; key lồng nhau không đồng nhất: " + ("; ".join(f"`{path}` có {', '.join(sorted(keys)) or 'không có'}" for path, keys in nested_keys.items()) if nested_union != nested_intersection else "không thấy") + ".")
    lines.append(f"- Trùng vocab theo cùng `(level, lesson, word)` trên các file đã quét: {len(dupes)} nhóm khóa trùng.")
    for key, paths in dupes[:100]:
        lines.append(f"  - `{key}`: {', '.join(f'`{path}`' for path in paths)}")
    if len(dupes) > 100:
        lines.append(f"  - … còn {len(dupes) - 100} nhóm trùng.")

    grammar_files = by_kind.get("grammar_minna", []) + by_kind.get("grammar_self", [])
    grammar_rows = [row for info in grammar_files for row in info["records"]]
    group_key_names = ("category", "group", "group_id", "topic", "grammar_type", "subcategory", "type")
    for level in ("N3", "N2", "N1"):
        level_rows = [row for row in grammar_rows if str(row.get("level", "")).upper() == level]
        files_for_level = [info for info in by_kind.get("grammar_self", []) if f"/{level.lower()}/" in info["relative"].lower()]
        level_file_names = ", ".join("`" + file_info["relative"] + "`" for file_info in files_for_level)
        actual_group_fields = ("category", "group", "group_id", "topic", "grammar_type", "subcategory")
        present_group_fields = [key for key in actual_group_fields if any(key in row for row in level_rows)]
        generic_type = Counter(str(row.get("type")) for row in level_rows if "type" in row)
        group_field_text = ", ".join(f"`{key}` ({sum(key in row and not empty_value(row.get(key)) for row in level_rows)}/{len(level_rows)})" for key in present_group_fields) or "không có category/group/topic/grammar_type/subcategory"
        lines.append(f"- (a) Grammar {level}: {len(level_rows)} bản ghi. Trường nhóm/loại riêng: {group_field_text}; `type` chung: {format_counter(generic_type)}. lesson khác nhau: {len(set(lesson_value(row) for row in level_rows))}; giá trị lesson: {format_counter(Counter(lesson_value(row) for row in level_rows), 250)}. File: {level_file_names}.")

    mimikara = by_kind.get("vocab_mimikara", [])
    rows_mimikara = [row for info in mimikara for row in info["records"]]
    for level in ("N3", "N2", "N1"):
        level_files = [info for info in mimikara if f"/{level.lower()}/" in info["relative"].lower()]
        level_rows = [row for row in rows_mimikara if str(row.get("level", "")).upper() == level]
        has_lesson = sum("lesson" in row and not empty_value(row.get("lesson")) for row in level_rows)
        has_unit = sum(any(key in row and not empty_value(row.get(key)) for key in ("unit", "unit_id")) for row in level_rows)
        lines.append(f"- (b) Mimikara {level}: {len(level_files)} file; lesson có giá trị trong record {has_lesson}/{len(level_rows)}; unit/unit_id có giá trị trong record {has_unit}/{len(level_rows)}. Tên file: " + ", ".join(f"`{Path(info['relative']).name}` ({len(info['records'])} mục)" for info in level_files) + ".")

    kanji_hits = []
    for info in files:
        names = sorted({key for row in info["records"] for key in flatten_paths(row) if re.search(r"kanji|(^|[._])on($|[._])|kun", key, re.I)})
        if names:
            kanji_hits.append((info["relative"], names))
    lines.append("- (c) Trường/file Hán tự trong `tailieu` có key chứa `kanji`, `on`, hoặc `kun`: " + ("; ".join(f"`{path}` ({', '.join(f'`{key}`' for key in keys)})" for path, keys in kanji_hits) if kanji_hits else "không phát hiện trong các JSON đã quét") + ".")

    if kana_files:
        kana_rows = [row for info in kana_files for row in info["records"]]
        cats = Counter(str(row.get("category", "")) for row in kana_rows)
        subs = Counter(str(row.get("subcategory", "")) for row in kana_rows)
        chars_by_type = {script: {str(row.get("character", "")) for row in kana_rows if row.get("alphabet_type") == script} for script in ("Hiragana", "Katakana")}
        required_cats = ("Âm đục", "Âm bán đục", "Âm ghép")
        lines.append("- (d) Kana: " + "; ".join(f"{name}: {'có' if cats[name] else 'không thấy'} ({cats[name]} mục)" for name in required_cats) + f"; âm ngắt subcategory={subs['Âm ngắt']}; trường âm subcategory={subs['Trường âm']}; Katakana={'có' if chars_by_type['Katakana'] else 'không thấy'} ({len(chars_by_type['Katakana'])} ký tự). Chữ thiếu mnemonic_tip: " + (", ".join(f"`{row.get('character')}`" for row in kana_rows if not row.get("mnemonic_tip")) or "không có") + ".")
    else:
        lines.append("- (d) Không tìm thấy file kana.")

    lines.append("- (e) Đếm examples trong vocab + grammar (không tính kana): " + examples_summary([info for info in files if info["kind"] in {"vocab_minna", "vocab_mimikara", "grammar_minna", "grammar_self"}]) + ". Các thống kê per-group nằm ở trên. Khả năng tạo fill-in/matching/story cần xem cấu trúc từng ví dụ và độ dài nội dung; số lượng không tự xác nhận chất lượng bài.")
    confusion_count = 0
    parseable_count = 0
    confusion_examples = []
    for row in grammar_rows:
        tips = str(row.get("tips") or "")
        if re.search(r"dễ\s+nhầm\s+với|混同|間違え", tips, re.I):
            confusion_count += 1
            patterns = re.findall(r"[～〜~][^\s,，、。;；]{1,35}", tips)
            if patterns:
                parseable_count += 1
                if len(confusion_examples) < 10:
                    confusion_examples.append((row.get("grammar_point", ""), patterns, tips))
    lines.append(f"- (f) Grammar tips có cụm dễ nhầm (Việt/Jp dò): {confusion_count}/{len(grammar_rows)}; trong đó trích được ít nhất một mẫu theo dấu `～`, `〜`, `~`: {parseable_count}. Đây là heuristic ký tự, không phải cú pháp dữ liệu cấu trúc.")
    for point, patterns, tips in confusion_examples:
        lines.append(f"  - `{point}`: nhận diện mẫu {', '.join(f'`{item}`' for item in patterns)} từ tip `{tips}`.")

    lines.extend(["", "## Lỗi đọc JSON", ""])
    if errors:
        lines.extend(f"- `{path}`: {message}" for path, message in errors)
    else:
        lines.append("Không có lỗi đọc hoặc parse JSON.")
    lines.extend(["", "## Chi tiết từng file", ""])
    for info in files:
        lines.extend(markdown_file(info))
    return "\n".join(lines).rstrip() + "\n"


def main() -> int:
    if not DATA_ROOT.is_dir():
        print(f"Không tìm thấy thư mục dữ liệu: {DATA_ROOT}")
        return 1
    paths = sorted(DATA_ROOT.rglob("*.json"))
    files: list[dict[str, Any]] = []
    errors: list[tuple[str, str]] = []
    for path in paths:
        try:
            files.append(parse_file(path))
        except (OSError, UnicodeError, json.JSONDecodeError) as exc:
            errors.append((path.relative_to(ROOT).as_posix(), f"{type(exc).__name__}: {exc}"))
    REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    REPORT_PATH.write_text(build_report(files, errors), encoding="utf-8")
    print(f"Đã quét {len(paths)} file JSON; đọc được {len(files)}; lỗi {len(errors)}.")
    print(f"Đã ghi báo cáo: {REPORT_PATH.relative_to(ROOT).as_posix()} ({REPORT_PATH.stat().st_size:,} byte).")
    return 0 if not errors else 2


if __name__ == "__main__":
    raise SystemExit(main())
