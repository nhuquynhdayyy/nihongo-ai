import sys
import os

# Thêm đường dẫn thư mục gốc backend vào sys.path để import được app
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.core.database import SessionLocal
from app.models.database import ReadingPassage

SAMPLE_PASSAGES = [
    {
        "title": "台風が近づいています",
        "clean_content": "今週末、大きな台風が日本に近づいています。気象庁は、強い風と大雨に注意するよう呼びかけています。学校や会社は、台風の影響で休みになるところもあります。外出するときは、傘やレインコートを準備してください。",
        "raw_html": "<p>今週末、大きな<ruby>台風<rt>たいふう</rt></ruby>が日本に近づいています。...</p>",
        "jlpt_level": "N4",
        "source_url": None,
    },
    {
        "title": "新しいコンビニがオープン",
        "clean_content": "先週、駅前に新しいコンビニがオープンしました。24時間営業で、パンやおにぎり、飲み物などが買えます。店員さんはとても親切で、外国人のお客さんにも英語で説明しています。近くに住んでいる人たちはとても便利になったと言っています。",
        "raw_html": "<p>先週、駅前に新しい<ruby>店<rt>みせ</rt></ruby>がオープンしました。...</p>",
        "jlpt_level": "N5",
        "source_url": None,
    },
    {
        "title": "働き方改革について",
        "clean_content": "近年、日本では働き方改革が進められている。長時間労働を減らし、有給休暇の取得を促進する企業が増えている。また、在宅勤務を導入する会社も多くなり、通勤時間を減らすことで社員の生活の質を向上させようとしている。しかし、業種によっては改革がまだ十分に進んでいないという指摘もある。",
        "raw_html": "<p>近年、日本では働き方改革が進められている。...</p>",
        "jlpt_level": "N3",
        "source_url": None,
    },
]

def seed():
    db = SessionLocal()
    try:
        for p in SAMPLE_PASSAGES:
            existing = db.query(ReadingPassage).filter_by(title=p["title"]).first()
            if not existing:
                db.add(ReadingPassage(**p))
        db.commit()
        print(f"Seeded {len(SAMPLE_PASSAGES)} passages thành công (bỏ qua nếu đã tồn tại).")
    finally:
        db.close()

if __name__ == "__main__":
    seed()