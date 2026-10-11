import json
import os
import re
import zlib
from collections import Counter

# ======================= CẤU HÌNH =======================
INPUT_FILES = [
    "reading_n5.json",
    "reading_n4.json",
    "reading_n3.json",
    "reading_n2.json",
    "reading_n1.json",
]
OUT_ALL = "squad_reading_all_levels.json"
OUT_TRAIN = "squad_train.json"
OUT_VAL = "squad_val.json"

# Đưa "正解: <đáp án>" vào câu hỏi hay không.
# Khi chạy thật, người dùng KHÔNG có đáp án sẵn -> nên để False để BERT học
# tìm dẫn chứng chỉ từ (bài đọc + câu hỏi).
INCLUDE_ANSWER_IN_QUESTION = False

MAX_WINDOW = 3          # cửa sổ tối đa 3 câu liên tiếp
WINDOW_MARGIN = 0.03    # cụm nhiều câu phải hơn cụm ít câu ít nhất mức này mới được chọn
MIN_SCORE = 0.25        # dưới ngưỡng này coi là nhãn không tin cậy
DROP_LOW_CONFIDENCE = True   # True: bỏ mẫu không tin cậy; False: dùng câu đầu làm fallback
MAX_SPAN_CHARS = 400    # span quá dài thì bỏ qua
SHORT_SENT = 35         # câu chứa ký hiệu ngắn hơn mức này -> gộp thêm câu sau
VAL_RATIO_MOD = 10      # 1/10 bài đọc vào tập validation (chia theo bài đọc, tránh rò rỉ)
# ========================================================

STOP_PHRASES = (
    r'(筆者が最も言いたいことは何か|正しいものはどれか|どうしてか|なぜか|'
    r'次のうち|文の内容と合っているもの|合わないもの)'
)

MARKER_PATTERNS = [
    r'(\[\s*[0-9０-９]+\s*\])',                                   # [1], [ 2 ]
    r'([（\(]\s*[0-9０-９ァ-ン一-龥a-zA-Zａ-ｚＡ-Ｚ\.]+\s*[）\)])',  # (ア), （１）, (1)
    r'(_+[0-9０-９ァ-ン一-龥a-zA-Z]*_+)',                          # ___１___
    r'(「[^」]{2,15}」\s*(?:とあるが|について|とは))',              # 「このように」とあるが
]


SPLITTER_VERSION = 2  # tăng số này khi đổi cách tách câu (để nhãn LLM cũ tự bị coi là hết hạn)

_OPEN = "「『｢"
_CLOSE = "」』｣"
_END = "。！？"
_TRAIL = "」』｣）)"
# Sau 。」 nếu tiếp theo là các cụm này thì câu vẫn chưa kết thúc (vd: 「…。」と言いました。)
_CONT = ("と", "って", "など", "も", "を", "は", "が", "の", "か", "、")


def split_sentences(text: str):
    """Tách bài đọc thành các câu, trả về danh sách (start, end) là vị trí ký tự thật
    trong `text`. Không cắt tại 。！？ nằm bên trong 「」『』; luôn cắt tại xuống dòng
    (và reset trạng thái ngoặc để ngoặc thiếu đóng không nuốt cả bài)."""
    spans = []
    n = len(text)

    def flush(a, b):
        raw = text[a:b]
        left = len(raw) - len(raw.lstrip())
        right = len(raw.rstrip())
        if right > left:
            spans.append((a + left, a + right))

    i, start, depth = 0, 0, 0
    while i < n:
        ch = text[i]
        if ch == "\n":
            flush(start, i)
            start, depth = i + 1, 0
            i += 1
            continue

        before = depth
        if ch in _OPEN:
            depth += 1
        elif ch in _CLOSE:
            depth = max(0, depth - 1)

        # Kết thúc câu thông thường (ngoài ngoặc)
        if ch in _END and depth == 0:
            j = i + 1
            while j < n and (text[j] in _END or text[j] in _TRAIL):
                j += 1
            flush(start, j)
            start, i = j, j
            continue

        # Đóng ngoặc ngay sau dấu kết câu: 「…。」
        if ch in _CLOSE and depth == 0 and before > 0 and i > 0 and text[i - 1] in _END:
            j = i + 1
            while j < n and text[j] in _TRAIL:
                j += 1
            if not text[j:j + 2].startswith(_CONT):
                flush(start, j)
                start, i = j, j
                continue

        i += 1

    flush(start, n)
    return spans


def bigrams(text: str):
    t = re.sub(r'\s+', '', text)
    return {t[i:i + 2] for i in range(len(t) - 1)}


def overlap_score(span: str, query: str) -> float:
    """Điểm khớp dựa trên bigram ký tự: ưu tiên span phủ nhiều ý của query
    (coverage) và hơi phạt span dài thừa (precision)."""
    q, s = bigrams(query), bigrams(span)
    if not q or not s:
        return 0.0
    inter = len(q & s)
    coverage = inter / len(q)
    precision = inter / len(s)
    return 0.7 * coverage + 0.3 * precision


