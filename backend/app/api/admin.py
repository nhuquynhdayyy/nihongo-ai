import uuid
import html
from typing import List, Optional, Literal
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.models.database import Exam, ExamSubmission, Question, QuestionOption, ReadingPassage, User

try:
    from app.api.endpoints.auth import require_admin
except ImportError:
    from app.api.auth import require_admin

router = APIRouter(
    prefix="/api/admin",
    tags=["admin"],
    dependencies=[Depends(require_admin)],
)


# ==========================================
# 1. SCHEMAS
# ==========================================

class QuestionOptionSchema(BaseModel):
    option_key: Literal["A", "B", "C", "D"]
    option_text: str
    is_correct: bool = False


class ExamQuestionItemSchema(BaseModel):
    jlpt_level: Literal["N1", "N2", "N3", "N4", "N5"]
    skill: Literal["VOCAB", "GRAMMAR", "READING"]
    question_type: str
    passage_id: Optional[str] = None
    passage_text: Optional[str] = None
    question_text: str
    options: List[QuestionOptionSchema] = Field(..., min_length=4, max_length=4)
    explanation: Optional[str] = None


# ==========================================
# 2. HELPER
# ==========================================

def _create_furigana_html(text: str) -> str:
    try:
        import pykakasi
        kks = pykakasi.kakasi()
        lines = text.split("\n")
        html_lines = []
        for line in lines:
            if not line.strip():
                html_lines.append("<br/>")
                continue
            result = kks.convert(line)
            line_html = ""
            for item in result:
                orig, hira = item['orig'], item['hira']
                if orig != hira:
                    line_html += f"<ruby>{html.escape(orig)}<rt>{html.escape(hira)}</rt></ruby>"
                else:
                    line_html += html.escape(orig)
            html_lines.append(f"<p>{line_html}</p>")
        return "".join(html_lines)
    except Exception:
        return ""


# ==========================================
# 3. ENDPOINTS
# ==========================================

@router.get("/stats")
def get_admin_dashboard_stats(db: Session = Depends(get_db)):
    total_passages = db.query(ReadingPassage).count()
    total_questions = db.query(Question).count()
    
    questions_by_type = (
        db.query(Question.question_type, func.count(Question.id))
        .group_by(Question.question_type)
        .all()
    )

    passages_by_level = (
        db.query(ReadingPassage.jlpt_level, func.count(ReadingPassage.id))
        .group_by(ReadingPassage.jlpt_level)
        .all()
    )

    return {
        "total_passages": total_passages,
        "total_questions": total_questions,
        "questions_by_type": {q_type: cnt for q_type, cnt in questions_by_type},
        "passages_by_level": {lvl: cnt for lvl, cnt in passages_by_level},
    }


@router.get("/passages")
def list_passages(
    level: Optional[str] = Query(None, description="Lọc theo cấp độ: N1, N2, N3, N4, N5"),
    q_type: Optional[str] = Query(None, description="Lọc theo dạng bài đọc"),
    keyword: Optional[str] = Query(None, description="Tìm kiếm tiêu đề hoặc nội dung"),
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=50),
    db: Session = Depends(get_db),
):
    query = db.query(ReadingPassage)
    
    if level and level != "ALL":
        query = query.filter(ReadingPassage.jlpt_level == level.upper())
        
    if keyword:
        query = query.filter(
            ReadingPassage.title.ilike(f"%{keyword}%") | 
            ReadingPassage.clean_content.ilike(f"%{keyword}%")
        )

    if q_type and q_type != "ALL":
        query = query.join(Exam, Exam.passage_id == ReadingPassage.id)\
                     .join(Question, Question.exam_id == Exam.id)\
                     .filter(Question.question_type == q_type)\
                     .distinct()

    total = query.count()
    offset = (page - 1) * page_size
    passages = query.order_by(ReadingPassage.created_at.desc()).offset(offset).limit(page_size).all()

    items = []
    for p in passages:
        questions = (
            db.query(Question.question_type)
            .join(Exam, Question.exam_id == Exam.id)
            .filter(Exam.passage_id == p.id)
            .all()
        )
        types_set = list(set(q[0] for q in questions if q[0]))

        items.append({
            "id": str(p.id),
            "title": p.title,
            "source_url": p.source_url,
            "jlpt_level": p.jlpt_level,
            "clean_content": p.clean_content,
            "has_furigana": bool(p.raw_html),
            "question_count": len(questions),
            "question_types": types_set,
            "created_at": p.created_at.isoformat() if p.created_at else None,
        })

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": items,
    }


