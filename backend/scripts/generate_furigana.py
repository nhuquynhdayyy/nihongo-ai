import sys
import html
from pathlib import Path

# Thêm đường dẫn backend vào hệ thống
CURRENT_DIR = Path(__file__).resolve().parent
ROOT_DIR = CURRENT_DIR.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

import pykakasi
from app.core.database import SessionLocal
from app.models.database import ReadingPassage

def convert_to_ruby_html(kks, text: str) -> str:
    """Chuyển văn bản tiếng Nhật thô thành thẻ HTML <ruby>...</ruby>"""
    lines = text.split("\n")
    html_lines = []
    
    for line in lines:
        if not line.strip():
            html_lines.append("<br/>")
            continue
            
        result = kks.convert(line)
        line_html = ""
        for item in result:
            orig = item['orig']
            hira = item['hira']
            # Chỉ bọc thẻ ruby cho từ có chứa Kanji
            if orig != hira:
                line_html += f"<ruby>{html.escape(orig)}<rt>{html.escape(hira)}</rt></ruby>"
            else:
                line_html += html.escape(orig)
        html_lines.append(f"<p>{line_html}</p>")
        
    return "".join(html_lines)

def run():
    db = SessionLocal()
    kks = pykakasi.kakasi()
    
    try:
        passages = db.query(ReadingPassage).all()
        print(f"Bắt đầu chuyển đổi Furigana cho {len(passages)} bài đọc...")
        
        count = 0
        for p in passages:
            if p.clean_content:
                p.raw_html = convert_to_ruby_html(kks, p.clean_content)
                count += 1
                
        db.commit()
        print(f"Thành công! Đã cập nhật xong Furigana cho {count} bài đọc.")
    except Exception as e:
        db.rollback()
        print(f"Lỗi: {e}")
        raise e
    finally:
        db.close()

if __name__ == "__main__":
    run()