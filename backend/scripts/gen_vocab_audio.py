"""Generate missing vocabulary audio. Run from backend: python -m scripts.gen_vocab_audio"""
import asyncio
from pathlib import Path

from edge_tts import Communicate

from app.services import curriculum

OUT = Path(__file__).resolve().parents[1] / "app" / "static" / "audio" / "vocab"
# Optional exact item-id overrides, e.g. {"n2:v:u01:...#2": "reading"}.
TEXT_OVERRIDE: dict[str, str] = {}


async def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    curriculum.load_curriculum()
    created = skipped = 0
    for level in (f"N{i}" for i in range(1, 6)):
        for item in curriculum.items(level, "vocab"):
            item_id = item.get("id", "")
            text = TEXT_OVERRIDE.get(item_id) or item.get("furigana")
            if not item_id or not text:
                continue
            target = OUT / curriculum.vocab_audio_name(item_id)
            if target.is_file():
                skipped += 1
                continue
            await Communicate(str(text), "ja-JP-NanamiNeural", rate="-10%").save(str(target))
            created += 1
            print(f"Created {target.name} ({item_id})")
    print(f"Done: {created} created, {skipped} existing files skipped.")


if __name__ == "__main__":
    asyncio.run(main())