@router.get("/passages/{passage_id}")
def get_passage_detail(passage_id: uuid.UUID, db: Session = Depends(get_db)):
    passage = db.query(ReadingPassage).filter(ReadingPassage.id == passage_id).first()
    if not passage:
        raise HTTPException(status_code=404, detail="Không tìm thấy bài đọc")

    exams = (
        db.query(Exam)
        .options(joinedload(Exam.questions).joinedload(Question.options))
        .filter(Exam.passage_id == passage_id)
        .all()
    )

    questions_data = []
    for exam in exams:
        for q in exam.questions:
            questions_data.append({
                "id": str(q.id),
                "question_text": q.question_text,
                "question_type": q.question_type,
                "explanation": q.explanation,
                "evidence": q.evidence,
                "options": [
                    {
                        "option_key": opt.option_key,
                        "option_text": opt.option_text,
                        "is_correct": opt.is_correct,
                    }
                    for opt in q.options
                ],
            })

    return {
        "id": str(passage.id),
        "title": passage.title,
        "source_url": passage.source_url,
        "jlpt_level": passage.jlpt_level,
        "clean_content": passage.clean_content,
        "raw_html": passage.raw_html,
        "questions": questions_data,
    }


@router.delete("/passages/{passage_id}")
def delete_passage(passage_id: uuid.UUID, db: Session = Depends(get_db)):
    passage = db.query(ReadingPassage).filter(ReadingPassage.id == passage_id).first()
    if not passage:
        raise HTTPException(status_code=404, detail="Không tìm thấy bài đọc")

    exams = db.query(Exam).filter(Exam.passage_id == passage_id).all()
    deleted_questions_count = 0

    for exam in exams:
        questions = db.query(Question).filter(Question.exam_id == exam.id).all()
        for q in questions:
            db.query(QuestionOption).filter(QuestionOption.question_id == q.id).delete()
            db.delete(q)
            deleted_questions_count += 1
        db.delete(exam)

    db.delete(passage)
    db.commit()

    return {
        "message": f"Đã xóa thành công bài đọc và {deleted_questions_count} câu hỏi liên quan."
    }


@router.post("/import-questions", status_code=status.HTTP_201_CREATED)
def import_questions_from_schema(items: List[ExamQuestionItemSchema], db: Session = Depends(get_db)):
    if not items:
        raise HTTPException(status_code=400, detail="Danh sách câu hỏi không được rỗng.")

    passages_cache = {}
    exams_cache = {}
    created_questions_count = 0

    for item in items:
        correct_count = sum(1 for opt in item.options if opt.is_correct)
        if correct_count != 1:
            raise HTTPException(
                status_code=400,
                detail=f"Câu hỏi '{item.question_text[:30]}...' phải có chính xác 1 đáp án đúng."
            )

        passage_db_id = None
        if item.passage_id and item.passage_text:
            p_key = item.passage_id.strip()
            if p_key in passages_cache:
                passage_db_id = passages_cache[p_key]
            else:
                existing_p = db.query(ReadingPassage).filter(ReadingPassage.source_url == p_key).first()
                if existing_p:
                    passage_db_id = existing_p.id
                else:
                    new_p_id = uuid.uuid4()
                    first_line = item.passage_text.strip().split("\n")[0][:80]
                    raw_html = _create_furigana_html(item.passage_text)
                    new_p = ReadingPassage(
                        id=new_p_id,
                        title=f"[{item.jlpt_level}] {first_line}",
                        clean_content=item.passage_text.strip(),
                        raw_html=raw_html if raw_html else None,
                        source_url=p_key,
                        jlpt_level=item.jlpt_level,
                    )
                    db.add(new_p)
                    db.flush()
                    passage_db_id = new_p_id

                passages_cache[p_key] = passage_db_id

        exam_key = (item.skill, item.jlpt_level, passage_db_id)
        if exam_key in exams_cache:
            exam_id = exams_cache[exam_key]
        else:
            exam_id = uuid.uuid4()
            title = f"Đề {item.skill} {item.jlpt_level}"
            if passage_db_id:
                title += f" - Bài {item.passage_id}"
            
            exam = Exam(
                id=exam_id,
                title=title,
                jlpt_level=item.jlpt_level,
                skill_type=item.skill,
                passage_id=passage_db_id,
                is_generated_by_ai=False,
            )
            db.add(exam)
            db.flush()
            exams_cache[exam_key] = exam_id

        question_id = uuid.uuid4()
        question = Question(
            id=question_id,
            exam_id=exam_id,
            question_text=item.question_text,
            question_type=item.question_type,
            explanation=item.explanation,
        )
        db.add(question)

        for opt in item.options:
            option = QuestionOption(
                id=uuid.uuid4(),
                question_id=question_id,
                option_key=opt.option_key,
                option_text=opt.option_text,
                is_correct=opt.is_correct,
            )
            db.add(option)

        created_questions_count += 1

    db.commit()
    return {
        "message": f"Nạp thành công {created_questions_count} câu hỏi vào Database.",
        "total_questions": created_questions_count,
    }


