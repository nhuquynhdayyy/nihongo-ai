import random
import re
from threading import Lock
import uuid

from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.ai import ai_client
from app.core.database import SessionLocal
from app.core.validators import ValidationError, validate_single_correct_answer
from app.models.database import Grammar
from app.schemas.question import QuestionOptionOut, QuestionOut


PARTICLES = ["は", "が", "を", "に", "で", "へ", "と", "も", "の", "から", "まで"]

_ANSWER_STORE: dict[uuid.UUID, tuple[str, str]] = {}
_ANSWER_STORE_LOCK = Lock()


class GrammarQuestionRaw(BaseModel):
    complete_sentence: str = Field(..., description="Câu tiếng Nhật tự nhiên hoàn chỉnh, có nghĩa thực tế")
    target_answer: str = Field(..., description="Cụm ngữ pháp hoặc động từ chia đúng nằm trong câu cần đục lỗ")
    option_a: str
    option_b: str
    option_c: str
    option_d: str
    correct_option: str
    explanation: str


GRAMMAR_JSON_SCHEMA = {
    "type": "object",
    "properties": {
        "complete_sentence": {"type": "string"},
        "target_answer": {"type": "string"},
        "option_a": {"type": "string"},
        "option_b": {"type": "string"},
        "option_c": {"type": "string"},
        "option_d": {"type": "string"},
        "correct_option": {"type": "string"},
        "explanation": {"type": "string"},
    },
    "required": [
        "complete_sentence",
        "target_answer",
        "option_a",
        "option_b",
        "option_c",
        "option_d",
        "correct_option",
        "explanation",
    ],
}


def _clean_text(text: str) -> str:
    cleaned = re.sub(r"[()（）1-4１-４A-Da-d\.\s:：【】]", "", str(text)).strip()
    return cleaned if cleaned else str(text).strip()


def _ensure_vietnamese_explanation(explanation: str, pattern: str, meaning_vi: str, target: str) -> str:
    """
    Neo giải thích vào `meaning_vi` (đã được con người xác minh trong DB)
    thay vì tin 100% vào explanation tự do của model — vì đã phát hiện
    model có thể chọn ĐÚNG pattern nhưng diễn giải SAI Ý NGHĨA của chính
    pattern đó (ví dụ: mô tả てもいいです như thể nó là ながら).

    Chiến lược: LUÔN bắt đầu bằng câu neo nghĩa chuẩn từ meaning_vi (đảm
    bảo đúng), sau đó nối thêm phần giải thích ngữ cảnh cụ thể của model
    NẾU nó không có Chinese/quá ngắn/chứa mẫu câu đáng ngờ (giữ được phần
    "tại sao đúng trong câu này" mà model có thể giải thích tốt, dù phần
    "pattern nghĩa là gì" luôn lấy từ nguồn đã kiểm chứng).
    """
    anchor = f"Cấu trúc '{pattern}' nghĩa là: {meaning_vi.rstrip('.')}."

    has_chinese = re.search(r"[\u4e00-\u9fff]", explanation) and not any(
        k in explanation for k in ["là", "của", "được", "dùng", "trong", "chính xác", "câu", "nghĩa", "kết hợp"]
    )
    has_stray_english = re.search(r"\b[A-Z]{4,}\b", explanation)  # bắt lỗi kiểu "THINKING" chen vào câu tiếng Việt
    is_invalid = (
        len(explanation.strip()) < 8
        or any(x in explanation.lower() for x in ["te wa", "phải dùng", "dùng '"])
        or has_chinese
        or has_stray_english
    )

    if is_invalid:
        return f"{anchor} Trong câu này, '{target}' là dạng chia đúng theo cấu trúc trên."

    # Explanation của model coi như hợp lệ về mặt hình thức -> giữ lại làm
    # phần bổ sung NGỮ CẢNH CỤ THỂ, nhưng câu ĐẦU vẫn luôn là anchor chuẩn
    # để đảm bảo học viên không học nhầm nghĩa gốc của pattern.
    return f"{anchor} {explanation.strip()}"


