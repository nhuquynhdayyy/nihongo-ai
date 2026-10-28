import random
import threading
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.auth import get_current_user
from app.core.database import get_db
from app.models.database import LearningAttempt, LearningSession, LearningSessionItem, User, UserLessonProgress, UserVocabProgress, UserXpEvent
from app.schemas.learning import (
    LearningAnswerIn, LearningAnswerOut, LearningItemOut, LearningLessonProgressOut, LearningMnemonicIn,
    LearningQuestionOut, LearningSessionItemOut, LearningSessionOut, LearningStage, LearningStepOut,
    LearningSummaryOut, LearningSessionStartIn,
)
from app.services import curriculum
from app.services.learning_service import (
    SESSION_WORDS, SESSIONS_PER_CHUNK, build_session_plan, chunk_count, lesson_is_unlocked, leitner_review,
    calculate_answer_xp, normalize_text, retry_after_four, type_answer_matches, update_combo,
)

router = APIRouter(prefix="/api/learning", tags=["learning"])
_RATE_WINDOW_SECONDS, _RATE_LIMIT, _MAX_ANSWER_EVENTS = 60, 120, 500
_rate_lock = threading.Lock()
_rate_buckets: defaultdict[str, deque[float]] = defaultdict(deque)


def _now() -> datetime:
    return datetime.utcnow()


def _rate_limit(user_id: UUID) -> None:
    now = time.monotonic()
    with _rate_lock:
        bucket = _rate_buckets[str(user_id)]
        while bucket and now - bucket[0] > _RATE_WINDOW_SECONDS:
            bucket.popleft()
        if len(bucket) >= _RATE_LIMIT:
            raise HTTPException(status_code=429, detail="Bạn thao tác quá nhanh. Hãy thử lại sau ít phút.")
        bucket.append(now)


def _vocab_rows(level: str, lesson_id: str) -> list[dict]:
    rows = [r for r in curriculum.items(level, "vocab") if r.get("group_id") == lesson_id and r.get("word") and r.get("meaning_vi")]
    if not rows:
        raise HTTPException(status_code=404, detail="Không tìm thấy bài từ vựng.")
    return rows


def _lesson_catalog(level: str) -> list[dict]:
    return curriculum.catalog(level, "vocab")


def _lesson_index(level: str, lesson_id: str) -> tuple[list[dict], int]:
    catalog = _lesson_catalog(level)
    for index, group in enumerate(catalog):
        if group["id"] == lesson_id:
            return catalog, index
    raise HTTPException(status_code=404, detail="Không tìm thấy bài từ vựng.")


def _lesson_stats(db: Session, user_id: UUID, level: str, group: dict) -> tuple[int, int]:
    rows = _vocab_rows(level, group["id"])
    ids = [str(r["id"]) for r in rows]
    known = int(db.query(func.count(UserVocabProgress.id)).filter(
        UserVocabProgress.user_id == user_id, UserVocabProgress.level == level,
        UserVocabProgress.lesson_id == group["id"], UserVocabProgress.word_id.in_(ids),
        UserVocabProgress.state == "known").scalar() or 0)
    return known, len(rows)


def _ensure_unlocked(db: Session, user_id: UUID, level: str, lesson_id: str) -> list[dict]:
    catalog, index = _lesson_index(level, lesson_id)
    if index:
        known, total = _lesson_stats(db, user_id, level, catalog[index - 1])
        if not lesson_is_unlocked(known, total):
            raise HTTPException(status_code=423, detail="Bạn cần hoàn thành ít nhất 80% bài trước để mở bài này.")
    return catalog


def _item_out(row: dict, mnemonic: str | None = None) -> LearningItemOut:
    return LearningItemOut(
        id=str(row["id"]), level=str(row.get("level") or "N5"), group_id=str(row.get("group_id") or ""),
        source=str(row.get("source") or ""), word=str(row["word"]), furigana=row.get("furigana"),
        romaji=row.get("romaji"), meaning_vi=str(row["meaning_vi"]), examples=row.get("examples") if isinstance(row.get("examples"), list) else [],
        tips=row.get("tips"), mnemonic_tip=mnemonic if mnemonic is not None else row.get("mnemonic_tip"), audio_url=row.get("audio_url") or None,
    )


