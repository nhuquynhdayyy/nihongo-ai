"""Đo độ trễ suy luận của BERT Ranker trên CPU.
Cách chạy: python do_do_tre.py <thư mục ranker_model> <đường dẫn pairs_test.jsonl>
"""
import collections, json, platform, sys, time

import numpy as np
import torch
from transformers import AutoModelForSequenceClassification, AutoTokenizer

model_dir, data_path = sys.argv[1], sys.argv[2]

t0 = time.perf_counter()
tok = AutoTokenizer.from_pretrained(model_dir)
model = AutoModelForSequenceClassification.from_pretrained(model_dir).eval()
load_time = time.perf_counter() - t0

# Gom các câu ứng viên theo từng câu hỏi
groups = collections.OrderedDict()
with open(data_path, encoding="utf-8") as f:
    for line in f:
        if line.strip():
            r = json.loads(line)
            groups.setdefault(r["sample_id"], []).append(r)


def run(rows):
    queries = [f"{r['question']} 正解: {r['answer']}" for r in rows]
    enc = tok(queries, [r["sentence"] for r in rows], truncation=True,
              max_length=256, padding=True, return_tensors="pt")
    with torch.no_grad():
        return torch.softmax(model(**enc).logits, dim=-1)[:, 1]


run(next(iter(groups.values())))  # chạy nháp, không tính giờ

times = []
for _ in range(3):  # lặp 3 lượt cho ổn định
    for rows in groups.values():
        t = time.perf_counter()
        run(rows)
        times.append(time.perf_counter() - t)

n_sent = [len(v) for v in groups.values()]
print("CPU:", platform.processor())
print("Số luồng:", torch.get_num_threads())
print(f"Nạp mô hình: {load_time:.2f} s")
print(f"Số câu hỏi: {len(groups)}, số lần đo: {len(times)}")
print(f"Số câu mỗi bài: trung bình {np.mean(n_sent):.1f}, lớn nhất {max(n_sent)}")
print(f"Độ trễ (s): trung bình {np.mean(times):.3f} | trung vị {np.median(times):.3f} "
      f"| P95 {np.percentile(times, 95):.3f} | lớn nhất {max(times):.3f}")
