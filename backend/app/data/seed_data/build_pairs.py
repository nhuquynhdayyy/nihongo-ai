"""Hậu xử lý nhãn Qwen và dựng bộ cặp (câu hỏi, câu) -> 0/1 để train mô hình xếp hạng câu.

Đặt file này cùng thư mục với build_full_squad_dataset.py (cần split_sentences và
SPLITTER_VERSION, giống label_with_ollama.py) rồi chạy:

    python build_pairs.py --input squad_llm_labeled.json --outdir pairs_out

Các bước:
  1. Dựng lại danh sách câu bằng đúng bộ tách câu đã dùng khi gán nhãn, kiểm tra
     evidence_spans khớp (không khớp -> bỏ mẫu và báo).
  2. Gộp mảnh câu bị ngắt sai (câu chỉ có "。", dòng bị xuống hàng giữa lời thoại...).
  3. Loại lời dẫn nhập ("以下は...", "これは...記事である", "（...のメールです）") khỏi ứng viên.
  4. Luật cố định thay nhãn Qwen:
       - điền khuyết ([ 1 ], （ア）, 「３」, _____, （ ）): câu chứa chỗ trống + câu trước + câu sau
         (đáp án là từ nối như だから, しかし: chỉ lấy câu chứa chỗ trống + câu trước)
       - "XXXとあるが": bắt buộc có câu chứa XXX, giữ thêm các câu Qwen chọn, tối đa 4 câu
       - còn lại: giữ nhãn Qwen
  5. Dựng cặp, chia train/val/test THEO BÀI ĐỌC (không theo câu hỏi).

Kết quả trong --outdir:
    pairs_train.jsonl, pairs_val.jsonl, pairs_test.jsonl   (mỗi dòng một cặp)
    samples_clean.json     (nhãn sau xử lý, kèm qtype và nhãn Qwen gốc)
    changes_review.txt     (các mẫu mà nhãn đã đổi, để soi tay)
"""
import argparse
import collections
import hashlib
import json
import os
import random
import re
import sys
import unicodedata

from build_full_squad_dataset import split_sentences, SPLITTER_VERSION  # noqa: F401

TERMINAL = tuple("。！？!?」』）)…")
INTRO_RE = re.compile(r"^(以下は|次の(文章|文|会話)|つぎの(文章|ぶん|かいわ)|これは.{0,40}(記事|文章|メール|手紙|コラム|会話))")
SPEAKER_RE = re.compile(r"^[^\s「」『』。、]{1,8}\s*[「『：:]")
LIST_RE = re.compile(r"^((\d+|[①-⑩])\s*[.．、)）:：]|[・※●○■□◆◇▶▷\-－])")
LABEL_START_RE = re.compile(r"^[（(\[［]\s*([ア-オ]|[0-9０-９]+)\s*[）)\]］]")
CLOZE_Q_RE = re.compile(r"(入れ|入る|には何)")
CONNECTIVES = {"だから", "ですから", "それで", "しかし", "でも", "そして", "つまり", "ところが", "そこで",
               "また", "ただし", "けれども", "けど", "すると", "それから", "だが", "しかも", "ところで",
               "たとえば", "例えば", "なお", "ちなみに", "さらに", "しかし", "それでも", "そのため",
               "このように", "つまり", "ですが", "だけど", "それに", "または", "あるいは", "もしくは",
               "一方", "ところで", "なぜなら", "したがって", "すなわち", "ただ", "でも", "では", "じゃあ",
               "つぎに", "次に", "まず", "はじめに", "最初に", "最後に", "さいごに", "じつは", "実は",
               "それでは", "じゃ", "さて", "むろん", "もちろん", "たしかに", "確かに", "もっとも"}


def norm(s):
    """NFKC + bỏ khoảng trắng, để so khớp [ 1 ] / ［１］ / [1]."""
    return re.sub(r"\s+", "", unicodedata.normalize("NFKC", s))


# ---------------------------------------------------------------- đơn vị câu
def should_merge(ctx, prev, cur):
    """Có nên gộp câu cur vào đơn vị prev (prev = dict start/end) hay không."""
    gap = ctx[prev["end"]:cur[0]]
    if gap.count("\n") >= 2:           # sang đoạn mới
        return False
    prev_t = ctx[prev["start"]:prev["end"]].strip()
    cur_t = ctx[cur[0]:cur[1]].strip()
    if len(norm(cur_t)) <= 1 or re.fullmatch(r"[。、．.！？」』）)\s]*", cur_t):
        return True                    # mảnh chỉ có dấu câu
    if prev_t.endswith(TERMINAL):
        return False
    if SPEAKER_RE.match(cur_t) or LIST_RE.match(cur_t):
        return False                   # dòng mới của người nói / mục liệt kê
    if len(norm(prev_t)) <= 12 and cur_t[:1] not in "「『":
        return False                   # dòng ngắn là tiêu đề / lời chào (田中さんへ, じかん：)
    return True                        # câu bị ngắt giữa chừng do xuống dòng


