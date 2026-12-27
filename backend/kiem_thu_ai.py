"""Kiểm thử phần AI. Chạy tại thư mục backend:  python kiem_thu_ai.py"""
import tempfile
import uuid
from types import SimpleNamespace as NS

from app.ml.rank_evidence import BertEvidenceRanker, norm, ranker_instance as R
from app.api import reading

CASES = [
    ("アパートの皆さんへ\n月曜日と火曜日はエレベーターの工事があります。\n"
     "午前10時から午後5時まではエレベーターを使わないでください。\n階段を使ってください。",
     "月曜日と火曜日、どうやって外に出ますか。", "階段を使う。"),
    ("私は毎朝六時に起きます。それから公園を散歩します。朝の空気はとても気持ちがいいです。",
     "この人は起きてから何をしますか。", "公園を散歩する。"),
    ("田中さんは「明日は雨らしいですよ」と言いました。それで、試合は来週になりました。",
     "試合はどうして来週になりましたか。", "雨が降りそうだから。"),
]
ctx, q, a = CASES[0]


def report(name, ok, detail=""):
    print(f"[{'ĐẠT' if ok else 'KHÔNG ĐẠT'}] {name} {detail}")


def valid(context, out):
    spans = out["evidence_spans"]
    return (1 <= len(spans) <= 3
            and [s["start"] for s in spans] == sorted(s["start"] for s in spans)
            and all(0 <= s["start"] < s["end"] <= len(context)
                    and norm(context[s["start"]:s["end"]]) == norm(s["text"])
                    and 0 <= s["score"] <= 1 for s in spans))


report("1. Nạp mô hình", R.model is not None,
       f"(ngưỡng={R.threshold:.4f}, max_len={R.max_len}, thiết bị={R.device})")

out = BertEvidenceRanker("thu_muc_khong_ton_tai").rank_evidence(ctx, q, a)
report("2. Thiếu thư mục mô hình: trả về rỗng", out == {"evidence_spans": [], "ranked_sentences": []})

with tempfile.TemporaryDirectory() as d:
    try:
        BertEvidenceRanker(d)
        print("[GHI NHẬN] 3. Thư mục mô hình trống: không báo lỗi")
    except Exception as e:
        print(f"[GHI NHẬN] 3. Thư mục mô hình trống: báo lỗi {type(e).__name__}")

for i, (c, qq, aa) in enumerate(CASES, 1):
    out = R.rank_evidence(c, qq, aa)
    report(f"4.{i}. Suy luận và kiểm định đầu ra", valid(c, out),
           str([(s["text"], s["score"]) for s in out["evidence_spans"]]))

report("5. Đoạn văn rỗng", R.rank_evidence("", q, a)["evidence_spans"] == [])

saved = R.threshold
try:
    R.threshold = 1.01  # ép không câu nào đạt ngưỡng
    out = R.rank_evidence(ctx, q, a)
    report("6. Không câu nào đạt ngưỡng: lấy 1 câu cao điểm nhất",
           len(out["evidence_spans"]) == 1
           and out["evidence_spans"][0]["text"] == out["ranked_sentences"][0]["text"])
    R.threshold = 0.0
    report("7. Mọi câu đạt ngưỡng: tối đa 3 câu", len(R.rank_evidence(ctx, q, a)["evidence_spans"]) == 3)
finally:
    R.threshold = saved


# 8. BERT gặp lỗi khi nộp bài: API vẫn phải chấm được
class FakeDB:
    def __init__(self, rows): self.rows = rows
    def query(self, *_): return self
    def options(self, *_): return self
    def filter(self, *_): return self
    def all(self): return self.rows


qid = uuid.uuid4()
question = NS(id=qid, question_text=q, explanation=None, evidence=None,
              options=[NS(option_key="A", option_text=a, is_correct=True)],
              exam=NS(passage=NS(clean_content=ctx)))


def boom(**_):
    raise RuntimeError("lỗi giả lập")


original = R.rank_evidence
try:
    R.rank_evidence = boom
    res = reading.submit(
        reading.ReadingSubmitIn(answers=[{"question_id": qid, "selected_option": "A"}]),
        db=FakeDB([question]))
    report("8. BERT lỗi: vẫn chấm bài, không tô sáng",
           res.correct == 1 and res.results[0].evidence_spans == [])
except Exception as e:
    report("8. BERT lỗi: vẫn chấm bài", False, repr(e))
finally:
    R.rank_evidence = original
