import json
import os
import sys
import uuid
from pathlib import Path

# Đảm bảo import được module app từ backend
CURRENT_DIR = Path(__file__).resolve().parent
ROOT_DIR = CURRENT_DIR.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.core.database import SessionLocal, engine
from app.models.database import Base, ReadingPassage, Exam, Question, QuestionOption

# Trỏ chính xác đến thư mục chứa các file json seed data của bạn
DATA_DIR = ROOT_DIR / "app" / "data" / "seed_data"


def import_all():
    if not DATA_DIR.exists():
        print(f"Lỗi: Không tìm thấy thư mục dữ liệu tại {DATA_DIR}")
        return

    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    total_passages = 0
    total_exams = 0
    total_questions = 0
    total_options = 0

    try:
        json_files = sorted([f for f in os.listdir(DATA_DIR) if f.endswith(".json")])
        if not json_files:
            print(f"Không có file .json nào trong {DATA_DIR}")
            return

        print(f"Bắt đầu nạp {len(json_files)} file: {json_files}")

        for filename in json_files:
            filepath = DATA_DIR / filename
            print(f"\n--- Đang xử lý file: {filename} ---")

            with open(filepath, "r", encoding="utf-8") as f:
                items = json.load(f)

            # Dictionary gom nhóm câu hỏi theo passage_id (cho Đọc hiểu) 
            # hoặc gom theo nhóm kỹ năng (cho Từ vựng/Ngữ pháp)
            grouped_data = {}
            for item in items:
                p_id = item.get("passage_id")
                group_key = p_id if p_id else f"{item.get('jlpt_level')}_{item.get('skill')}_STANDALONE"
                if group_key not in grouped_data:
                    grouped_data[group_key] = []
                grouped_data[group_key].append(item)

            file_q_count = 0

            for group_key, q_list in grouped_data.items():
                first_item = q_list[0]
                jlpt_level = first_item.get("jlpt_level")
                skill = first_item.get("skill")
                p_id_str = first_item.get("passage_id")
                p_text = first_item.get("passage_text")

                passage_obj = None

                # 1. Nếu là bài đọc (có passage_id & passage_text)
                if p_id_str and p_text:
                    passage_obj = (
                        db.query(ReadingPassage)
                        .filter(ReadingPassage.source_url == p_id_str)
                        .first()
                    )
                    if not passage_obj:
                        first_line = p_text.strip().split("\n")[0][:80]
                        passage_obj = ReadingPassage(
                            id=uuid.uuid4(),
                            title=f"[{jlpt_level}] {first_line}",
                            clean_content=p_text.strip(),
                            raw_html=None,
                            source_url=p_id_str,
                            jlpt_level=jlpt_level,
                        )
                        db.add(passage_obj)
                        db.flush()
                        total_passages += 1

                # 2. Tạo hoặc lấy Exam tương ứng
                exam_title = (
                    f"[{jlpt_level}] Đề đọc hiểu {p_id_str}"
                    if p_id_str
                    else f"[{jlpt_level}] Ngân hàng đề thi {skill}"
                )

                # Tìm xem Exam này đã tồn tại chưa
                if passage_obj:
                    existing_exam = (
                        db.query(Exam)
                        .filter(Exam.passage_id == passage_obj.id)
                        .first()
                    )
                else:
                    existing_exam = (
                        db.query(Exam)
                        .filter(
                            Exam.title == exam_title,
                            Exam.jlpt_level == jlpt_level,
                            Exam.skill_type == skill,
                        )
                        .first()
                    )

                if existing_exam:
                    exam = existing_exam
                else:
                    exam = Exam(
                        id=uuid.uuid4(),
                        title=exam_title,
                        skill_type=skill,
                        jlpt_level=jlpt_level,
                        passage_id=passage_obj.id if passage_obj else None,
                        is_generated_by_ai=False,
                    )
                    db.add(exam)
                    db.flush()
                    total_exams += 1

                # 3. Nạp danh sách câu hỏi vào Exam
                for q_data in q_list:
                    q_text = q_data.get("question_text")
                    q_type = q_data.get("question_type")
                    explanation = q_data.get("explanation")
                    options_data = q_data.get("options", [])

                    # Tránh import trùng lặp câu hỏi trong cùng một exam
                    existing_q = (
                        db.query(Question)
                        .filter(
                            Question.exam_id == exam.id,
                            Question.question_text == q_text,
                        )
                        .first()
                    )
                    if existing_q:
                        continue

                    question = Question(
                        id=uuid.uuid4(),
                        exam_id=exam.id,
                        question_text=q_text,
                        question_type=q_type,
                        correct_answer=None,  # Để NULL theo quy ước trong model
                        explanation=explanation,
                        evidence=None,
                    )
                    db.add(question)
                    db.flush()

                    # 4. Nạp các Option đáp án
                    for opt in options_data:
                        option = QuestionOption(
                            id=uuid.uuid4(),
                            question_id=question.id,
                            option_key=opt.get("option_key"),
                            option_text=opt.get("option_text"),
                            is_correct=opt.get("is_correct", False),
                        )
                        db.add(option)
                        total_options += 1

                    file_q_count += 1
                    total_questions += 1

            print(f" -> Hoàn tất: nạp thành công {file_q_count} câu hỏi từ {filename}")

        db.commit()
        print("\n==========================================")
        print(" ĐÃ IMPORT DỮ LIỆU THÀNH CÔNG VÀO DATABASE!")
        print(f" - Tổng số Bài đọc (Passages) : {total_passages}")
        print(f" - Tổng số Đề thi (Exams)     : {total_exams}")
        print(f" - Tổng số Câu hỏi (Questions): {total_questions}")
        print(f" - Tổng số Đáp án (Options)   : {total_options}")
        print("==========================================")

    except Exception as e:
        db.rollback()
        print(f"\n Xảy ra lỗi khi import: {e}")
        raise e
    finally:
        db.close()


if __name__ == "__main__":
    import_all()