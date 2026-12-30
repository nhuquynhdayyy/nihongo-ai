import uuid
from datetime import date, datetime
from sqlalchemy import (
    CheckConstraint, Column, String, Text, Boolean, Integer, Numeric, Date,
    ForeignKey, DateTime, UniqueConstraint, Index
)
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import declarative_base, relationship

Base = declarative_base()

class User(Base):
    __tablename__ = "users"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String(255), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=False)
    target_level = Column(String(10), default="N3")
    created_at = Column(DateTime, default=datetime.utcnow)
    study_plan_started_at = Column(Date, nullable=True)
    target_exam_date = Column(Date, nullable=True)

    full_name = Column(String(255), nullable=True)
    role = Column(String(50), default="user", nullable=False)  # "user" hoặc "admin"
    is_verified = Column(Boolean, default=False)
    verification_token = Column(String, nullable=True)
    token_expires_at = Column(DateTime, nullable=True)
    reset_password_token = Column(String(255), nullable=True)
    reset_token_expires_at = Column(DateTime, nullable=True)
    
    attempts = relationship("UserAttempt", back_populates="user", cascade="all, delete-orphan")
    submissions = relationship("ExamSubmission", back_populates="user", cascade="all, delete-orphan")
    weaknesses = relationship("UserWeaknessTracking", back_populates="user", cascade="all, delete-orphan")
    vocab_progress = relationship("UserVocabProgress", back_populates="user", cascade="all, delete-orphan")
    lesson_progress = relationship("UserLessonProgress", back_populates="user", cascade="all, delete-orphan")
    learning_sessions = relationship("LearningSession", back_populates="user", cascade="all, delete-orphan")
    xp_events = relationship("UserXpEvent", back_populates="user", cascade="all, delete-orphan")