def _progress_map(db: Session, user_id: UUID, level: str, lesson_id: str, ids: list[str]) -> dict[str, UserVocabProgress]:
    return {p.word_id: p for p in db.query(UserVocabProgress).filter(
        UserVocabProgress.user_id == user_id, UserVocabProgress.level == level,
        UserVocabProgress.lesson_id == lesson_id, UserVocabProgress.word_id.in_(ids)).all()}


def _options(session: LearningSession, step: dict, row: dict, rows: list[dict]) -> list[str]:
    if step["kind"] == "type":
        return []
    correct = str(row["meaning_vi"] if step["kind"] == "mcq" else row["word"])
    candidates = list(dict.fromkeys(str(other["meaning_vi"] if step["kind"] == "mcq" else other["word"]) for other in rows if other["id"] != step["word_id"]))
    rng = random.Random(f"{session.id}:{step['step_id']}:{step['kind']}")
    rng.shuffle(candidates)
    values = [correct, *candidates[:3]]
    rng.shuffle(values)
    return values


def _word_item_id(session: LearningSession, word_id: str) -> UUID:
    for item in session.items:
        if item.word_id == word_id:
            return item.id
    raise HTTPException(status_code=422, detail="Từ không thuộc phiên học này.")


def _step_out(session: LearningSession, step: dict, rows_by_id: dict[str, dict], progress: dict[str, UserVocabProgress], position: int, total: int) -> LearningStepOut:
    row = rows_by_id[step["word_id"]]
    custom = progress.get(step["word_id"])
    return LearningStepOut(
        step_id=str(step["step_id"]), session_item_id=_word_item_id(session, step["word_id"]), word_id=step["word_id"],
        phase=int(step["phase"]), batch_index=step.get("batch_index"), stage=LearningStage(step["kind"]), status=step.get("status", "pending"),
        item=_item_out(row, custom.mnemonic if custom else None), options=_options(session, step, row, list(rows_by_id.values())), position=position, total=total,
    )


def _current_step(session: LearningSession) -> dict | None:
    return (session.steps or [None])[0]


def _question_from_step(session: LearningSession, rows_by_id: dict[str, dict], progress: dict[str, UserVocabProgress]) -> LearningQuestionOut | None:
    step = _current_step(session)
    if not step or step["word_id"] not in rows_by_id:
        return None
    item = _word_item_id(session, step["word_id"])
    custom = progress.get(step["word_id"])
    return LearningQuestionOut(session_item_id=item, word_id=step["word_id"], stage=LearningStage(step["kind"]),
        item=_item_out(rows_by_id[step["word_id"]], custom.mnemonic if custom else None), options=_options(session, step, rows_by_id[step["word_id"]], list(rows_by_id.values())),
        position=session.completed_steps + 1, total=session.total_steps)


def _summary(session: LearningSession) -> LearningSummaryOut:
    wrong = set(session.wrong_word_ids or [])
    return LearningSummaryOut(xp_earned=session.xp_earned, known_count=sum(i.status == "known" for i in session.items),
        learning_count=sum(i.status == "learning" for i in session.items), known_before_count=sum(i.known_before for i in session.items),
        max_combo=session.max_combo, review_count=len(wrong))


def _session_out(session: LearningSession, rows: list[dict], db: Session) -> LearningSessionOut:
    rows_by_id = {str(r["id"]): r for r in rows}
    progress = _progress_map(db, session.user_id, session.level, session.lesson_id, list(rows_by_id))
    items = [LearningSessionItemOut(session_item_id=i.id, word_id=i.word_id, item_order=i.item_order, stage=LearningStage.intro,
        status=i.status, known_before=i.known_before, item=_item_out(rows_by_id[i.word_id], progress.get(i.word_id).mnemonic if progress.get(i.word_id) else None))
        for i in sorted(session.items, key=lambda value: value.item_order) if i.word_id in rows_by_id]
    steps = [_step_out(session, step, rows_by_id, progress, session.completed_steps + index + 1, session.total_steps)
             for index, step in enumerate(session.steps or []) if step["word_id"] in rows_by_id]
    return LearningSessionOut(id=session.id, level=session.level, lesson_id=session.lesson_id, batch_size=session.batch_size, status=session.status,
        xp_earned=session.xp_earned, current_combo=session.current_combo, max_combo=session.max_combo, total_steps=session.total_steps,
        completed_steps=session.completed_steps, chunk_index=session.chunk_index, chunk_session_index=session.chunk_session_index,
        chunk_session_count=chunk_count(len(rows)), started_at=session.started_at, items=items,
        current_question=None if session.status != "active" else _question_from_step(session, rows_by_id, progress), steps=steps,
        summary=_summary(session) if session.status == "completed" else None)


