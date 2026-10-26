from app.core.database import engine
from sqlalchemy import text

with engine.connect() as conn:
    rows = conn.execute(
        text(
            "SELECT e.jlpt_level, q.question_type, count(*) "
            "FROM questions q JOIN exams e ON e.id = q.exam_id "
            "WHERE e.skill_type = 'MIXED' AND e.jlpt_level = 'N3' "
            "GROUP BY 1, 2 ORDER BY 3 DESC"
        )
    )
    for r in rows:
        print(r)
