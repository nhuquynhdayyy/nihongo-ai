"""Gán nhãn câu dẫn chứng bằng Qwen (Ollama) - LLM-assisted annotation.

Quy trình:
  1. Đọc reading_n*.json, tách bài đọc thành các câu đánh số [0, 1, 2, ...]
  2. Gửi (bài đọc đã đánh số + câu hỏi + đáp án đúng) cho Qwen
  3. Qwen chỉ trả về JSON: {"evidence_sentence_indices": [2, 3]}
  4. Đổi số câu thành vị trí ký tự thật (không thể bịa span) và lưu file

Chạy thử:
    python label_with_ollama.py --limit 5
Chạy đầy đủ (có thể ngắt Ctrl+C rồi chạy lại, script tự tiếp tục):
    python label_with_ollama.py
Chỉ vài cấp độ:
    python label_with_ollama.py --levels n5,n4
Chạy lại các mẫu đã lỗi:
    python label_with_ollama.py --retry-failed

Kết quả:
    llm_labels_raw.jsonl     (log từng mẫu, dùng để tiếp tục khi bị ngắt)
    squad_llm_labeled.json   (dùng với review_samples.py)
"""
import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request

from build_full_squad_dataset import split_sentences, SPLITTER_VERSION  # bộ tách câu có offset

RAW_FILES = {
    "n5": "reading_n5.json",
    "n4": "reading_n4.json",
    "n3": "reading_n3.json",
    "n2": "reading_n2.json",
    "n1": "reading_n1.json",
}
OUT_RAW = "llm_labels_raw.jsonl"
OUT_FINAL = "squad_llm_labeled.json"
MAX_EVIDENCE = 4        # tối đa số câu dẫn chứng chấp nhận
NUM_CTX = 4096          # đủ cho bài N1 dài; tăng nếu RAM cho phép
MAX_ATTEMPTS = 2

SYSTEM_PROMPT = """You are an expert annotator for Japanese reading-comprehension exams (JLPT).
You are given a passage whose sentences are numbered like [0], [1], [2], ..., a question, and the correct answer.
Your job: find the passage sentence(s) that provide the evidence for the correct answer.

Rules:
- Choose the MINIMAL set of sentences needed to justify the correct answer. Usually 1 to 3 sentences, never more than 4.
- The correct answer is often a PARAPHRASE of the passage, so match by meaning, not by identical words.
- If the question quotes a sentence from the passage (e.g. "...とあるが、なぜか"), the evidence is usually the sentence that explains the reason, which may come just before or after the quoted sentence. Include the quoted sentence only if it is needed.
- For fill-in-the-blank questions (marked like [1], (ア), (イ), _____), choose the sentence(s) with the blank AND the neighbouring sentence(s) that determine the answer.
- If the blank is a conjunction or connective (だから, それで, しかし, でも, そして, つまり, ところが, ...), you MUST include the sentence immediately BEFORE the blank's sentence, because the connective expresses its relation to the previous sentence.
- In dialogues, for a blank in one speaker's line, include the neighbouring line(s) of the other speaker that the line answers or reacts to.
- For "which statement matches / does not match the passage" questions, choose the sentence(s) that support (or contradict) the correct option.
- If the passage has parts A and B, you may choose sentences from both parts.
- Never invent numbers. Use only the sentence numbers that exist in the passage.
- Output ONLY a JSON object, with no explanation: {"evidence_sentence_indices": [<int>, ...]}"""


def build_user_prompt(sentences, question, correct_opt):
    numbered = "\n".join(f"[{i}] {t}" for i, t in enumerate(sentences))
    return (
        f"# Passage (numbered sentences)\n{numbered}\n\n"
        f"# Question\n{question}\n\n"
        f"# Correct answer\n{correct_opt}\n\n"
        f"# Task\nReturn the numbers of the evidence sentences as JSON only: "
        f'{{"evidence_sentence_indices": [..]}}'
    )