@router.get("/users")
def get_user_list(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    users = db.query(User).order_by(User.created_at.desc()).all()
    result = []
    for u in users:
        submission_count = db.query(ExamSubmission).filter(ExamSubmission.user_id == u.id).count()
        result.append({
            "id": str(u.id),
            "email": u.email,
            "full_name": u.full_name or "Chưa cập nhật",
            "role": u.role,
            "target_level": u.target_level,
            "attempt_count": submission_count,
            "submission_count": submission_count,
            "created_at": u.created_at.strftime("%Y-%m-%d %H:%M") if u.created_at else ""
        })
    return result


@router.get("/users/{user_id}")
def get_user_detail(
    user_id: uuid.UUID,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    target_user = db.query(User).filter(User.id == user_id).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")

    submissions = (
        db.query(ExamSubmission)
        .filter(ExamSubmission.user_id == target_user.id)
        .order_by(ExamSubmission.submitted_at.desc())
        .all()
    )

    return {
        "id": str(target_user.id),
        "email": target_user.email,
        "full_name": target_user.full_name or "ChÆ°a cáº­p nháº­t",
        "role": target_user.role,
        "target_level": target_user.target_level,
        "created_at": target_user.created_at.isoformat() if target_user.created_at else None,
        "submissions": [
            {
                "id": str(submission.id),
                "exam_type": submission.exam_type,
                "total_questions": submission.total_questions,
                "correct_count": submission.correct_count,
                "score": float(submission.score),
                "duration_seconds": submission.duration_seconds,
                "submitted_at": submission.submitted_at.isoformat() if submission.submitted_at else None,
            }
            for submission in submissions
        ],
    }


@router.patch("/users/{user_id}/role")
def update_user_role(
    user_id: uuid.UUID,
    role: str = Query(..., pattern="^(user|admin)$"),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    target_user = db.query(User).filter(User.id == user_id).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")
    target_user.role = role
    db.commit()
    return {"message": f"Đã đổi quyền của {target_user.email} thành {role}"}


@router.get("/questions")
def list_questions(
    skill: str = Query("VOCAB", description="Lọc theo skill: VOCAB, GRAMMAR, READING"),
    level: Optional[str] = Query(None, description="Lọc level: N1, N2, N3, N4, N5"),
    q_type: Optional[str] = Query(None, description="Lọc theo dạng bài"),
    keyword: Optional[str] = Query(None, description="Từ khóa tìm kiếm"),
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=50),
    db: Session = Depends(get_db),
):
    query = (
        db.query(Question)
        .join(Exam, Question.exam_id == Exam.id)
        .options(
            joinedload(Question.options),
            joinedload(Question.exam).joinedload(Exam.passage)  # Lấy kèm bài đọc nếu có
        )
        .filter(Exam.skill_type == skill.upper())
    )

    if level and level != "ALL":
        query = query.filter(Exam.jlpt_level == level.upper())

    if q_type and q_type != "ALL":
        query = query.filter(Question.question_type == q_type)

    if keyword:
        query = query.filter(Question.question_text.ilike(f"%{keyword}%"))

    total = query.count()
    offset = (page - 1) * page_size
    questions = query.order_by(Question.id.desc()).offset(offset).limit(page_size).all()

    items = []
    for q in questions:
        passage = q.exam.passage if q.exam and q.exam.passage else None
        items.append({
            "id": str(q.id),
            "jlpt_level": q.exam.jlpt_level if q.exam else "",
            "question_type": q.question_type,
            "question_text": q.question_text,
            "explanation": q.explanation,
            "passage_id": passage.source_url if passage else None,
            "passage_text": passage.clean_content if passage else None,
            "options": [
                {
                    "option_key": opt.option_key,
                    "option_text": opt.option_text,
                    "is_correct": opt.is_correct,
                }
                for opt in q.options
            ],
        })

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": items,
    }


@router.delete("/questions/{question_id}")
def delete_question(question_id: uuid.UUID, db: Session = Depends(get_db)):
    q = db.query(Question).filter(Question.id == question_id).first()
    if not q:
        raise HTTPException(status_code=404, detail="Không tìm thấy câu hỏi")
    db.delete(q)
    db.commit()
    return {"message": "Đã xóa câu hỏi thành công"}
