import json
import os
import re
import unicodedata
from typing import Dict, List, Optional, Tuple
import torch
from transformers import AutoModelForSequenceClassification, AutoTokenizer

MODEL_DIR = os.path.join(os.path.dirname(__file__), "ranker_model")

_OPEN = "「『｢"
_CLOSE = "」』｣"
_END = "。！？!?"
_TRAIL = "」』｣）)"
_CONT = ("と", "って", "など", "も", "を", "は", "が", "の", "か", "、")
TERMINAL = tuple("。！？!?」』）)…")
INTRO_RE = re.compile(
    r"^(以下は|次の(文章|文|会話)|つぎの(文章|ぶん|かいわ)|これは.{0,40}(記事|文章|メール|手紙|コラム|会話))"
)
SPEAKER_RE = re.compile(r"^[^\s「」『』。、]{1,8}\s*[「『：:]")
LIST_RE = re.compile(r"^((\d+|[①-⑩])\s*[.．、)）:：]|[・※●○■□◆◇▶▷\-－])")
LABEL_START_RE = re.compile(r"^[（(\[［]\s*([ア-オ]|[0-9０-９]+)\s*[）)\]］]")


def norm(s: str) -> str:
    return re.sub(r"\s+", "", unicodedata.normalize("NFKC", s))


def split_raw_sentences(text: str) -> List[Tuple[int, int]]:
    """Tách câu giữ nguyên offset theo quy chuẩn của bộ sinh dữ liệu."""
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
        if ch in _END and depth == 0:
            j = i + 1
            while j < n and (text[j] in _END or text[j] in _TRAIL):
                j += 1
            flush(start, j)
            start, i = j, j
            continue
        if ch in _CLOSE and depth == 0 and before > 0 and i > 0 and text[i - 1] in _END:
            j = i + 1
            while j < n and text[j] in _TRAIL:
                j += 1
            if not text[j : j + 2].startswith(_CONT):
                flush(start, j)
                start, i = j, j
                continue
        i += 1
    flush(start, n)
    return spans


def should_merge(ctx: str, prev: Dict, cur: Tuple[int, int]) -> bool:
    gap = ctx[prev["end"] : cur[0]]
    if gap.count("\n") >= 2:
        return False
    prev_t = ctx[prev["start"] : prev["end"]].strip()
    cur_t = ctx[cur[0] : cur[1]].strip()
    if len(norm(cur_t)) <= 1 or re.fullmatch(r"[。、．.！？」』）)\s]*", cur_t):
        return True
    if prev_t.endswith(TERMINAL):
        return False
    if SPEAKER_RE.match(cur_t) or LIST_RE.match(cur_t):
        return False
    if len(norm(prev_t)) <= 12 and cur_t[:1] not in "「『":
        return False
    return True


def extract_clean_units(context: str) -> List[Dict]:
    """Tách câu, gộp câu ngắt dòng lỗi và loại bỏ câu dẫn nhập."""
    sents = split_raw_sentences(context)
    units = []
    for s, e in sents:
        if units and should_merge(context, units[-1], (s, e)):
            units[-1]["end"] = e
        else:
            units.append({"start": s, "end": e})

    for u in units:
        u["text"] = re.sub(r"\s*\n\s*", "", context[u["start"] : u["end"]].strip())
        u["intro"] = False

    i = 0
    while i < min(3, len(units)):
        t = units[i]["text"]
        if LABEL_START_RE.match(t):
            break
        if INTRO_RE.match(t) and len(t) < 60:
            units[i]["intro"] = True
        elif t[:1] in "（(":
            units[i]["intro"] = True
            if not any(c in t for c in "）)"):
                j = i + 1
                while j < min(len(units), i + 3):
                    units[j]["intro"] = True
                    if any(c in units[j]["text"] for c in "）)"):
                        break
                    j += 1
                i = j
        else:
            break
        i += 1

    return [u for u in units if not u["intro"]]


class BertEvidenceRanker:
    def __init__(self, model_dir: str = MODEL_DIR):
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        self.tokenizer = None
        self.model = None
        self.threshold = 0.5
        self.max_len = 256
        self.input_mode = "question_answer"

        if os.path.exists(model_dir):
            cfg_path = os.path.join(model_dir, "ranker_config.json")
            if os.path.exists(cfg_path):
                with open(cfg_path, "r", encoding="utf-8") as f:
                    cfg = json.load(f)
                    self.threshold = cfg.get("threshold", 0.5)
                    self.max_len = cfg.get("max_len", 256)
                    self.input_mode = cfg.get("input_mode", "question_answer")

            self.tokenizer = AutoTokenizer.from_pretrained(model_dir)
            self.model = AutoModelForSequenceClassification.from_pretrained(
                model_dir
            ).to(self.device)
            self.model.eval()

    def rank_evidence(
        self, context: str, question: str, correct_answer: str, top_k: int = 3
    ) -> Dict:
        units = extract_clean_units(context)
        if not units or self.model is None:
            return {"evidence_spans": [], "ranked_sentences": []}

        query_text = (
            f"{question} 正解: {correct_answer}"
            if self.input_mode == "question_answer"
            else question
        )
        sentences = [u["text"] for u in units]

        inputs = self.tokenizer(
            [query_text] * len(sentences),
            sentences,
            truncation=True,
            max_length=self.max_len,
            padding=True,
            return_tensors="pt",
        ).to(self.device)

        with torch.no_grad():
            logits = self.model(**inputs).logits
            scores = torch.softmax(logits.float(), dim=-1)[:, 1].cpu().tolist()

        ranked = []
        for idx, (unit, score) in enumerate(zip(units, scores)):
            ranked.append(
                {
                    "sentence_idx": idx,
                    "score": round(score, 3),
                    "text": unit["text"],
                    "start": unit["start"],
                    "end": unit["end"],
                    "is_evidence": score >= self.threshold,
                }
            )

        ranked.sort(key=lambda x: -x["score"])
        top_candidates = ranked[:top_k]

        # Lấy các span đạt ngưỡng hoặc ít nhất top 1 nếu điểm thấp
        evidence_spans = [
            {
                "start": c["start"],
                "end": c["end"],
                "text": c["text"],
                "score": c["score"],
            }
            for c in top_candidates
            if c["is_evidence"]
        ]
        if not evidence_spans and top_candidates:
            evidence_spans = [
                {
                    "start": top_candidates[0]["start"],
                    "end": top_candidates[0]["end"],
                    "text": top_candidates[0]["text"],
                    "score": top_candidates[0]["score"],
                }
            ]

        evidence_spans.sort(key=lambda x: x["start"])
        return {"evidence_spans": evidence_spans, "ranked_sentences": top_candidates}


ranker_instance = BertEvidenceRanker()