def extract_marker(question: str):
    for p in MARKER_PATTERNS:
        m = re.search(p, question)
        if m:
            kw = m.group(1).strip()
            if kw.startswith("「"):
                inner = re.findall(r'「([^」]+)」', kw)
                if inner:
                    kw = inner[0]
            return kw
    return None


def find_evidence_span(passage: str, question: str, correct_opt: str):
    """Trả về (text, start, end, score, kind).
    kind: 'marker' | 'content' | 'fallback' | 'none'."""
    sents = split_sentences(passage)
    if not sents:
        return passage, 0, len(passage), 0.0, "none"

    # 1) Câu hỏi quy chiếu ký hiệu: [1], (ア), 「このように」...
    kw = extract_marker(question)
    if kw:
        compact = re.sub(r'\s+', '', kw)
        pattern = r'\s*'.join(re.escape(c) for c in compact)
        for i, (s, e) in enumerate(sents):
            if re.search(pattern, passage[s:e]):
                if (e - s) < SHORT_SENT and i + 1 < len(sents):
                    e = sents[i + 1][1]  # gộp thêm câu liền sau
                return passage[s:e], s, e, 1.0, "marker"

    # 2) Câu hỏi nội dung: cửa sổ trượt 1-3 câu
    cleaned_q = re.sub(STOP_PHRASES, '', question)
    query = f"{cleaned_q} {correct_opt}".strip()

    best = None  # (adjusted_score, raw_score, start, end)
    for n in range(1, MAX_WINDOW + 1):
        for i in range(len(sents) - n + 1):
            s, e = sents[i][0], sents[i + n - 1][1]
            if n == 1 and (e - s) < 6:
                continue
            if (e - s) > MAX_SPAN_CHARS:
                continue
            raw = overlap_score(passage[s:e], query)
            adjusted = raw - (n - 1) * WINDOW_MARGIN  # ưu tiên cụm ngắn hơn khi điểm gần nhau
            if best is None or adjusted > best[0]:
                best = (adjusted, raw, s, e)

    if best and best[1] >= MIN_SCORE:
        _, raw, s, e = best
        return passage[s:e], s, e, round(raw, 4), "content"

    # 3) Không đủ tin cậy
    s, e = sents[0]
    return passage[s:e], s, e, round(best[1], 4) if best else 0.0, "fallback"


def is_val_passage(key: str) -> bool:
    return zlib.crc32(key.encode("utf-8")) % VAL_RATIO_MOD == 0


def build_unified_dataset():
    all_items, train_items, val_items = [], [], []
    stats = Counter()

    print("🚀 Bắt đầu quá trình chuẩn hóa bộ dữ liệu JLPT N5 -> N1...")

    for file_name in INPUT_FILES:
        if not os.path.exists(file_name):
            print(f"⚠️ Bỏ qua '{file_name}' (Không tìm thấy file trong thư mục)")
            continue

        with open(file_name, "r", encoding="utf-8") as f:
            data = json.load(f)

        kept = dropped = 0
        for idx, item in enumerate(data):
            level = item.get("jlpt_level", "UNKNOWN")
            p_id = item.get("passage_id", f"{level}_{idx}")
            passage = item.get("passage_text", "").strip()
            question = item.get("question_text", "").strip()

            correct_opt = ""
            for opt in item.get("options", []):
                if opt.get("is_correct", False):
                    correct_opt = opt.get("option_text", "").strip()
                    break

            if not passage or not question:
                dropped += 1
                continue

            text, start, end, score, kind = find_evidence_span(passage, question, correct_opt)

            if kind in ("fallback", "none") and DROP_LOW_CONFIDENCE:
                dropped += 1
                stats["dropped_low_conf"] += 1
                continue

            # Kiểm tra offset phải khớp tuyệt đối với context
            assert passage[start:end] == text, f"Offset sai ở {file_name} #{idx}"

            q_text = f"{question} 正解: {correct_opt}" if INCLUDE_ANSWER_IN_QUESTION else question
            squad_item = {
                "id": f"{p_id}_q{idx + 1}",
                "level": level,
                "context": passage,
                "question": q_text,
                "answers": {"text": [text], "answer_start": [start]},
                "evidence_type": kind,
                "score": score,
            }

            all_items.append(squad_item)
            key = f"{level}_{p_id}"
            (val_items if is_val_passage(key) else train_items).append(squad_item)
            stats[kind] += 1
            kept += 1

        print(f"✔ {file_name}: giữ {kept}, bỏ {dropped} câu hỏi.")

    for path, obj in ((OUT_ALL, all_items), (OUT_TRAIN, train_items), (OUT_VAL, val_items)):
        with open(path, "w", encoding="utf-8") as f_out:
            json.dump(obj, f_out, ensure_ascii=False, indent=2)

    print("--------------------------------------------------")
    print(f"🎉 HOÀN THÀNH: {len(all_items)} mẫu "
          f"(train {len(train_items)} / val {len(val_items)}).")
    print(f"   Thống kê loại nhãn: {dict(stats)}")
    print(f"   Đã xuất: {OUT_ALL}, {OUT_TRAIN}, {OUT_VAL}")


if __name__ == "__main__":
    build_unified_dataset()
