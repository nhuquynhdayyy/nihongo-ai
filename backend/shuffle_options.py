"""Xáo trộn vị trí đáp án A/B/C/D trong database.

Đặt trong thư mục backend/.
    python shuffle_options.py           # xem trước
    python shuffle_options.py --apply   # ghi vào database
"""
import random
import re
import sys
from collections import Counter

from sqlalchemy import text
from sqlalchemy.orm import selectinload

from app.core.database import SessionLocal
from app.models.database import Question

APPLY = "--apply" in sys.argv
# Lời giải có nhắc chữ cái đáp án thì giữ nguyên để không bị sai nghĩa
MENTIONS_LETTER = re.compile(
    r"\b[ABCD]\s*[/,]\s*[ABCD]\b|(?i:đáp án|phương án|lựa chọn|chọn|câu)\s*[\"'「(]?[ABCD]\b|\([ABCD]\)"
)

db = SessionLocal()
try:
    before, after, skipped, backup = Counter(), Counter(), 0, []
    for q in db.query(Question).options(selectinload(Question.options)).all():
        options = list(q.options)
        keys = sorted(o.option_key for o in options)
        if len(options) < 2 or len(set(keys)) != len(keys) or not set(keys) <= set("ABCD"):
            continue
        old = next((o.option_key for o in options if o.is_correct), None)
        if old is None:
            continue
        before[old] += 1
        if MENTIONS_LETTER.search(q.explanation or ""):
            skipped += 1
            after[old] += 1
            continue
        mapping = dict(zip(keys, random.sample(keys, len(keys))))
        for o in options:
            backup.append({"id": str(o.id), "key": o.option_key})
            o.option_key = mapping[o.option_key]
        if q.correct_answer in mapping:
            q.correct_answer = mapping[q.correct_answer]
        after[mapping[old]] += 1

    print("Đáp án đúng trước:", dict(sorted(before.items())))
    print("Đáp án đúng sau:  ", dict(sorted(after.items())))
    print(f"Giữ nguyên {skipped} câu vì lời giải có nhắc chữ cái.")

    if APPLY and backup:
        db.execute(text(
            "CREATE TABLE IF NOT EXISTS option_key_backup "
            "(option_id varchar(36), old_key varchar(5), saved_at timestamp DEFAULT CURRENT_TIMESTAMP)"
        ))
        db.execute(text("INSERT INTO option_key_backup (option_id, old_key) VALUES (:id, :key)"), backup)
        db.commit()
        print("Đã ghi vào database.")
    else:
        db.rollback()
        print("Chế độ xem trước, chưa sửa gì. Chạy lại với --apply để ghi.")
finally:
    db.close()