class ReadingPassage(Base):
    __tablename__ = "reading_passages"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title = Column(String(500), nullable=False)
    clean_content = Column(Text, nullable=False)
    raw_html = Column(Text, nullable=True)
    source_url = Column(String(500), unique=True, nullable=True)
    jlpt_level = Column(String(10), nullable=False, index=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    exams = relationship("Exam", back_populates="passage")


class Vocabulary(Base):
    __tablename__ = "vocabularies"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    word = Column(String(100), nullable=False, index=True)
    furigana = Column(String(100), nullable=False)
    meaning_vi = Column(Text, nullable=False)
    jlpt_level = Column(String(10), nullable=False, index=True)
    kanji_list = Column(String(50), nullable=True)
    lesson_id = Column(String(100), nullable=True, index=True)
    romaji = Column(String(100), nullable=True)
    part_of_speech = Column(String(100), nullable=True)
    tips = Column(Text, nullable=True)
    examples = Column(JSONB, nullable=True)


class Grammar(Base):
    __tablename__ = "grammars"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    pattern = Column(String(100), nullable=False, index=True)
    meaning_vi = Column(Text, nullable=False)
    jlpt_level = Column(String(10), nullable=False, index=True)
    usage_notes = Column(Text, nullable=True)


class Exam(Base):
    __tablename__ = "exams"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title = Column(String(255), nullable=False)
    skill_type = Column(String(50), nullable=False, index=True)
    jlpt_level = Column(String(10), nullable=False, index=True)
    passage_id = Column(UUID(as_uuid=True), ForeignKey("reading_passages.id"), nullable=True)
    is_generated_by_ai = Column(Boolean, default=True)
    is_composite = Column(Boolean, nullable=False, default=False, server_default="false")
    created_at = Column(DateTime, default=datetime.utcnow)

    passage = relationship("ReadingPassage", back_populates="exams")
    questions = relationship("Question", back_populates="exam", cascade="all, delete-orphan")
    attempts = relationship("UserAttempt", back_populates="exam")
    submissions = relationship("ExamSubmission", back_populates="exam")


class ExamSubmission(Base):
    """Immutable result of one user submission for an exam."""

    __tablename__ = "exam_submissions"
    __table_args__ = (
        CheckConstraint(
            "exam_type IN ('vocab', 'grammar', 'reading', 'mixed')",
            name="ck_exam_submissions_exam_type",
        ),
        CheckConstraint("total_questions >= 0", name="ck_exam_submissions_total_questions_non_negative"),
        CheckConstraint("correct_count >= 0 AND correct_count <= total_questions", name="ck_exam_submissions_correct_count_valid"),
        CheckConstraint("score >= 0 AND score <= 100", name="ck_exam_submissions_score_range"),
        CheckConstraint("duration_seconds >= 0", name="ck_exam_submissions_duration_non_negative"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    exam_id = Column(UUID(as_uuid=True), ForeignKey("exams.id", ondelete="RESTRICT"), nullable=False, index=True)
    exam_type = Column(String(20), nullable=False, index=True)
    total_questions = Column(Integer, nullable=False)
    correct_count = Column(Integer, nullable=False)
    score = Column(Numeric(5, 2), nullable=False)
    duration_seconds = Column(Integer, nullable=False, default=0)
    submitted_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    user = relationship("User", back_populates="submissions")
    exam = relationship("Exam", back_populates="submissions")


class Question(Base):
    __tablename__ = "questions"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    exam_id = Column(UUID(as_uuid=True), ForeignKey("exams.id", ondelete="CASCADE"), nullable=False)
    question_text = Column(Text, nullable=False)
    question_type = Column(String(50), nullable=False)
    # correct_answer: CHỈ dùng khi question_type == "TRANSLATION" (câu tự luận, không có options).
    # Với câu trắc nghiệm (VOCAB_READING, GRAMMAR_CHOICE, READING_COMP), để NULL —
    # nguồn sự thật duy nhất cho đáp án đúng là QuestionOption.is_correct.
    correct_answer = Column(Text, nullable=True)
    explanation = Column(Text, nullable=True)
    evidence = Column(Text, nullable=True)

    exam = relationship("Exam", back_populates="questions")
    options = relationship("QuestionOption", back_populates="question", cascade="all, delete-orphan")
    attempt_details = relationship("AttemptDetail", back_populates="question")
    options = relationship("QuestionOption", back_populates="question", cascade="all, delete-orphan", order_by="QuestionOption.option_key")

class QuestionOption(Base):
    __tablename__ = "question_options"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    question_id = Column(UUID(as_uuid=True), ForeignKey("questions.id", ondelete="CASCADE"), nullable=False)
    option_key = Column(String(5), nullable=False)
    option_text = Column(Text, nullable=False)
    is_correct = Column(Boolean, default=False)

    question = relationship("Question", back_populates="options")


class UserAttempt(Base):
    __tablename__ = "user_attempts"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    exam_id = Column(UUID(as_uuid=True), ForeignKey("exams.id"), nullable=False)
    total_score = Column(Numeric(5, 2), nullable=True)
    submitted_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="attempts")
    exam = relationship("Exam", back_populates="attempts")
    details = relationship("AttemptDetail", back_populates="attempt", cascade="all, delete-orphan")


class AttemptDetail(Base):
    __tablename__ = "attempt_details"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    attempt_id = Column(UUID(as_uuid=True), ForeignKey("user_attempts.id", ondelete="CASCADE"), nullable=False)
    question_id = Column(UUID(as_uuid=True), ForeignKey("questions.id"), nullable=False)
    user_answer = Column(Text, nullable=False)
    is_correct = Column(Boolean, nullable=True)
    ai_evaluation = Column(JSONB, nullable=True)
    # Format: {"grammar_score": 4, "vocab_score": 5, "meaning_score": 5,
    #          "naturalness_score": 4, "feedback": "...", "suggested_sentence": "..."}

    attempt = relationship("UserAttempt", back_populates="details")
    question = relationship("Question", back_populates="attempt_details")


class UserWeaknessTracking(Base):
    __tablename__ = "user_weakness_tracking"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    item_type = Column(String(20), nullable=False)  # 'VOCAB', 'KANJI', 'GRAMMAR'
    item_id = Column(UUID(as_uuid=True), nullable=False)
    item_label = Column(Text, nullable=True)
    attempt_count = Column(Integer, default=0, nullable=False)
    correct_count = Column(Integer, default=0, nullable=False)
    incorrect_count = Column(Integer, default=1)
    last_reviewed_at = Column(DateTime, default=datetime.utcnow)
    next_review_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="weaknesses")


class DailyTaskProgress(Base):
    __tablename__ = "daily_task_progress"
    __table_args__ = (
        UniqueConstraint("user_id", "task_date", "task_id", name="uq_daily_task_progress"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    task_date = Column(Date, nullable=False, index=True)
    task_id = Column(String(30), nullable=False)
    current = Column(Integer, default=0, nullable=False)
    target = Column(Integer, default=1, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    user = relationship("User")


class UserNotebook(Base):
    __tablename__ = "user_notebooks"
    __table_args__ = (
        UniqueConstraint("user_id", "vocabulary_id", name="uq_user_vocabulary"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    vocabulary_id = Column(UUID(as_uuid=True), ForeignKey("vocabularies.id", ondelete="SET NULL"), nullable=True, index=True)
    vocab_word = Column(String(255), nullable=False)
    vocab_reading = Column(String(255), nullable=False)
    vocab_meaning = Column(Text, nullable=False)
    jlpt_level = Column(String(10), nullable=True)
    is_memorized = Column(Boolean, default=False, nullable=False)
    is_hard = Column(Boolean, default=False, nullable=False, index=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User")
    vocabulary = relationship("Vocabulary")


class UserGameScore(Base):
    __tablename__ = "user_game_scores"
    __table_args__ = (
        UniqueConstraint("user_id", "game_id", name="uq_user_game_score"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    game_id = Column(String(50), nullable=False)
    best_score = Column(Integer, default=0, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    user = relationship("User")


class UserBadge(Base):
    """Huy hiệu đã mở khóa: giữ vĩnh viễn."""

    __tablename__ = "user_badges"

    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    badge_id = Column(String(50), primary_key=True)
    unlocked_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class UserVocabProgress(Base):
    """Durable spaced-repetition state for one curriculum item and one user."""

    __tablename__ = "user_vocab_progress"
    __table_args__ = (
        UniqueConstraint("user_id", "word_id", name="uq_user_vocab_progress_word"),
        Index("ix_user_vocab_progress_due", "user_id", "next_review_at"),
        Index("ix_user_vocab_progress_lesson", "user_id", "level", "lesson_id"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    word_id = Column(String(255), nullable=False)
    level = Column(String(2), nullable=False, index=True)
    lesson_id = Column(String(100), nullable=False, index=True)
    state = Column(String(20), nullable=False, default="new")
    leitner_box = Column(Integer, nullable=False, default=0)
    correct_count = Column(Integer, nullable=False, default=0)
    wrong_count = Column(Integer, nullable=False, default=0)
    last_reviewed_at = Column(DateTime, nullable=True)
    next_review_at = Column(DateTime, nullable=True, index=True)
    mnemonic = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="vocab_progress")


class UserLessonProgress(Base):
    """Cached lesson aggregate used to enforce sequential unlocking."""

    __tablename__ = "user_lesson_progress"
    __table_args__ = (
        UniqueConstraint("user_id", "level", "lesson_id", name="uq_user_lesson_progress"),
        Index("ix_user_lesson_progress_lookup", "user_id", "level", "lesson_id"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    level = Column(String(2), nullable=False)
    lesson_id = Column(String(100), nullable=False)
    total_items = Column(Integer, nullable=False, default=0)
    known_items = Column(Integer, nullable=False, default=0)
    is_unlocked = Column(Boolean, nullable=False, default=False)
    is_completed = Column(Boolean, nullable=False, default=False)
    sessions_completed = Column(Integer, nullable=False, default=0)
    sessions_per_chunk = Column(Integer, nullable=False, default=1)
    current_chunk = Column(Integer, nullable=False, default=0)
    chunk_count = Column(Integer, nullable=False, default=1)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="lesson_progress")


class LearningSession(Base):
    """One server-owned Memrise-style session, normally eight words."""

    __tablename__ = "learning_sessions"
    __table_args__ = (
        UniqueConstraint("user_id", "client_key", name="uq_learning_session_client_key"),
        Index("ix_learning_sessions_user_status", "user_id", "status"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    level = Column(String(2), nullable=False)
    lesson_id = Column(String(100), nullable=False)
    batch_size = Column(Integer, nullable=False, default=8)
    status = Column(String(20), nullable=False, default="active")
    xp_earned = Column(Integer, nullable=False, default=0)
    current_combo = Column(Integer, nullable=False, default=0)
    max_combo = Column(Integer, nullable=False, default=0)
    total_steps = Column(Integer, nullable=False, default=0)
    completed_steps = Column(Integer, nullable=False, default=0)
    chunk_index = Column(Integer, nullable=False, default=0)
    chunk_session_index = Column(Integer, nullable=False, default=0)
    steps = Column(JSONB, nullable=False, default=list)
    wrong_word_ids = Column(JSONB, nullable=False, default=list)
    client_key = Column(String(100), nullable=True)
    started_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)

    user = relationship("User", back_populates="learning_sessions")
    items = relationship("LearningSessionItem", back_populates="session", cascade="all, delete-orphan")
    attempts = relationship("LearningAttempt", back_populates="session", cascade="all, delete-orphan")


class LearningSessionItem(Base):
    __tablename__ = "learning_session_items"
    __table_args__ = (
        UniqueConstraint("session_id", "word_id", name="uq_learning_session_word"),
        Index("ix_learning_session_items_queue", "session_id", "status", "queue_position"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    session_id = Column(UUID(as_uuid=True), ForeignKey("learning_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    word_id = Column(String(255), nullable=False)
    item_order = Column(Integer, nullable=False)
    queue_position = Column(Integer, nullable=False)
    stage = Column(String(20), nullable=False, default="intro")
    status = Column(String(20), nullable=False, default="pending")
    known_before = Column(Boolean, nullable=False, default=False)
    wrong_count = Column(Integer, nullable=False, default=0)
    completed_at = Column(DateTime, nullable=True)

    session = relationship("LearningSession", back_populates="items")
    attempts = relationship("LearningAttempt", back_populates="session_item", cascade="all, delete-orphan")


class LearningAttempt(Base):
    __tablename__ = "learning_attempts"
    __table_args__ = (
        UniqueConstraint("session_id", "client_event_id", name="uq_learning_attempt_event"),
        Index("ix_learning_attempts_session_created", "session_id", "created_at"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    session_id = Column(UUID(as_uuid=True), ForeignKey("learning_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    session_item_id = Column(UUID(as_uuid=True), ForeignKey("learning_session_items.id", ondelete="CASCADE"), nullable=False, index=True)
    word_id = Column(String(255), nullable=False)
    stage = Column(String(20), nullable=False)
    answer = Column(Text, nullable=False, default="")
    is_correct = Column(Boolean, nullable=True)
    xp_awarded = Column(Integer, nullable=False, default=0)
    combo_after = Column(Integer, nullable=False, default=0)
    client_event_id = Column(String(100), nullable=False)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    session = relationship("LearningSession", back_populates="attempts")
    session_item = relationship("LearningSessionItem", back_populates="attempts")
    xp_event = relationship("UserXpEvent", back_populates="attempt", uselist=False, cascade="all, delete-orphan")


class UserXpEvent(Base):
    __tablename__ = "user_xp_events"
    __table_args__ = (
        UniqueConstraint("attempt_id", name="uq_user_xp_event_attempt"),
        Index("ix_user_xp_events_user_created", "user_id", "created_at"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    session_id = Column(UUID(as_uuid=True), ForeignKey("learning_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    attempt_id = Column(UUID(as_uuid=True), ForeignKey("learning_attempts.id", ondelete="CASCADE"), nullable=False)
    amount = Column(Integer, nullable=False)
    reason = Column(String(50), nullable=False, default="learning_answer")
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    user = relationship("User", back_populates="xp_events")
    attempt = relationship("LearningAttempt", back_populates="xp_event")