def _raw_to_question(raw: GrammarQuestionRaw, question_mode: str, grammar_pattern: str, meaning_vi: str) -> QuestionOut:
    raw.option_a = _clean_text(raw.option_a)
    raw.option_b = _clean_text(raw.option_b)
    raw.option_c = _clean_text(raw.option_c)
    raw.option_d = _clean_text(raw.option_d)
    target = _clean_text(raw.target_answer)

    options_map = {
        "A": raw.option_a,
        "B": raw.option_b,
        "C": raw.option_c,
        "D": raw.option_d,
    }

    normalized_correct = raw.correct_option.strip().upper()[:1]
    if normalized_correct not in options_map:
        normalized_correct = "A"

    options_map[normalized_correct] = target

    seen = {target}
    if "particle" in question_mode.lower():
        pool = [p for p in PARTICLES if p != target]
        random.shuffle(pool)
        for k in ["A", "B", "C", "D"]:
            if k == normalized_correct:
                continue
            val = options_map[k]
            if val in seen or not val or val not in PARTICLES:
                val = pool.pop() if pool else "に"
            options_map[k] = val
            seen.add(val)
    else:
        stem = target
        for tail in ["ながら", "そう", "ます", "ました", "ません", "ている", "ていた", "ても", "ないで", "れば", "ない", "て", "た", "る"]:
            if target.endswith(tail):
                stem = target[: -len(tail)]
                break

        standard_forms = [f"{stem}る", f"{stem}た", f"{stem}て", f"{stem}ない", f"{stem}れば", f"{stem}ながら", f"{stem}そう"]
        for k in ["A", "B", "C", "D"]:
            if k == normalized_correct:
                continue
            val = options_map[k]
            if val in seen or not val or val == target:
                for cand in standard_forms:
                    if cand not in seen and cand != target:
                        val = cand
                        break
                else:
                    val = f"{stem}ます"
            options_map[k] = val
            seen.add(val)

    sentence = raw.complete_sentence
    if target in sentence:
        question_text = sentence.replace(target, "（ ）", 1)
    elif "（）" in sentence or "（ ）" in sentence or "（ ）" in sentence:
        question_text = re.sub(r"（\s*）", "（ ）", sentence)
    else:
        question_text = f"{sentence} （ ）"

    clean_explanation = _ensure_vietnamese_explanation(raw.explanation, grammar_pattern, meaning_vi, target)
    validate_single_correct_answer(options_map, normalized_correct)

    question = QuestionOut(
        id=uuid.uuid4(),
        question_text=question_text,
        question_type="GRAMMAR_CHOICE",
        options=[
            QuestionOptionOut(
                id=uuid.uuid4(),
                option_key=key,
                option_text=value,
            )
            for key, value in options_map.items()
        ],
    )
    with _ANSWER_STORE_LOCK:
        _ANSWER_STORE[question.id] = (normalized_correct, clean_explanation)
    return question


def check_grammar_answer(question_id: uuid.UUID, selected_option: str) -> tuple[bool, str, str] | None:
    with _ANSWER_STORE_LOCK:
        answer = _ANSWER_STORE.get(question_id)

    if answer is None:
        return None

    correct_option, explanation = answer
    return selected_option == correct_option, correct_option, explanation


def _pattern_core_suffix(pattern: str, min_len: int = 3) -> str:
    """
    Lấy phần "đuôi ổn định" của pattern để so khớp — vì phần ĐẦU 1 số
    pattern (đặc biệt volitional おう/よう) biến đổi theo động từ, nhưng
    phần ĐUÔI hầu hết pattern trong bảng grammars.py là cố định
    (と思います, ことがあります, たほうがいいです, てもいいです...).
    Không hoàn hảo 100% cho mọi pattern, nhưng đủ tốt làm lớp validate
    thứ 2 để bắt các trường hợp model lạc hẳn sang cấu trúc khác.
    """
    cleaned = pattern.strip()
    return cleaned[-min_len:] if len(cleaned) >= min_len else cleaned


def _is_pattern_grounded(pattern: str, target_answer: str, complete_sentence: str) -> bool:
    """Kiểm tra target_answer/complete_sentence có dấu vết thật của pattern
    yêu cầu hay không — chặn trường hợp model tạo câu lạc sang cấu trúc
    ngữ pháp khác trong khi vẫn ghi tên pattern cũ vào explanation."""
    suffix = _pattern_core_suffix(pattern)
    return suffix in target_answer or suffix in complete_sentence


