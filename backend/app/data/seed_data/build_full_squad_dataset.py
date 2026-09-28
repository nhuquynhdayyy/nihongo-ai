import json
import os
import re
from difflib import SequenceMatcher


def split_sentences(text: str):
    """Tách đoạn văn tiếng Nhật thành các câu hoàn chỉnh dựa trên dấu chấm câu và ngắt dòng."""
    raw_sentences = re.split(r'(?<=[。\n！？])', text)
    sentences = [s.strip() for s in raw_sentences if s.strip()]
    return sentences


def similarity(a: str, b: str) -> float:
    """Tính độ tương đồng chuỗi giữa câu bài đọc và (câu hỏi + đáp án đúng)."""
    return SequenceMatcher(None, a, b).ratio()


def find_evidence_span(passage: str, question: str, correct_opt: str):
    """Tìm câu dẫn chứng tốt nhất và trả về: text, start_char, end_char."""
    sentences = split_sentences(passage)
    if not sentences:
        return passage, 0, len(passage)

    # 1. Bắt các dạng điền từ / gạch chân quy chiếu:
    # Hỗ trợ: [1], [ 2 ], (ア), （１）, ___１___, 「このように」, v.v.
    patterns = [
        r'(\[\s*\d+\s*\])',                                   # [1], [ 2 ]
        r'([（\(]\s*[0-9ァ-ン一-龥a-zA-Z\.]+\s*[）\)])',        # (ア), （１）, (1)
        r'(_+[\dァ-ン一-龥a-zA-Z]*_+)',                         # ___１___, [_______]
        r'(「[^」]{2,15}」\s*(?:とあるが|について|とは))'        # 「このように」とあるが
    ]

    target_keyword = None
    for p in patterns:
        m = re.search(p, question)
        if m:
            target_keyword = m.group(1).strip()
            # Nếu là dạng trích dẫn trong ngoặc 「...」, lấy từ khóa bên trong
            if target_keyword.startswith("「"):
                inner = re.findall(r'「([^」]+)」', target_keyword)
                if inner:
                    target_keyword = inner[0]
            break

    if target_keyword:
        # Làm sạch chuỗi tìm kiếm (xóa khoảng trắng thừa)
        clean_kw = re.sub(r'\s+', r'\\s*', re.escape(target_keyword))
        for sent in sentences:
            if re.search(clean_kw, sent):
                start_idx = passage.find(sent)
                if start_idx != -1:
                    return sent, start_idx, start_idx + len(sent)

    # 2. Xử lý câu hỏi nội dung: So khớp độ tương đồng ngữ nghĩa
    # Lược bỏ các từ ngữ dẫn dắt thông dụng trong câu hỏi tiếng Nhật để tăng độ khớp
    cleaned_q = re.sub(
        r'(筆者が最も言いたいことは何か|正しいものはどれか|どうしてか|なぜか|次のうち|文の内容と合っているもの|合わないもの)',
        '',
        question
    )
    query_text = f"{cleaned_q} {correct_opt}".strip()

    best_sent = ""
    best_score = -1.0

    for sent in sentences:
        if len(sent) < 6:
            continue
        score = similarity(sent, query_text)
        if score > best_score:
            best_score = score
            best_sent = sent

    if best_sent and best_score > 0.15:
        start_idx = passage.find(best_sent)
        if start_idx != -1:
            return best_sent, start_idx, start_idx + len(best_sent)

    # Fallback mặc định
    first_sent = sentences[0]
    start_idx = max(0, passage.find(first_sent))
    return first_sent, start_idx, start_idx + len(first_sent)


def build_unified_dataset():
    input_files = [
        "reading_n5.json",
        "reading_n4.json",
        "reading_n3.json",
        "reading_n2.json",
        "reading_n1.json"
    ]
    output_file = "squad_reading_all_levels.json"
    unified_squad_data = []

    print("🚀 Bắt đầu quá trình chuẩn hóa bộ dữ liệu JLPT N5 -> N1...")

    for file_name in input_files:
        if not os.path.exists(file_name):
            print(f"⚠️ Bỏ qua '{file_name}' (Không tìm thấy file trong thư mục)")
            continue

        with open(file_name, 'r', encoding='utf-8') as f:
            data = json.load(f)

        count = 0
        for idx, item in enumerate(data):
            level = item.get("jlpt_level", "UNKNOWN")
            p_id = item.get("passage_id", f"{level}_{idx}")
            passage = item.get("passage_text", "").strip()
            question = item.get("question_text", "").strip()

            # Lấy đáp án đúng
            correct_opt = ""
            for opt in item.get("options", []):
                if opt.get("is_correct", False):
                    correct_opt = opt.get("option_text", "").strip()
                    break

            evidence_text, start_char, end_char = find_evidence_span(passage, question, correct_opt)

            squad_item = {
                "id": f"{p_id}_q{idx + 1}",
                "level": level,
                "context": passage,
                "question": f"{question} 正解: {correct_opt}",
                "answers": {
                    "text": [evidence_text],
                    "answer_start": [start_char],
                    "answer_end": [end_char]
                }
            }
            unified_squad_data.append(squad_item)
            count += 1

        print(f"✔ Đã xử lý xong cấp độ {file_name}: {count} câu hỏi.")

    # Lưu thành 1 file JSON duy nhất
    with open(output_file, 'w', encoding='utf-8') as f_out:
        json.dump(unified_squad_data, f_out, ensure_ascii=False, indent=2)

    print("--------------------------------------------------")
    print(f"🎉 HOÀN THÀNH: Đã xuất toàn bộ {len(unified_squad_data)} mẫu vào file '{output_file}'!")


if __name__ == "__main__":
    build_unified_dataset()
