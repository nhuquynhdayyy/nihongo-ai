"""Nạp lại câu hỏi cho 3 bài GRAMMAR_PASSAGE N3 từ grammar_n3.json.

Chỉ THÊM dữ liệu, không sửa hay xóa gì (đề thi thử giữ nguyên).
Đặt trong thư mục backend/.
    python fix_n3_passages.py           # xem trước
    python fix_n3_passages.py --apply   # ghi vào database
"""

import json
import sys
from pathlib import Path

from app.core.database import SessionLocal
from app.models.database import Exam, Question, QuestionOption, ReadingPassage

APPLY = "--apply" in sys.argv
DATA = Path(__file__).resolve().parent / "app/data/seed_data/grammar_n3.json"

items = [
    x
    for x in json.loads(DATA.read_text(encoding="utf-8"))
    if str(x.get("passage_id") or "").startswith("n3_grammar_passage")
]

db = SessionLocal()
try:
    added = 0
    for source_id in sorted({x["passage_id"] for x in items}):
        passage = (
            db.query(ReadingPassage)
            .filter(ReadingPassage.source_url == source_id)
            .first()
        )
        if not passage:
            print(f"{source_id}: không tìm thấy bài đọc, bỏ qua")
            continue

        # Đã có câu hỏi ở bất kỳ đề nào của bài này thì không thêm lại
        existing = {
            row[0]
            for row in db.query(Question.question_text)
            .join(Exam, Question.exam_id == Exam.id)
            .filter(Exam.passage_id == passage.id)
        }
        missing = [
            x
            for x in items
            if x["passage_id"] == source_id and x["question_text"] not in existing
        ]
        print(f"{source_id}: thiếu {len(missing)} câu")
        if not missing:
            continue

        exam = db.query(Exam).filter(Exam.passage_id == passage.id).first()
        if not exam:
            exam = Exam(
                title=f"[N3] Đề đọc hiểu {source_id}",
                skill_type="GRAMMAR",
                jlpt_level="N3",
                passage_id=passage.id,
                is_generated_by_ai=False,
            )
            db.add(exam)

        for x in missing:
            exam.questions.append(
                Question(
                    question_text=x["question_text"],
                    question_type=x["question_type"],
                    explanation=x.get("explanation"),
                    options=[
                        QuestionOption(
                            option_key=o["option_key"],
                            option_text=o["option_text"],
                            is_correct=o.get("is_correct", False),
                        )
                        for o in x["options"]
                    ],
                )
            )
            added += 1

    if APPLY:
        db.commit()
        print(f"Đã thêm {added} câu.")
    else:
        db.rollback()
        print(f"Xem trước: sẽ thêm {added} câu. Chạy lại với --apply để ghi.")
finally:
    db.close()