def _target_embedded_in_sentence(target_answer: str, complete_sentence: str) -> bool:
    """
    Kiểm tra self-consistency NỘI BỘ của chính output model: target_answer
    (đáp án đúng) phải THỰC SỰ xuất hiện nguyên văn trong complete_sentence.

    Bắt đúng lỗi đã gặp: model trả complete_sentence dùng động từ A (ví dụ
    落ち着く) nhưng target_answer/options lại thuộc động từ B hoàn toàn
    khác (聞こえる) — 2 field tự mâu thuẫn nhau. Nếu không có check này,
    code sẽ rơi vào nhánh fallback "ghép （ ）thừa vào cuối câu" thay vì
    thay thế đúng chỗ, tạo ra câu hỏi vô nghĩa cho học viên.
    """
    target = _clean_text(target_answer)
    return bool(target) and target in complete_sentence


def _build_prompt(level: str, grammar: Grammar, question_mode: str, retry_hint: str = "") -> str:
    is_particle = "particle" in question_mode.lower()

    if is_particle:
        return f"""Bạn là giáo viên biên soạn đề thi JLPT {level} phần TRỢ TỪ (Particle).
Mẫu ngữ pháp: {grammar.pattern} ({grammar.meaning_vi})

Ví dụ mẫu JSON chuẩn:
{{
  "complete_sentence": "私は毎朝パンを食べて、牛乳を飲みます。",
  "target_answer": "を",
  "option_a": "を",
  "option_b": "に",
  "option_c": "で",
  "option_d": "が",
  "correct_option": "A",
  "explanation": "Trợ từ 'を' chỉ đối tượng trực tiếp của hành động ăn (パンを食べる)."
}}

YÊU CẦU:
1. Tạo 1 câu hỏi kiểm tra trợ từ hoàn toàn mới cho mẫu "{grammar.pattern}".
2. Output chuẩn JSON theo schema."""
    else:
        reference_example = (grammar.usage_notes or "").strip()
        reference_block = (
            f'Đây là 1 câu ví dụ THẬT, đã được kiểm chứng, sử dụng ĐÚNG cấu trúc "{grammar.pattern}":\n'
            f"{reference_example}\n\n"
            f"PHẢI dựa theo CÁCH CHIA ĐỘNG TỪ trong câu ví dụ trên để tạo câu MỚI (khác ngữ "
            f"cảnh, khác động từ nếu muốn, nhưng PHẢI giữ đúng cấu trúc ngữ pháp \"{grammar.pattern}\" "
            f"y hệt cách nó xuất hiện trong câu ví dụ). KHÔNG được đổi sang cấu trúc ngữ pháp khác."
            if reference_example
            else f'CẢNH BÁO: không có câu ví dụ tham chiếu cho pattern "{grammar.pattern}" — '
                 f"phải tự đảm bảo câu tạo ra dùng ĐÚNG cấu trúc này, không được lạc sang cấu trúc khác."
        )
        return f"""Bạn là chuyên gia biên soạn đề thi JLPT {level} phần CHIA THỂ ĐỘNG TỪ (Conjugation).
Cấu trúc cần kiểm tra: "{grammar.pattern}" ({grammar.meaning_vi})

{reference_block}

Ví dụ mẫu JSON chuẩn (chỉ để tham khảo ĐỊNH DẠNG output, KHÔNG phải nội dung cần theo):
{{
  "complete_sentence": "音楽を聞きながら部屋を掃除しました。",
  "target_answer": "聞きながら",
  "option_a": "聞きながら",
  "option_b": "聞いている",
  "option_c": "聞いた",
  "option_d": "聞けば",
  "correct_option": "A",
  "explanation": "Cấu trúc 'ながら' đi với động từ thể Masu bỏ masu (聞きながら) để diễn tả hai hành động diễn ra song song."
}}

QUY TẮC BẮT BUỘC:
1. "target_answer": Chỉ lấy ĐÚNG cụm động từ chia (Ví dụ: "聞きながら", "読まなくても", "食べないで"),
   và PHẢI thực sự chứa cấu trúc "{grammar.pattern}" (hoặc dạng chia tương ứng của nó), giống câu ví dụ tham chiếu ở trên.
2. "option_a", "option_b", "option_c", "option_d": 4 dạng chia thể NGẮN GỌN của CÙNG động từ đó. TUYỆT ĐỐI KHÔNG chứa cả câu hay các từ của vế khác vào options!
3. "correct_option": PHẢI TRỎ CHÍNH XÁC vào phương án khớp với "target_answer".
4. "explanation": Đúng 1 câu tiếng Việt ngắn gọn giải thích mẫu "{grammar.pattern}", PHẢI khớp với chính cấu trúc thật sự xuất hiện trong "complete_sentence" (không được nhắc tên pattern khác với câu đã tạo). CẤM TIẾNG TRUNG.
{retry_hint}"""


