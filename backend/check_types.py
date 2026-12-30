# Chỉ đọc: đếm số câu theo phần / cấp độ / dạng bài trong database.
from sqlalchemy import text

from app.core.database import engine

SQL = """
SELECT e.skill_type, e.jlpt_level, q.question_type, count(*)
FROM questions q JOIN exams e ON e.id = q.exam_id
WHERE e.skill_type IN ('VOCAB', 'GRAMMAR', 'READING')
GROUP BY 1, 2, 3
ORDER BY 1, 2 DESC, 3
"""

with engine.connect() as conn:
    for row in conn.execute(text(SQL)):
        print(*row, sep=" | ")