def call_ollama(host, model, user_prompt, timeout, temperature):
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ],
        "stream": False,
        "format": "json",
        "keep_alive": "60m",
        "options": {"temperature": temperature, "num_ctx": NUM_CTX, "num_predict": 80},
    }
    req = urllib.request.Request(
        host.rstrip("/") + "/api/chat",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))["message"]["content"]


def parse_indices(raw, n_sent):
    """Trả về danh sách chỉ số hợp lệ (đã sắp xếp) hoặc None nếu không dùng được."""
    obj = None
    try:
        obj = json.loads(raw)
    except Exception:
        m = re.search(r"\{.*\}", raw, re.S)
        if m:
            try:
                obj = json.loads(m.group(0))
            except Exception:
                obj = None
    if not isinstance(obj, dict):
        return None
    idx = obj.get("evidence_sentence_indices")
    if not isinstance(idx, list):
        return None
    out = []
    for v in idx:
        if isinstance(v, str) and v.strip().isdigit():
            v = int(v.strip())
        if isinstance(v, bool) or not isinstance(v, int):
            continue
        if 0 <= v < n_sent and v not in out:
            out.append(v)
    out.sort()
    if not out or len(out) > MAX_EVIDENCE:
        return None
    return out


def load_tasks(levels):
    tasks = []
    for lv in levels:
        fn = RAW_FILES[lv]
        if not os.path.exists(fn):
            print(f"⚠️ Bỏ qua '{fn}' (không tìm thấy)")
            continue
        with open(fn, "r", encoding="utf-8") as f:
            data = json.load(f)
        for idx, item in enumerate(data):
            level = item.get("jlpt_level", "UNKNOWN")
            p_id = item.get("passage_id", f"{level}_{idx}")
            passage = item.get("passage_text", "").strip()
            question = item.get("question_text", "").strip()
            correct = ""
            for opt in item.get("options", []):
                if opt.get("is_correct", False):
                    correct = opt.get("option_text", "").strip()
                    break
            if not passage or not question or not correct:
                continue
            tasks.append({
                "id": f"{p_id}_q{idx + 1}",   # cùng quy tắc đặt id với build_full_squad_dataset.py
                "level": level,
                "passage": passage,
                "question": question,
                "correct": correct,
            })
    return tasks


