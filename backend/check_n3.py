from sqlalchemy import text
from app.core.database import engine

sql = """
SELECT e.skill_type, e.title, p.source_url, count(*)
FROM questions q
JOIN exams e ON e.id = q.exam_id
LEFT JOIN reading_passages p ON p.id = e.passage_id
WHERE e.jlpt_level = 'N3' AND q.question_type = 'GRAMMAR_PASSAGE'
GROUP BY 1, 2, 3
"""

with engine.connect() as conn:
    rows = conn.execute(text(sql)).fetchall()
    print(rows if rows else "Không còn câu GRAMMAR_PASSAGE N3 nào")
