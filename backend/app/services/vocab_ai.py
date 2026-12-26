import random
import re
import uuid

from sqlalchemy.orm import Session

from app.core.ai import ai_client
from app.core.validators import validate_single_correct_answer, ValidationError
from app.models.database import ReadingPassage, Exam, Question, QuestionOption
from app.schemas.question import QuestionOut
from app.schemas.vocab import VocabDistractorSchema, VocabGenerateRequest
from app.services.nlp_tokenizer import process_passage

OPTION_KEYS = ["A", "B", "C", "D"]

VOCAB_DISTRACTOR_SCHEMA = {
    "type": "object",
    "properties": {
        "wrong_options": {
            "type": "array",
            "items": {"type": "string"},
            "minItems": 3,
            "maxItems": 3,
        },
        "explanation": {"type": "string"},
    },
    "required": ["wrong_options", "explanation"],
}


def _clean_text_artifacts(text: str) -> str:
    """Loại bỏ triệt để các ký tự Private Use Area (\uE000-\uF8FF) và ký tự rác từ tokenizer."""
    return re.sub(r"[\ue000-\uf8ff\u25a1\ufffd]", "", str(text)).strip()


def _clean_option(text: str) -> str:
    """Lọc sạch các tiền tố rác như 'Giải thích:', 'A.', dấu ngoặc, romaji thừa."""
    text = _clean_text_artifacts(text)
    text = re.sub(r"^(Giải thích|Đáp án|Option)[\s\S]*?[:：]", "", text, flags=re.IGNORECASE).strip()
    text = re.sub(r"^[A-Da-d1-4][\.\s:：]+", "", text).strip()
    text = re.sub(r"\([a-zA-Z\s,]+\)", "", text).strip()
    return text


def _collect_candidates(db: Session, jlpt_level: str) -> list[dict]:
    passages = db.query(ReadingPassage).all()

    candidates: list[dict] = []
    seen: set[str] = set()
    for passage in passages:
        words = process_passage(passage.id, db)
        for item in words:
            if item["jlpt_level"] != jlpt_level:
                continue
            surface = _clean_text_artifacts(item.get("word", ""))
            reading = _clean_text_artifacts(item.get("reading", ""))
            if not surface or not reading or surface == reading:
                continue
            dict_form = item.get("dictionary_form", "")
            if dict_form in seen:
                continue
            seen.add(dict_form)

            item["word"] = surface
            item["reading"] = reading
            item["context_sentence"] = _clean_text_artifacts(item.get("context_sentence", ""))
            candidates.append(item)

    return candidates


def _resolve_correct_answer(word: dict, question_type: str) -> tuple[str, str, str]:
    target_surface = _clean_text_artifacts(word.get("word") or word["dictionary_form"])
    correct_reading = _clean_text_artifacts(word["reading"])
    sentence = _clean_text_artifacts(word.get("context_sentence", ""))

    if "READING" in question_type.upper():
        # Dạng bài: Chọn cách đọc Hiragana cho từ Hán tự
        correct_answer = correct_reading
        highlighted = f"【{target_surface}】"
        if target_surface in sentence:
            question_text = sentence.replace(target_surface, highlighted, 1)
        else:
            question_text = f"{sentence} ({highlighted})"
    else:
        # Dạng bài: Chọn chữ Hán Kanji cho cách đọc Hiragana
        correct_answer = target_surface
        highlighted = f"【{correct_reading}】"
        if target_surface in sentence:
            question_text = sentence.replace(target_surface, highlighted, 1)
        elif correct_reading in sentence:
            question_text = sentence.replace(correct_reading, highlighted, 1)
        else:
            question_text = f"{sentence} ({highlighted})"

    return correct_answer, question_text, target_surface


def _build_prompt(word: dict, question_type: str, correct_answer: str, target_surface: str) -> str:
    is_reading = "READING" in question_type.upper()

    if is_reading:
        mode_rules = f"""Dạng bài: CHỌN CÁCH ĐỌC HIRAGANA CHO CHỮ HÁN.
Chữ Hán: {target_surface}
Cách đọc đúng (Hiragana): {correct_answer}

Nhiệm vụ: Tạo đúng 3 cách đọc SAI (wrong_options) bằng chữ Hiragana dựa trên chính từ "{target_surface}".
- 3 phương án sai BẮT BUỘC là HIRAGANA thuần túy (KHÔNG dùng chữ Hán/Kanji).
- Có độ dài ký tự xấp xỉ "{correct_answer}", dựa trên cách đọc âm On/Kun khác, lỗi trường âm hoặc âm đục.
- TUYỆT ĐỐI KHÔNG giải thích trong wrong_options.
Giải thích: Mẫu: "'{correct_answer}' là cách đọc chính xác của chữ Hán '{target_surface}'." """
    else:
        mode_rules = f"""Dạng bài: CHỌN CHỮ HÁN (KANJI) THEO CÁCH ĐỌC HIRAGANA.
Cách đọc trong câu: {word['reading']}
Chữ Hán ĐÚNG: {correct_answer}

Nhiệm vụ: Tạo đúng 3 chữ Hán SAI (wrong_options) gây nhầm lẫn.
- 3 phương án sai BẮT BUỘC PHẢI LÀ CHỮ HÁN / KANJI (TUYỆT ĐỐI KHÔNG sinh chữ Hiragana).
- Chữ Hán sai phải có bộ thủ tương tự, nét giống hoặc cách phát âm gần giống với "{correct_answer}".
- Ví dụ nếu chữ đúng là "袋", 3 chữ sai phải là: ["包", "装", "俵"].
- TUYỆT ĐỐI KHÔNG giải thích trong wrong_options.
Giải thích: Mẫu: "'{correct_answer}' là chữ Hán chính xác mang nghĩa phù hợp trong ngữ cảnh câu này." """

    return f"""Bạn là chuyên gia khảo thí biên soạn đề thi trắc nghiệm JLPT {word['jlpt_level']}.
{mode_rules}

QUY TẮC BẮT BUỘC:
1. "wrong_options": Danh sách đúng 3 phương án sai, cùng kiểu chữ với "{correct_answer}", không trùng nhau và không trùng với "{correct_answer}".
2. "explanation": Viết 1-2 câu hoàn chỉnh 100% bằng TIẾNG VIỆT (Vietnamese). CẤM dùng tiếng Trung (cấm chữ Hán giản thể: 的, 正确, 读音, 因为, 错误, 选项)."""


