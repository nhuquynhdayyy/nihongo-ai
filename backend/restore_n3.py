import sys
import uuid
from app.core.database import engine
from sqlalchemy import text

APPLY = "--apply" in sys.argv
LEVEL = "N3"
VOCAB_TYPES = [
    "VOCAB_READING",
    "VOCAB_CONTEXT",
    "KANJI_IDENTIFY",
    "VOCAB_USAGE",
    "SYNONYM_REPLACE",
]
GRAMMAR_TYPES = ["GRAMMAR_SELECTION", "SENTENCE_ORDER"]


def pick(conn, types):
    rows = conn.execute(
        text(
            "SELECT q.id, q.question_text FROM questions q "
            "JOIN exams e ON e.id = q.exam_id "
            "WHERE e.skill_type = 'MIXED' AND e.jlpt_level = :lv "
            "AND q.question_type = ANY(:types) "
            "AND q.question_text NOT LIKE '%【Bài đọc%'"
        ),
        {"lv": LEVEL, "types": types},
    ).fetchall()
    seen, ids = set(), []
    for qid, qtext in rows:  # bỏ câu trùng nội dung
        if qtext in seen:
            continue
        seen.add(qtext)
        ids.append(str(qid))
    return ids


with engine.connect() as conn:
    vocab_ids = pick(conn, VOCAB_TYPES)
    grammar_ids = pick(conn, GRAMMAR_TYPES)
    print(f"[{LEVEL}] VOCAB: {len(vocab_ids)} câu | GRAMMAR: {len(grammar_ids)} câu")

    if not APPLY:
        print("Chế độ xem thử, chưa sửa gì. Chạy lại với --apply để khôi phục.")
        sys.exit(0)

    # Bảng backup để có thể hoàn tác
    conn.execute(
        text(
            "CREATE TABLE IF NOT EXISTS questions_backup_restore ("
            "question_id uuid, old_exam_id uuid, backed_up_at timestamp DEFAULT now())"
        )
    )

    for skill, ids in (("VOCAB", vocab_ids), ("GRAMMAR", grammar_ids)):
        if not ids:
            continue
        conn.execute(
            text(
                "INSERT INTO questions_backup_restore (question_id, old_exam_id) "
                "SELECT id, exam_id FROM questions WHERE id = ANY(CAST(:ids AS uuid[]))"
            ),
            {"ids": ids},
        )
        exam_id = str(uuid.uuid4())
        conn.execute(
            text(
                "INSERT INTO exams (id, title, skill_type, jlpt_level, is_generated_by_ai, created_at) "
                "VALUES (:id, :title, :skill, :lv, false, now())"
            ),
            {
                "id": exam_id,
                "title": f"Kho {skill} {LEVEL}",
                "skill": skill,
                "lv": LEVEL,
            },
        )
        conn.execute(
            text(
                "UPDATE questions SET exam_id = :eid WHERE id = ANY(CAST(:ids AS uuid[]))"
            ),
            {"eid": exam_id, "ids": ids},
        )
        print(f"✅ Đã chuyển {len(ids)} câu về đề 'Kho {skill} {LEVEL}'")

    conn.commit()
    print("Xong.")
