# Xóa rác [cite: ...] trong database và file seed. Mặc định chỉ xem trước; thêm --apply để ghi.
import re
import sys
from pathlib import Path

from sqlalchemy import text

from app.core.database import engine

PATTERN = re.compile(r"[ \t]*\[cite(?:_start|_end)?(?::[\d ,\-]*)?\]")
apply = "--apply" in sys.argv

with engine.begin() as conn:
    for table, column in [("questions", "explanation"), ("questions", "question_text"),
                          ("question_options", "option_text"), ("reading_passages", "clean_content")]:
        rows = conn.execute(text(
            f"SELECT id, {column} FROM {table} WHERE {column} LIKE '%[cite%'")).fetchall()
        changes = [{"id": r[0], "v": PATTERN.sub("", r[1])} for r in rows]
        print(f"{table}.{column}: {len(changes)} dòng")
        if apply and changes:
            conn.execute(text(f"UPDATE {table} SET {column} = :v WHERE id = :id"), changes)

for path in sorted(Path("app/data/seed_data").glob("*.json")):
    raw = path.read_bytes().decode("utf-8")
    cleaned, count = PATTERN.subn("", raw)
    if count:
        print(f"{path.name}: {count} chỗ")
        if apply:
            path.write_bytes(cleaned.encode("utf-8"))

print("Đã ghi." if apply else "Xem trước. Chạy lại với --apply để ghi.")