def build_units(ctx):
    sents = split_sentences(ctx)
    units = []
    for i, (s, e) in enumerate(sents):
        if units and should_merge(ctx, units[-1], (s, e)):
            units[-1]["end"] = e
            units[-1]["orig"].append(i)
        else:
            units.append({"start": s, "end": e, "orig": [i]})
    for u in units:
        u["text"] = re.sub(r"\s*\n\s*", "", ctx[u["start"]:u["end"]].strip())  # nối các dòng bị ngắt
        u["intro"] = False
    # lời dẫn nhập ở đầu bài
    i = 0
    while i < min(3, len(units)):
        t = units[i]["text"]
        if LABEL_START_RE.match(t):
            break
        if INTRO_RE.match(t) and len(t) < 60:
            units[i]["intro"] = True
        elif t[:1] in "（(":
            units[i]["intro"] = True
            if not any(c in t for c in "）)"):      # ngoặc chưa đóng -> kéo dài sang câu sau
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
    return sents, units


# ---------------------------------------------------------------- luật nhãn
def blank_forms(question):
    """Trả về (is_cloze, forms) với forms là các chuỗi (đã norm) đánh dấu chỗ trống."""
    if not CLOZE_Q_RE.search(question):
        return False, []
    q = norm(question)
    m = re.search(r"[\[\(「](\d+)[\]\)」]", q)
    if m:
        d = m.group(1)
        return True, [f"[{d}]", f"({d})", f"「{d}」"]
    m = re.search(r"[\[\(「]([ア-オ])[\]\)」]", q)
    if m:
        k = m.group(1)
        return True, [f"({k})", f"[{k}]"]
    m = re.search(r"_+(\d+)_+", q)          # ___１___ , ___２___ : phải phân biệt từng chỗ trống
    if m:
        return True, [f"_{m.group(1)}_"]
    if re.search(r"_{3,}", q):
        return True, ["___"]
    if "()" in q:
        return True, ["()"]
    return False, []


def find_blank_units(cands, forms):
    hits = []
    for pos, u in enumerate(cands):
        t = norm(u["text"])
        if any(f in t for f in forms):
            hits.append(pos)
    return hits


def quote_target(question):
    """Với 'XXXとあるが' trả về XXX (đã norm) hoặc None."""
    m = re.match(r"^(.*?)とあるが", question.strip())
    if not m:
        return None
    x = re.sub(r"^[\[\(（［]\s*[0-9０-９]+\s*[\]\)）］]", "", m.group(1).strip())
    x = norm(x).strip("「」『』")
    return x if len(x) >= 2 else None


def is_connective(answer):
    a = norm(answer).rstrip("、,")
    return a in {norm(c) for c in CONNECTIVES}


def label_sample(s, units, llm_unit_pos, cands):
    """Trả về (qtype, danh sách vị trí trong cands là dương)."""
    q = s["question"]
    is_cloze, forms = blank_forms(q)
    if is_cloze:
        hits = find_blank_units(cands, forms)
        if hits:
            pos = set()
            # từ nối: quan hệ với câu TRƯỚC nên không cần câu sau
            span = (-1, 0) if is_connective(s["correct_option"]) else (-1, 0, 1)
            for h in hits:
                pos.update(h + d for d in span if 0 <= h + d < len(cands))
            if forms == ["()"]:            # chỗ trống không đánh số: giữ thêm câu Qwen chọn
                pos.update(llm_unit_pos)
            return "cloze_rule", sorted(pos)
    target = quote_target(q)
    if target:
        hits = [p for p, u in enumerate(cands) if target in norm(u["text"])]
        if hits:
            h = hits[0]
            others = sorted((p for p in llm_unit_pos if p != h), key=lambda p: abs(p - h))
            return "quote_rule", sorted([h] + others[:3])   # bắt buộc có câu chứa XXX, tối đa 4 câu
    return ("cloze_unmatched" if is_cloze else "llm"), sorted(llm_unit_pos)


# ---------------------------------------------------------------- chính
def group_key(ctx):
    return hashlib.md5(norm(ctx).encode("utf-8")).hexdigest()


