# Chỉ đọc: đếm và xem thử các câu do AI sinh đang nằm trong kho câu hỏi.
from sqlalchemy import text

from app.core.database import engine

BASE = """
FROM questions q JOIN exams e ON e.id = q.exam_id
WHERE e.is_generated_by_ai AND NOT e.is_composite AND e.skill_type IN ('VOCAB', 'GRAMMAR')
"""

with engine.connect() as conn:
    print("== Số câu AI sinh ==")
    for row in conn.execute(text(
        "SELECT e.jlpt_level, q.question_type, count(*)" + BASE + "GROUP BY 1, 2 ORDER BY 1, 2")):
        print(*row, sep=" | ")

    print("== 10 câu mẫu ==")
    for qid, title, question in conn.execute(text(
        "SELECT q.id, e.title, q.question_text" + BASE + "LIMIT 10")).fetchall():
        options = conn.execute(text(
            "SELECT option_text FROM question_options WHERE question_id = :i ORDER BY option_key"),
            {"i": qid}).scalars().all()
        print(f"\n[{title}] {question}\n  {options}")
