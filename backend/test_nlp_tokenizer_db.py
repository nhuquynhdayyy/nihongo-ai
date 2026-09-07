"""
Script test thủ công Task 1.2 - NLP Tokenizer với dữ liệu THẬT trong DB.
Chạy: python test_tokenizer_real_data.py
"""
from app.core.database import SessionLocal
from app.services.nlp_tokenizer import process_passage
from app.models.database import ReadingPassage

db = SessionLocal()

# Lấy 3 bài đầu tiên trong DB để test (thay vì chỉ 1 bài)
passages = db.query(ReadingPassage).filter(ReadingPassage.clean_content != "dummy").limit(3).all()

if not passages:
    print("❌ Không tìm thấy bài viết nào trong DB. Chạy crawler trước.")
else:
    for p in passages:
        print("=" * 60)
        print(f"📰 Bài: {p.title}")
        try:
            result = process_passage(p.id, db)
            print(f"✅ Tách được {len(result)} từ vựng N5-N1:")
            for word in result[:10]:
                print("   ", word)
        except Exception as e:
            print(f"❌ LỖI khi xử lý bài này: {e}")

db.close()