def _sync_lesson_progress(db: Session, user_id: UUID, level: str, lesson_id: str, rows: list[dict], sessions_completed: int | None = None) -> tuple[int, int]:
    ids = [str(r["id"]) for r in rows]
    known = int(db.query(func.count(UserVocabProgress.id)).filter(UserVocabProgress.user_id == user_id, UserVocabProgress.level == level,
        UserVocabProgress.lesson_id == lesson_id, UserVocabProgress.word_id.in_(ids), UserVocabProgress.state == "known").scalar() or 0)
    progress = db.query(UserLessonProgress).filter_by(user_id=user_id, level=level, lesson_id=lesson_id).first()
    if progress is None:
        progress = UserLessonProgress(user_id=user_id, level=level, lesson_id=lesson_id)
        db.add(progress)
    progress.total_items, progress.known_items, progress.is_unlocked = len(rows), known, True
    progress.is_completed = known >= len(rows) if rows else False
    progress.chunk_count = chunk_count(len(rows))
    if sessions_completed is not None:
        progress.sessions_completed = sessions_completed
    progress.current_chunk = min(progress.sessions_completed // SESSIONS_PER_CHUNK, max(progress.chunk_count - 1, 0))
    catalog, index = _lesson_index(level, lesson_id)
    if index + 1 < len(catalog) and lesson_is_unlocked(known, len(rows)):
        next_group = catalog[index + 1]
        next_progress = db.query(UserLessonProgress).filter_by(user_id=user_id, level=level, lesson_id=next_group["id"]).first()
        if next_progress is None:
            next_progress = UserLessonProgress(user_id=user_id, level=level, lesson_id=next_group["id"], total_items=next_group["count"])
            db.add(next_progress)
        next_progress.is_unlocked = True
    return known, len(rows)


def _update_word_progress(db: Session, user_id: UUID, level: str, lesson_id: str, word_id: str, correct: bool, force_known: bool = False) -> UserVocabProgress:
    progress = db.query(UserVocabProgress).filter_by(user_id=user_id, word_id=word_id).first()
    if progress is None:
        progress = UserVocabProgress(user_id=user_id, word_id=word_id, level=level, lesson_id=lesson_id)
        db.add(progress)
        db.flush()
    review = leitner_review(progress.leitner_box, correct, _now())
    progress.level, progress.lesson_id = level, lesson_id
    progress.correct_count += int(correct); progress.wrong_count += int(not correct)
    progress.leitner_box = 3 if force_known else int(review["leitner_box"])
    progress.last_reviewed_at, progress.next_review_at = review["last_reviewed_at"], review["next_review_at"]
    if force_known: progress.state = "known"
    elif correct: progress.state = "known" if progress.leitner_box >= 2 else "learning"
    else: progress.state = "learning"
    return progress


def _answer_is_correct(stage: LearningStage, answer: str, row: dict) -> bool:
    if stage == LearningStage.mcq: return normalize_text(answer) == normalize_text(str(row["meaning_vi"]))
    if stage in {LearningStage.rmcq, LearningStage.listen}: return normalize_text(answer) == normalize_text(str(row["word"]))
    return type_answer_matches(answer, row.get("furigana"), row.get("romaji"), str(row["word"]))


def _get_session(db: Session, user_id: UUID, session_id: UUID) -> LearningSession:
    session = db.query(LearningSession).filter_by(id=session_id, user_id=user_id).with_for_update().first()
    if session is None: raise HTTPException(status_code=404, detail="Không tìm thấy phiên học.")
    return session


def _streak(db: Session, user_id: UUID) -> int:
    values = db.query(LearningSession.completed_at).filter(LearningSession.user_id == user_id, LearningSession.status == "completed", LearningSession.completed_at.isnot(None)).all()
    days = sorted({(v[0].replace(tzinfo=timezone.utc) + timedelta(hours=7)).date() for v in values}, reverse=True)
    if not days: return 0
    today = (_now().replace(tzinfo=timezone.utc) + timedelta(hours=7)).date()
    if days[0] not in {today, today - timedelta(days=1)}: return 0
    count = 1
    for current, previous in zip(days, days[1:]):
        if current - previous != timedelta(days=1): break
        count += 1
    return count


@router.get("/progress/{level}", response_model=list[LearningLessonProgressOut])
def get_learning_progress(level: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    level = level.upper()
    if level not in {f"N{i}" for i in range(1, 6)}: raise HTTPException(status_code=404, detail="Cấp độ không hợp lệ.")
    catalog, rows = _lesson_catalog(level), curriculum.items(level, "vocab")
    progress_rows = db.query(UserVocabProgress).filter(UserVocabProgress.user_id == current_user.id, UserVocabProgress.level == level).all()
    by_word, result, previous_unlocked, current_assigned, streak = {p.word_id: p for p in progress_rows}, [], True, False, _streak(db, current_user.id)
    for group in catalog:
        group_rows = [r for r in rows if r.get("group_id") == group["id"] and r.get("word") and r.get("meaning_vi")]
        ids = {str(r["id"]) for r in group_rows}
        known = sorted(i for i in ids if by_word.get(i) and by_word[i].state == "known")
        learning = sorted(i for i in ids if by_word.get(i) and by_word[i].state == "learning")
        lp = db.query(UserLessonProgress).filter_by(user_id=current_user.id, level=level, lesson_id=group["id"]).first()
        sessions = lp.sessions_completed if lp else 0
        unlocked = previous_unlocked
        completed = len(known) >= len(group_rows) if group_rows else False
        lesson_status = "completed" if completed else ("current" if unlocked and not current_assigned else "locked")
        if lesson_status == "current": current_assigned = True
        result.append(LearningLessonProgressOut(lesson_id=group["id"], total_items=len(group_rows), known_items=len(known), known_word_ids=known,
            status=lesson_status, learning_word_ids=learning, is_unlocked=unlocked, is_completed=completed,
            sessions_completed=sessions, sessions_per_chunk=SESSIONS_PER_CHUNK, current_chunk=min(sessions // SESSIONS_PER_CHUNK, max(chunk_count(len(group_rows)) - 1, 0)),
            chunk_count=chunk_count(len(group_rows)), chunk_session_index=sessions % SESSIONS_PER_CHUNK, streak=streak))
        previous_unlocked = unlocked and lesson_is_unlocked(len(known), len(group_rows))
    return result


@router.post("/mnemonics", response_model=LearningItemOut)
def save_mnemonic(request: LearningMnemonicIn, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    _rate_limit(current_user.id); level = request.level.upper(); rows = _vocab_rows(level, request.lesson_id)
    row = next((r for r in rows if str(r["id"]) == request.word_id), None)
    if row is None: raise HTTPException(status_code=404, detail="Từ không thuộc bài học này.")
    progress = db.query(UserVocabProgress).filter_by(user_id=current_user.id, word_id=request.word_id).first()
    if progress is None:
        progress = UserVocabProgress(user_id=current_user.id, word_id=request.word_id, level=level, lesson_id=request.lesson_id); db.add(progress)
    progress.mnemonic, progress.level, progress.lesson_id = request.mnemonic.strip() or None, level, request.lesson_id
    db.commit(); return _item_out(row, progress.mnemonic)


@router.post("/sessions", response_model=LearningSessionOut, status_code=status.HTTP_201_CREATED)
def start_session(request: LearningSessionStartIn, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    _rate_limit(current_user.id); level = request.level.upper(); rows = _vocab_rows(level, request.lesson_id); _ensure_unlocked(db, current_user.id, level, request.lesson_id)
    if request.client_key:
        existing = db.query(LearningSession).filter_by(user_id=current_user.id, client_key=request.client_key).first()
        if existing is not None: return _session_out(existing, rows, db)
    lp = db.query(UserLessonProgress).filter_by(user_id=current_user.id, level=level, lesson_id=request.lesson_id).first()
    sessions_done, now = lp.sessions_completed if lp else 0, _now(); ids = [str(r["id"]) for r in rows]
    progress = _progress_map(db, current_user.id, level, request.lesson_id, ids)
    due = [r for r in rows if r["id"] not in progress or progress[r["id"]].state != "known" or not progress[r["id"]].next_review_at or progress[r["id"]].next_review_at <= now]
    offset, rotated = (sessions_done * SESSION_WORDS) % len(rows), rows[(sessions_done * SESSION_WORDS) % len(rows):] + rows[:(sessions_done * SESSION_WORDS) % len(rows)]
    # A Memrise session is always eight words (two batches of four). Keep the
    # request field for compatibility, but do not let the client change the plan shape.
    selected = (due + [r for r in rotated if r not in due])[:SESSION_WORDS]
    if not selected: raise HTTPException(status_code=409, detail="Bài này chưa có từ phù hợp để học.")
    plan = build_session_plan([{"word_id": str(r["id"])} for r in selected], seed=random.randint(0, 2**31 - 1))
    chunk_index, chunk_session_index = divmod(sessions_done, SESSIONS_PER_CHUNK)
    session = LearningSession(user_id=current_user.id, level=level, lesson_id=request.lesson_id, batch_size=len(selected), client_key=request.client_key,
        started_at=now, total_steps=len(plan), steps=plan, chunk_index=chunk_index, chunk_session_index=chunk_session_index)
    db.add(session); db.flush()
    for index, row in enumerate(selected):
        p = progress.get(str(row["id"])); session.items.append(LearningSessionItem(word_id=str(row["id"]), item_order=index, queue_position=index,
            known_before=bool(p and p.state == "known" and p.next_review_at and p.next_review_at > now)))
    _sync_lesson_progress(db, current_user.id, level, request.lesson_id, rows, sessions_done); db.commit(); db.refresh(session)
    return _session_out(session, rows, db)


def _answer_impl(session_id: UUID, request: LearningAnswerIn, db: Session, current_user: User) -> LearningAnswerOut:
    _rate_limit(current_user.id); session = _get_session(db, current_user.id, session_id)
    duplicate = db.query(LearningAttempt).filter_by(session_id=session.id, client_event_id=request.client_event_id).first()
    rows = _vocab_rows(session.level, session.lesson_id); rows_by_id = {str(r["id"]): r for r in rows}; progress = _progress_map(db, current_user.id, session.level, session.lesson_id, list(rows_by_id))
    if duplicate is not None:
        return LearningAnswerOut(correct=duplicate.is_correct, xp_awarded=duplicate.xp_awarded, combo=duplicate.combo_after, session_status=session.status,
            completed_items=session.completed_steps, total_items=session.total_steps, next_question=_question_from_step(session, rows_by_id, progress),
            next_step=_step_out(session, session.steps[0], rows_by_id, progress, session.completed_steps + 1, session.total_steps) if session.steps else None,
            summary=_summary(session) if session.status == "completed" else None, session_progress=session.completed_steps / max(session.total_steps, 1), chunk_progress=session.chunk_index / max(chunk_count(len(rows)), 1))
    if session.status != "active": raise HTTPException(status_code=409, detail="Phiên học đã kết thúc.")
    if len(session.attempts) >= _MAX_ANSWER_EVENTS: raise HTTPException(status_code=413, detail="Phiên có quá nhiều lần trả lời.")
    current = _current_step(session); item = next((i for i in session.items if current and i.word_id == current["word_id"]), None)
    if not current or item is None or request.session_item_id != item.id or request.stage.value != current["kind"]: raise HTTPException(status_code=409, detail="Bước học hiện tại không khớp.")
    now, correct, xp = _now(), None, 0
    if request.action == "continue":
        if request.stage != LearningStage.intro: raise HTTPException(status_code=422, detail="Chỉ được tiếp tục từ bước giới thiệu.")
        session.steps, session.completed_steps = list(session.steps[1:]), session.completed_steps + 1
    elif request.action == "known":
        if request.stage != LearningStage.intro: raise HTTPException(status_code=422, detail="Chỉ được đánh dấu biết từ ở bước giới thiệu.")
        remaining_for_word = sum(s["word_id"] == current["word_id"] for s in session.steps[1:])
        session.steps, session.completed_steps = [s for s in session.steps[1:] if s["word_id"] != current["word_id"]], session.completed_steps + 1
        session.total_steps = max(session.completed_steps, session.total_steps - remaining_for_word)
        item.status, item.completed_at = "known", now; _update_word_progress(db, current_user.id, session.level, session.lesson_id, current["word_id"], True, True)
    else:
        if request.stage == LearningStage.intro: raise HTTPException(status_code=422, detail="Bước giới thiệu không nhận đáp án.")
        correct, first_try = _answer_is_correct(request.stage, request.answer, rows_by_id[current["word_id"]]), int(current.get("attempts", 0)) == 0
        session.steps = list(session.steps[1:])
        if correct:
            session.current_combo = update_combo(session.current_combo, True); session.max_combo = max(session.max_combo, session.current_combo); xp = calculate_answer_xp(True, first_try); session.completed_steps += int(first_try)
            wrong = current.get("wrong") or current["word_id"] in set(session.wrong_word_ids or [])
            updated = _update_word_progress(db, current_user.id, session.level, session.lesson_id, current["word_id"], True, False)
            if wrong:
                updated.state = "learning"
            if not any(s["word_id"] == current["word_id"] for s in session.steps): item.status, item.completed_at = ("learning" if wrong or updated.leitner_box < 2 else "known"), now
        else:
            session.current_combo = update_combo(session.current_combo, False); wrong_ids = set(session.wrong_word_ids or []); wrong_ids.add(current["word_id"]); session.wrong_word_ids = sorted(wrong_ids)
            session.steps = retry_after_four(session.steps, current); item.wrong_count += 1; _update_word_progress(db, current_user.id, session.level, session.lesson_id, current["word_id"], False)
    attempt = LearningAttempt(session_id=session.id, session_item_id=item.id, word_id=current["word_id"], stage=request.stage.value,
        answer=request.answer[:500] if request.action == "answer" else request.action, is_correct=correct, xp_awarded=xp, combo_after=session.current_combo,
        client_event_id=request.client_event_id, created_at=now); db.add(attempt); db.flush()
    if xp: session.xp_earned += xp; db.add(UserXpEvent(user_id=current_user.id, session_id=session.id, attempt_id=attempt.id, amount=xp, created_at=now))
    if not session.steps:
        session.status, session.completed_at = "completed", now; wrong_ids = set(session.wrong_word_ids or [])
        for candidate in session.items:
            if candidate.status == "pending": candidate.status = "learning" if candidate.word_id in wrong_ids else "known"
        lp = db.query(UserLessonProgress).filter_by(user_id=current_user.id, level=session.level, lesson_id=session.lesson_id).first(); done = (lp.sessions_completed if lp else 0) + 1
        _sync_lesson_progress(db, current_user.id, session.level, session.lesson_id, rows, done)
    db.commit(); db.refresh(session); progress = _progress_map(db, current_user.id, session.level, session.lesson_id, list(rows_by_id))
    next_step = _step_out(session, session.steps[0], rows_by_id, progress, session.completed_steps + 1, session.total_steps) if session.steps else None
    return LearningAnswerOut(correct=correct, xp_awarded=xp, combo=session.current_combo, session_status=session.status, completed_items=session.completed_steps,
        total_items=session.total_steps, next_question=_question_from_step(session, rows_by_id, progress) if session.status == "active" else None, next_step=next_step,
        summary=_summary(session) if session.status == "completed" else None, session_progress=session.completed_steps / max(session.total_steps, 1),
        chunk_progress=(session.chunk_index + (1 if session.status == "completed" else 0)) / max(chunk_count(len(rows)), 1))


@router.post("/sessions/{session_id}/answer", response_model=LearningAnswerOut)
def answer_session(session_id: UUID, request: LearningAnswerIn, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return _answer_impl(session_id, request, db, current_user)


@router.post("/sessions/{session_id}/submit", response_model=LearningAnswerOut)
def submit_session(session_id: UUID, request: LearningAnswerIn, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return _answer_impl(session_id, request, db, current_user)