async def generate_vocab_questions(db: Session, request: VocabGenerateRequest) -> list[QuestionOut]:
    candidates = _collect_candidates(db, request.jlpt_level)
    if len(candidates) < request.num_questions:
        raise ValueError(
            f"Không đủ từ vựng cấp độ {request.jlpt_level} để sinh "
            f"{request.num_questions} câu hỏi (tìm được {len(candidates)} từ)."
        )

    target_count = min(request.num_questions, 4)
    chosen_words = random.sample(candidates, target_count)

    new_exam = Exam(
        id=uuid.uuid4(),
        title=f"Luyện từ vựng/Hán tự {request.jlpt_level}",
        skill_type="VOCAB",
        jlpt_level=request.jlpt_level,
        is_generated_by_ai=True,
    )
    db.add(new_exam)
    db.flush()

    is_reading = "READING" in request.question_type.upper()
    saved_questions: list[Question] = []

    for word in chosen_words:
        correct_answer, question_text, target_surface = _resolve_correct_answer(word, request.question_type)

        try:
            prompt = _build_prompt(word, request.question_type, correct_answer, target_surface)
            messages = [{"role": "user", "content": prompt}]
            raw_dict = await ai_client.chat_json(
                messages=messages,
                temperature=0.3,
                ollama_schema=VOCAB_DISTRACTOR_SCHEMA,
            )
            ai_result = VocabDistractorSchema.model_validate(raw_dict)
        except Exception:
            continue

        cleaned_wrong = [_clean_option(opt) for opt in ai_result.wrong_options if _clean_option(opt)]

        # Lọc bỏ các phương án lệch định dạng so với đáp án đúng
        if is_reading:
            # Chọn cách đọc: loại các lựa chọn lỡ chứa Kanji
            cleaned_wrong = [w for w in cleaned_wrong if not re.search(r"[\u4e00-\u9faf]", w)]
        else:
            # Chọn Kanji: loại các lựa chọn lỡ chứa Hiragana đơn thuần
            cleaned_wrong = [w for w in cleaned_wrong if re.search(r"[\u4e00-\u9faf]", w)]

        # Bù phương án dự phòng an toàn nếu AI sinh thiếu
        fallback_pool = ["包", "装", "俵", "制", "製"] if not is_reading else [f"{correct_answer}ん", f"{correct_answer}り"]
        for fb in fallback_pool:
            if len(cleaned_wrong) >= 3:
                break
            if fb != correct_answer and fb not in cleaned_wrong:
                cleaned_wrong.append(fb)

        cleaned_wrong = cleaned_wrong[:3]
        while len(cleaned_wrong) < 3:
            fallback = f"{correct_answer}{len(cleaned_wrong) + 1}"
            if fallback != correct_answer and fallback not in cleaned_wrong:
                cleaned_wrong.append(fallback)
        all_options = [correct_answer, *cleaned_wrong]
        random.shuffle(all_options)
        options_map = dict(zip(OPTION_KEYS, all_options))
        correct_key = OPTION_KEYS[all_options.index(correct_answer)]

        try:
            validate_single_correct_answer(options=options_map, correct_key=correct_key)
        except ValidationError:
            continue

        explanation = ai_result.explanation
        if re.search(r"[\u4e00-\u9fff]", explanation) and not any(k in explanation for k in ["là", "của", "đúng", "sai"]):
            if is_reading:
                explanation = f"'{correct_answer}' là cách đọc chính xác của chữ Hán '{target_surface}'."
            else:
                explanation = f"'{correct_answer}' là chữ Hán chính xác tương ứng với cách đọc '{word['reading']}' trong câu."

        db_question = Question(
            id=uuid.uuid4(),
            exam_id=new_exam.id,
            question_text=question_text,
            question_type=request.question_type,
            explanation=explanation,
        )
        for key in OPTION_KEYS:
            db_question.options.append(
                QuestionOption(
                    id=uuid.uuid4(),
                    option_key=key,
                    option_text=options_map[key],
                    is_correct=(key == correct_key),
                )
            )

        db.add(db_question)
        saved_questions.append(db_question)

    db.commit()

    for q in saved_questions:
        db.refresh(q)

    return [QuestionOut.model_validate(q) for q in saved_questions]
