from app.core.database import engine
from sqlalchemy import text


def fix_constraint():
    with engine.connect() as conn:
        print("Đang cập nhật Constraint trong Database PostgreSQL...")
        conn.execute(
            text(
                "ALTER TABLE exam_submissions DROP CONSTRAINT IF EXISTS ck_exam_submissions_exam_type;"
            )
        )
        conn.execute(
            text(
                "ALTER TABLE exam_submissions ADD CONSTRAINT ck_exam_submissions_exam_type CHECK (exam_type IN ('vocab', 'grammar', 'reading', 'mixed'));"
            )
        )
        conn.commit()
        print(
            "✅ THÀNH CÔNG! Đã cập nhật Constraint ck_exam_submissions_exam_type hỗ trợ 'mixed'."
        )


if __name__ == "__main__":
    fix_constraint()