def load_records():
    recs = {}
    if os.path.exists(OUT_RAW):
        with open(OUT_RAW, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line:
                    r = json.loads(line)
                    recs[r["id"]] = r  # bản ghi sau cùng thắng
    return recs


def record_is_current(t, r):
    """Bản ghi chỉ dùng được nếu tạo bằng đúng phiên bản bộ tách câu hiện tại."""
    return (r is not None
            and r.get("splitter_version") == SPLITTER_VERSION
            and r.get("n_sentences") == len(split_sentences(t["passage"])))


def export_final(tasks, recs):
    out = []
    for t in tasks:
        r = recs.get(t["id"])
        if not record_is_current(t, r) or not r.get("ok"):
            continue
        sents = split_sentences(t["passage"])
        spans = [list(sents[i]) for i in r["indices"]]
        s, e = min(a for a, _ in spans), max(b for _, b in spans)
        out.append({
            "id": t["id"],
            "level": t["level"],
            "context": t["passage"],
            "question": t["question"],
            "correct_option": t["correct"],
            "answers": {"text": [t["passage"][s:e]], "answer_start": [s]},
            "evidence_indices": r["indices"],
            "evidence_spans": spans,
            "evidence_type": "llm",
            "score": 1.0,
        })
    with open(OUT_FINAL, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
    return len(out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default="qwen2.5:7b",
                    help="Tên model Ollama. Nếu dùng alias 'nihongo-qwen' mà có system prompt riêng "
                         "thì nên dùng 'qwen2.5:7b' gốc để tránh xung đột.")
    ap.add_argument("--host", default="http://localhost:11434")
    ap.add_argument("--levels", default="n5,n4,n3,n2,n1")
    ap.add_argument("--limit", type=int, default=0, help="Chỉ xử lý N mẫu chưa làm (0 = tất cả)")
    ap.add_argument("--timeout", type=int, default=900, help="Timeout mỗi lượt gọi (giây)")
    ap.add_argument("--retry-failed", action="store_true", help="Chạy lại các mẫu đã thất bại")
    args = ap.parse_args()

    levels = [x.strip().lower() for x in args.levels.split(",") if x.strip() in RAW_FILES]
    tasks = load_tasks(levels)
    recs = load_records()

    # Kiểm tra Ollama + model
    try:
        with urllib.request.urlopen(args.host.rstrip("/") + "/api/tags", timeout=10) as r:
            names = [m["name"] for m in json.loads(r.read().decode("utf-8")).get("models", [])]
        if not any(n == args.model or n.split(":")[0] == args.model for n in names):
            print(f"⚠️ Không thấy model '{args.model}' trong Ollama. Model hiện có: {names}")
            sys.exit(1)
    except Exception as e:
        print(f"❌ Không kết nối được Ollama tại {args.host}: {e}")
        sys.exit(1)

    def is_done(t):
        r = recs.get(t["id"])
        if not record_is_current(t, r):   # chưa có hoặc nhãn cũ (bộ tách câu khác) -> làm lại
            return False
        return r.get("ok") or not args.retry_failed

    todo = [t for t in tasks if not is_done(t)]
    if args.limit:
        todo = todo[:args.limit]
    print(f"📋 Tổng {len(tasks)} mẫu | đã xong {len(tasks) - len([t for t in tasks if not is_done(t)])} "
          f"| sẽ xử lý {len(todo)} mẫu | model: {args.model}")

    times = []
    ok_count = fail_count = 0
    try:
        with open(OUT_RAW, "a", encoding="utf-8") as fout:
            for k, t in enumerate(todo, 1):
                sents = split_sentences(t["passage"])
                if not sents:
                    continue
                texts = [t["passage"][s:e] for s, e in sents]
                prompt = build_user_prompt(texts, t["question"], t["correct"])

                start = time.time()
                indices, raw = None, ""
                for attempt in range(MAX_ATTEMPTS):
                    try:
                        raw = call_ollama(args.host, args.model, prompt, args.timeout,
                                          temperature=0.0 if attempt == 0 else 0.3)
                    except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
                        print(f"❌ Lỗi gọi Ollama: {e}")
                        raise
                    indices = parse_indices(raw, len(sents))
                    if indices is not None:
                        break
                elapsed = round(time.time() - start, 1)

                rec = {"id": t["id"], "level": t["level"], "ok": indices is not None,
                       "indices": indices, "n_sentences": len(sents),
                       "splitter_version": SPLITTER_VERSION,
                       "elapsed": elapsed, "raw": raw}
                fout.write(json.dumps(rec, ensure_ascii=False) + "\n")
                fout.flush()
                recs[t["id"]] = rec

                times.append(elapsed)
                if rec["ok"]:
                    ok_count += 1
                else:
                    fail_count += 1
                avg = sum(times) / len(times)
                eta_min = avg * (len(todo) - k) / 60
                status = f"câu {indices}" if rec["ok"] else "THẤT BẠI"
                print(f"[{k}/{len(todo)}] {t['id']} -> {status} "
                      f"({elapsed}s, còn ~{eta_min:.0f} phút)")
    except KeyboardInterrupt:
        print("\n⏸ Đã ngắt. Chạy lại cùng lệnh để tiếp tục.")
    except (urllib.error.URLError, TimeoutError, ConnectionError):
        print("⏸ Dừng do lỗi kết nối. Chạy lại cùng lệnh để tiếp tục.")
    finally:
        n = export_final(tasks, recs)
        print("--------------------------------------------------")
        print(f"Lượt này: thành công {ok_count}, thất bại {fail_count}.")
        print(f"Đã xuất {n} mẫu có nhãn LLM vào '{OUT_FINAL}'.")
        print("Kiểm tra: python review_samples.py squad_llm_labeled.json")


if __name__ == "__main__":
    main()
