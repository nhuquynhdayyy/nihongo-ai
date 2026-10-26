"""Generate missing kana pronunciations. Run from backend: python -m scripts.gen_kana_audio"""
import asyncio
import json
from pathlib import Path

from edge_tts import Communicate

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "app" / "data" / "tailieu" / "japanese_alphabet.json"
OUT = ROOT / "app" / "static" / "audio" / "kana"
TEXT_OVERRIDE = {"は": "は", "を": "を", "へ": "へ"}


def filename(character: str) -> str:
    return "-".join(f"{ord(char):04x}" for char in character) + ".mp3"


async def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    rows = json.loads(DATA.read_text(encoding="utf-8"))
    for row in rows:
        character = row.get("character", "")
        if not character:
            continue
        target = OUT / filename(character)
        if target.exists():
            continue
        text = TEXT_OVERRIDE.get(character, character)
        await Communicate(text, "ja-JP-NanamiNeural", rate="-15%").save(str(target))
        print(f"Created {target.name}")


if __name__ == "__main__":
    asyncio.run(main())
