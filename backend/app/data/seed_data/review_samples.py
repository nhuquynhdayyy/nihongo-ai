"""Tạo review_samples.html để kiểm tra thủ công nhãn dẫn chứng.

Chạy cùng thư mục với squad_reading_all_levels.json và các file reading_n*.json:
    python review_samples.py
"""
import html
import json
import os
import random

SQUAD_FILE = "squad_reading_all_levels.json"
RAW_FILES = ["reading_n5.json", "reading_n4.json", "reading_n3.json",
             "reading_n2.json", "reading_n1.json"]
OUT_FILE = "review_samples.html"
LOW_PER_LEVEL = 5      # số mẫu điểm thấp nhất mỗi cấp (nhóm content)
RANDOM_PER_LEVEL = 3   # số mẫu ngẫu nhiên nhóm content mỗi cấp
MARKER_PER_LEVEL = 2   # số mẫu nhóm marker mỗi cấp

random.seed(42)


def load_correct_answers():
    """Dựng lại id -> đáp án đúng, giống cách build_full_squad_dataset.py đặt id."""
    answers = {}
    for fn in RAW_FILES:
        if not os.path.exists(fn):
            continue
        with open(fn, "r", encoding="utf-8") as f:
            data = json.load(f)
        for idx, item in enumerate(data):
            level = item.get("jlpt_level", "UNKNOWN")
            p_id = item.get("passage_id", f"{level}_{idx}")
            correct = ""
            for opt in item.get("options", []):
                if opt.get("is_correct", False):
                    correct = opt.get("option_text", "").strip()
                    break
            answers[f"{p_id}_q{idx + 1}"] = correct
    return answers


def pick_samples(items):
    chosen = []
    levels = sorted({it["level"] for it in items})
    for lv in levels:
        content = sorted([i for i in items if i["level"] == lv and i["evidence_type"] == "content"],
                         key=lambda x: x["score"])
        marker = [i for i in items if i["level"] == lv and i["evidence_type"] == "marker"]
        low = content[:LOW_PER_LEVEL]
        rest = content[LOW_PER_LEVEL:]
        rnd = random.sample(rest, min(RANDOM_PER_LEVEL, len(rest)))
        mk = random.sample(marker, min(MARKER_PER_LEVEL, len(marker)))
        chosen.extend(low + rnd + mk)
    return chosen


def render(item, correct):
    ctx = item["context"]
    s = item["answers"]["answer_start"][0]
    e = s + len(item["answers"]["text"][0])
    evidence = ctx[s:e]
    body = (html.escape(ctx[:s]) + "<mark>【" + html.escape(evidence) + "】</mark>"
            + html.escape(ctx[e:]))
    return f"""
<div class="card">
  <div class="meta"><b>{html.escape(item['id'])}</b> | {html.escape(item['level'])} |
    loại: <b>{item['evidence_type']}</b> | score: <b>{item['score']}</b></div>
  <div class="q"><b>Câu hỏi:</b> {html.escape(item['question'])}</div>
  <div class="a"><b>Đáp án đúng:</b> {html.escape(correct)}</div>
  <div class="ev"><b>Dẫn chứng được chọn:</b> 【{html.escape(evidence)}】</div>
  <div class="ctx">{body}</div>
  <div class="verdict">Đoạn tô vàng có suy ra được đáp án? &#9744; Đúng &nbsp; &#9744; Một phần &nbsp; &#9744; Sai</div>
</div>"""


def main():
    with open(SQUAD_FILE, "r", encoding="utf-8") as f:
        items = json.load(f)
    answers = load_correct_answers()
    samples = pick_samples(items)

    cards = "\n".join(render(it, answers.get(it["id"], "(không tìm thấy)")) for it in samples)
    page = f"""<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><title>Review evidence</title>
<style>
body {{ font-family: 'Yu Gothic','Meiryo',sans-serif; max-width: 900px; margin: 20px auto; padding: 0 12px; }}
.card {{ border: 1px solid #ccc; border-radius: 8px; padding: 12px; margin-bottom: 18px; }}
.meta {{ color: #555; font-size: 13px; margin-bottom: 6px; }}
.q, .a {{ margin: 4px 0; }}
.a {{ color: #0a6; }}
.ctx {{ white-space: pre-wrap; background: #fafafa; padding: 10px; margin-top: 8px; line-height: 1.8; }}
mark {{ background: #ffe066; }}
.ev {{ background: #fff8d6; padding: 8px; margin-top: 6px; }}
.verdict {{ margin-top: 8px; color: #333; }}
</style></head><body>
<h2>Kiểm tra nhãn dẫn chứng ({len(samples)} mẫu)</h2>
{cards}
</body></html>"""
    with open(OUT_FILE, "w", encoding="utf-8") as f:
        f.write(page)
    print(f"Đã tạo {OUT_FILE} với {len(samples)} mẫu. Mở bằng trình duyệt để kiểm tra.")


if __name__ == "__main__":
    main()