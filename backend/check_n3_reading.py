# Chỉ đọc: tìm xem các câu đọc hiểu N3 trong file gốc đang nằm ở đâu trong database.
import json
from collections import Counter

from sqlalchemy import text

from app.core.database import engine


def walk(x):
    if isinstance(x, dict):
        if "question_text" in x and "options" in x:
            yield x
        for v in x.values():
            yield from walk(v)
    elif isinstance(x, list):
        for v in x:
            yield from walk(v)


with open("app/data/seed_data/reading_n3.json", encoding="utf-8") as f:
    seed = list(walk(json.load(f)))

sql = text("""
SELECT e.skill_type, e.jlpt_level, q.question_type
FROM questions q JOIN exams e ON e.id = q.exam_id
WHERE q.question_text = :t
""")

result = Counter()
with engine.connect() as conn:
    for q in seed:
        rows = conn.execute(sql, {"t": q["question_text"]}).fetchall()
        places = sorted({" ".join(map(str, r)) for r in rows}) or ["KHÔNG CÓ trong database"]
        result[(q.get("question_type"), " ; ".join(places))] += 1

print("Số câu trong file:", len(seed))
for (qtype, place), n in sorted(result.items(), key=str):
    print(f"{qtype} -> {place}: {n}")
