# Nạp lại các câu đọc hiểu N3 còn thiếu từ reading_n3.json.
# Chỉ THÊM, không sửa/xóa. Mặc định chỉ xem trước; thêm --apply để ghi thật.
import json
import sys
import uuid
from difflib import SequenceMatcher

from app.core.database import SessionLocal
from app.models.database import Exam, Question, QuestionOption, ReadingPassage

apply = "--apply" in sys.argv


def same_text(a, b):
    # File gốc có chỗ lệch một lỗi gõ giữa các câu cùng bài, nên so gần đúng
    a = "".join(a.split())
    b = "".join(b.split())
    return SequenceMatcher(None, a, b, autojunk=False).ratio() > 0.95

with open("app/data/seed_data/reading_n3.json", encoding="utf-8") as f:
    items = json.load(f)

db = SessionLocal()
added = 0
try:
    for item in items:
        key = item["passage_id"]
        passage = db.query(ReadingPassage).filter(ReadingPassage.source_url == key).first()
        if passage is None or not same_text(passage.clean_content, item["passage_text"]):
            print("BỎ QUA (không tìm thấy đúng bài đọc):", key, item["question_text"][:40])
            continue

        exam = (
            db.query(Exam)
            .filter(Exam.passage_id == passage.id, Exam.skill_type == "READING",
                    Exam.is_composite.is_(False))
            .first()
        )
        if exam is None:
            exam = Exam(id=uuid.uuid4(), title=f"[N3] Đề đọc hiểu {key}", skill_type="READING",
                        jlpt_level="N3", passage_id=passage.id, is_generated_by_ai=False)
            db.add(exam)
            db.flush()

        exists = (
            db.query(Question)
            .filter(Question.exam_id == exam.id, Question.question_text == item["question_text"])
            .first()
        )
        if exists:
            continue

        question = Question(id=uuid.uuid4(), exam_id=exam.id, question_text=item["question_text"],
                            question_type=item["question_type"], explanation=item.get("explanation"))
        for opt in item["options"]:
            question.options.append(QuestionOption(
                id=uuid.uuid4(), option_key=opt["option_key"],
                option_text=opt["option_text"], is_correct=opt.get("is_correct", False)))
        db.add(question)
        db.flush()
        added += 1
        print("+", key, item["question_type"])

    if apply:
        db.commit()
        print(f"Đã thêm {added} câu.")
    else:
        db.rollback()
        print(f"Xem trước: sẽ thêm {added} câu. Chạy lại với --apply để ghi.")
finally:
    db.close()