async def generate_grammar_questions_batch(
    level: str, count: int, question_mode: str | None = None
) -> list[QuestionOut]:
    db = SessionLocal()
    try:
        grammars = db.query(Grammar).filter(Grammar.jlpt_level == level).all()
    finally:
        db.close()

    if not grammars:
        raise ValueError(f"No grammar samples found for level {level}")

    target_mode = question_mode or "particle"
    actual_count = min(count, 2)
    selected_samples = random.sample(grammars, min(actual_count, len(grammars)))

    questions: list[QuestionOut] = []

    for g in selected_samples:
        prompt = _build_prompt(level, g, target_mode)
        raw_obj = None
        for attempt in (1, 2):  # thử tối đa 2 lần: lần đầu + 1 retry có hint sửa lỗi
            try:
                raw_dict = await ai_client.chat_json(
                    messages=[{"role": "user", "content": prompt}],
                    temperature=0.2,
                    ollama_schema=GRAMMAR_JSON_SCHEMA,
                )
                candidate = GrammarQuestionRaw.model_validate(raw_dict)
            except Exception:
                continue  # lỗi JSON/schema -> bỏ, thử lại vòng for (nếu còn attempt) hoặc bỏ qua sample này

            pattern_ok = "particle" in target_mode.lower() or _is_pattern_grounded(
                g.pattern, candidate.target_answer, candidate.complete_sentence
            )
            embedded_ok = _target_embedded_in_sentence(candidate.target_answer, candidate.complete_sentence)

            if pattern_ok and embedded_ok:
                raw_obj = candidate
                break

            # Có lỗi -> retry 1 lần với hint CỤ THỂ theo đúng loại lỗi phát hiện được
            if attempt == 1:
                problems = []
                if not pattern_ok:
                    problems.append(f'câu tạo ra KHÔNG dùng đúng cấu trúc "{g.pattern}"')
                if not embedded_ok:
                    problems.append(
                        f'"target_answer" ("{candidate.target_answer}") KHÔNG xuất hiện nguyên văn '
                        f'trong "complete_sentence" — 2 trường này đang nói về 2 động từ/cụm từ khác nhau'
                    )
                retry_hint = "\nLƯU Ý QUAN TRỌNG: lần trước " + " VÀ ".join(problems) + ". Sửa lại cho đúng."
                prompt = _build_prompt(level, g, target_mode, retry_hint=retry_hint)

        if raw_obj is None:
            continue  # cả 2 lần đều không đạt -> bỏ qua sample này, không nhét câu sai vào đề

        try:
            questions.append(_raw_to_question(raw_obj, target_mode, g.pattern, g.meaning_vi))
        except Exception:
            continue

    if not questions:
        if "particle" in target_mode.lower():
            fb_text = "私は毎朝パン（ ）食べます。"
            fb_opts = [("A", "を"), ("B", "に"), ("C", "で"), ("D", "が")]
            fb_key = "A"
            fb_exp = "Trợ từ 'を' biểu thị tân ngữ trực tiếp của hành động ăn (食べます)."
        else:
            fb_text = "音楽を（ ）勉強します。"
            fb_opts = [("A", "聞きながら"), ("B", "聞いている"), ("C", "聞いた"), ("D", "聞けば")]
            fb_key = "A"
            fb_exp = "Cấu trúc 'ながら' đi với động từ thể Masu bỏ masu để diễn tả 2 hành động diễn ra đồng thời."

        fb_q = QuestionOut(
            id=uuid.uuid4(),
            question_text=fb_text,
            question_type="GRAMMAR_CHOICE",
            options=[QuestionOptionOut(id=uuid.uuid4(), option_key=k, option_text=v) for k, v in fb_opts],
        )
        with _ANSWER_STORE_LOCK:
            _ANSWER_STORE[fb_q.id] = (fb_key, fb_exp)
        questions.append(fb_q)

    return questions


async def generate_grammar_question(
    level: str,
    grammar_pattern: str | None = None,
    excluded_patterns: set[str] | None = None,
    question_mode: str | None = None,
) -> QuestionOut:
    questions = await generate_grammar_questions_batch(level, count=1, question_mode=question_mode)
    return questions[0]