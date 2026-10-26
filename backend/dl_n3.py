from app.core.database import engine
from sqlalchemy import text

with engine.connect() as conn:
    rows = conn.execute(
        text(
            "SELECT e.jlpt_level, e.skill_type, count(*) "
            "FROM questions q JOIN exams e ON e.id = q.exam_id "
            "GROUP BY 1, 2 ORDER BY 1, 2"
        )
    )
    for r in rows:
        print(r)