def assign_splits(samples, seed, frac_val, frac_test):
    """Chia theo bài đọc, tách riêng từng cấp để cấp nào cũng có mặt ở val/test."""
    by_level = collections.defaultdict(set)
    for s in samples:
        by_level[s["level"]].add(s["gkey"])
    rng = random.Random(seed)
    split_of = {}
    for lv in sorted(by_level):
        keys = sorted(by_level[lv])
        rng.shuffle(keys)
        n = len(keys)
        n_test = max(1, round(n * frac_test))
        n_val = max(1, round(n * frac_val))
        for i, k in enumerate(keys):
            split_of[k] = "test" if i < n_test else "val" if i < n_test + n_val else "train"
    return split_of


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", default="squad_llm_labeled.json")
    ap.add_argument("--outdir", default="pairs_out")
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--val", type=float, default=0.1)
    ap.add_argument("--test", type=float, default=0.1)
    args = ap.parse_args()

    data = json.load(open(args.input, encoding="utf-8"))
    os.makedirs(args.outdir, exist_ok=True)

    stats = collections.Counter()
    clean, changes = [], []
    for s in data:
        ctx = s["context"]
        sents, units = build_units(ctx)
        # 1. kiểm tra bộ tách câu hiện tại khớp với nhãn đã lưu
        if any(i >= len(sents) or list(sents[i]) != sp
               for i, sp in zip(s["evidence_indices"], s["evidence_spans"])):
            stats["drop_splitter_mismatch"] += 1
            continue
        cands = [u for u in units if not u["intro"]]
        orig2cand = {}
        for p, u in enumerate(cands):
            for o in u["orig"]:
                orig2cand[o] = p
        llm_pos = sorted({orig2cand[i] for i in s["evidence_indices"] if i in orig2cand})

        qtype, pos = label_sample(s, units, llm_pos, cands)
        if not pos:
            stats["drop_no_positive"] += 1
            continue
        if len(cands) - len(pos) < 1:
            stats["drop_no_negative"] += 1
            continue
        stats[f"qtype_{qtype}"] += 1
        rec = {
            "id": s["id"], "level": s["level"], "gkey": group_key(ctx),
            "question": s["question"], "answer": s["correct_option"],
            "qtype": qtype,
            "units": [u["text"] for u in cands],
            "positives": pos,
            "llm_positives": llm_pos,
        }
        clean.append(rec)
        if pos != llm_pos:
            stats["label_changed"] += 1
            changes.append(rec)

    split_of = assign_splits(clean, args.seed, args.val, args.test)
    out_files = {k: open(os.path.join(args.outdir, f"pairs_{k}.jsonl"), "w", encoding="utf-8")
                 for k in ("train", "val", "test")}
    pair_stats = collections.defaultdict(lambda: [0, 0])      # split -> [pos, neg]
    sample_stats = collections.Counter()
    for r in clean:
        sp = split_of[r["gkey"]]
        sample_stats[sp] += 1
        n = len(r["units"])
        for i, t in enumerate(r["units"]):
            label = 1 if i in r["positives"] else 0
            pair_stats[sp][0 if label else 1] += 1
            out_files[sp].write(json.dumps({
                "sample_id": r["id"], "passage_key": r["gkey"], "level": r["level"],
                "qtype": r["qtype"], "question": r["question"], "answer": r["answer"],
                "sentence": t, "sentence_idx": i, "n_sentences": n, "label": label,
            }, ensure_ascii=False) + "\n")
    for f in out_files.values():
        f.close()

    json.dump(clean, open(os.path.join(args.outdir, "samples_clean.json"), "w", encoding="utf-8"),
              ensure_ascii=False, indent=1)
    with open(os.path.join(args.outdir, "changes_review.txt"), "w", encoding="utf-8") as f:
        for r in changes:
            f.write(f"=== {r['id']} [{r['qtype']}]  Q: {r['question']}\n    A: {r['answer']}\n")
            f.write(f"    Qwen: {r['llm_positives']}  ->  mới: {r['positives']}\n")
            for i, t in enumerate(r["units"]):
                tag = ("+" if i in r["positives"] else " ") + ("q" if i in r["llm_positives"] else " ")
                f.write(f"    [{i:2d}]{tag} {t[:90]}\n")
            f.write("\n")

    print(f"Đầu vào: {len(data)} mẫu | giữ lại: {len(clean)} mẫu")
    for k, v in sorted(stats.items()):
        print(f"  {k}: {v}")
    print("Chia theo bài đọc:")
    for sp in ("train", "val", "test"):
        p, n = pair_stats[sp]
        n_pass = len({r['gkey'] for r in clean if split_of[r['gkey']] == sp})
        print(f"  {sp:5s}: {n_pass:3d} bài, {sample_stats[sp]:3d} câu hỏi, {p + n:5d} cặp "
              f"(dương {p}, âm {n}, tỷ lệ dương {p / max(1, p + n):.1%})")
    print(f"Xem các mẫu đổi nhãn: {os.path.join(args.outdir, 'changes_review.txt')}")


if __name__ == "__main__":
    main()