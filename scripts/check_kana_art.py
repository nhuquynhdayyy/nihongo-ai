"""Validate the installed kana-art package without modifying repository files."""

from __future__ import annotations

import json
import re
import sys
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ART_DIR = ROOT / "frontend" / "public" / "kana-art"
MAPPING = ROOT / "frontend" / "src" / "features" / "learn" / "kanaArt.json"
ALPHABET = ROOT / "backend" / "app" / "data" / "tailieu" / "japanese_alphabet.json"
CREDITS = ROOT / "docs" / "kana_art_credits.md"
LICENSE = ART_DIR / "emoji" / "LICENSE.txt"
EXTERNAL_URL = re.compile(r"(?:href|xlink:href|url\()[^\n\"']*https?://", re.IGNORECASE)


def load_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    errors: list[str] = []
    warnings: list[str] = []
    data = load_json(MAPPING)
    alphabet = load_json(ALPHABET)
    chars = data.get("chars", {})
    groups = data.get("groups", {})
    kinds = ("emoji", "custom", "diagram")
    referenced: dict[str, set[str]] = {kind: set() for kind in kinds}

    def collect(value) -> None:
        if isinstance(value, dict):
            file_name = value.get("file")
            if isinstance(file_name, str) and "/" in file_name:
                kind, name = file_name.split("/", 1)
                if kind in referenced:
                    referenced[kind].add(name)
            for child in value.values():
                collect(child)
        elif isinstance(value, list):
            for child in value:
                collect(child)

    collect(chars)
    collect(groups)
    print(f"Mapped kana characters: {len(chars)}")
    print(f"Mapped group image references: {sum(len(value) for value in referenced.values())}")

    for kind in kinds:
        directory = ART_DIR / kind
        files = {path.name for path in directory.glob("*.svg")}
        missing = sorted(referenced[kind] - files)
        orphan = sorted(files - referenced[kind])
        if missing:
            errors.extend(f"File được tham chiếu nhưng thiếu: {kind}/{name}" for name in missing)
        warnings.extend(f"File hình mồ côi: {kind}/{name}" for name in orphan)
        print(f"{kind}: {len(files)} file SVG, {len(referenced[kind])} file được tham chiếu")
        for name in sorted(files):
            path = directory / name
            content = path.read_bytes()
            if len(content) >= 40 * 1024:
                errors.append(f"SVG vượt 40KB: {kind}/{name} ({len(content)} bytes)")
            try:
                root = ET.fromstring(content)
            except ET.ParseError as exc:
                errors.append(f"SVG XML không hợp lệ: {kind}/{name}: {exc}")
                continue
            if root.tag.rsplit("}", 1)[-1] != "svg":
                errors.append(f"Root không phải <svg>: {kind}/{name}")
            if not root.get("viewBox"):
                errors.append(f"SVG thiếu viewBox: {kind}/{name}")
            if any(element.tag.rsplit("}", 1)[-1] == "script" for element in root.iter()):
                warnings.append(f"SVG có thẻ <script>: {kind}/{name}")
            if EXTERNAL_URL.search(content.decode("utf-8", errors="ignore")):
                warnings.append(f"SVG có tham chiếu URL ngoài: {kind}/{name}")

    alphabet_rows = [row for row in alphabet if isinstance(row, dict)]
    alphabet_chars = {str(row.get("character")) for row in alphabet_rows}
    unknown = sorted(set(chars) - alphabet_chars)
    errors.extend(f"Ký tự lạ trong chars: {character!r}" for character in unknown)
    print(f"Ký tự lạ trong chars: {len(unknown)}")

    basic = {str(row.get("character")): row for row in alphabet_rows if row.get("category") == "Âm cơ bản"}
    missing_basic = sorted(set(basic) - set(chars))
    print(f"Âm cơ bản chưa có hình riêng: {len(missing_basic)}")
    for character in missing_basic:
        print(f"  {character}: {basic[character].get('mnemonic_tip', '')}")

    counts = Counter(value.get("type") for value in chars.values() if isinstance(value, dict))
    print("Số chữ có hình theo loại: " + ", ".join(f"{kind}={counts.get(kind, 0)}" for kind in kinds))

    credits = CREDITS.read_text(encoding="utf-8") if CREDITS.is_file() else ""
    if any((ART_DIR / "emoji").glob("*.svg")) and not LICENSE.is_file():
        errors.append("emoji có hình nhưng thiếu emoji/LICENSE.txt")
    if "Noto Emoji (Google)" not in credits or "Apache License 2.0" not in credits:
        errors.append("credits thiếu Noto Emoji (Google) hoặc Apache License 2.0")
    if not LICENSE.is_file():
        errors.append("Thiếu emoji/LICENSE.txt")
    else:
        license_text = LICENSE.read_text(encoding="utf-8")
        if "TODO:" in license_text or "Apache License" not in license_text or "Version 2.0" not in license_text or "END OF TERMS AND CONDITIONS" not in license_text:
            errors.append("emoji/LICENSE.txt chưa chứa nguyên văn Apache License 2.0")
    print(f"LICENSE.txt: {'OK' if LICENSE.is_file() and not errors else 'CẦN BỔ SUNG'}")
    print(f"Cảnh báo: {len(warnings)}")
    for warning in warnings:
        print(f"  CẢNH BÁO: {warning}")
    print(f"Lỗi: {len(errors)}")
    for error in errors:
        print(f"  LỖI: {error}")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
