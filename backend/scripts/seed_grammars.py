import os
import sys

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.core.database import SessionLocal
from app.models.database import Grammar
from scripts.grammar_seed_additions import NEW_GRAMMAR_ENTRIES


GRAMMAR_SAMPLES = [
    {
        "jlpt_level": "N5",
        "pattern": "です",
        "meaning_vi": "Là, thì, ở dạng lịch sự.",
        "usage_notes": "私は学生です。",
    },
    {
        "jlpt_level": "N5",
        "pattern": "ではありません",
        "meaning_vi": "Không phải là, dạng phủ định lịch sự.",
        "usage_notes": "これは私の本ではありません。",
    },
    {
        "jlpt_level": "N5",
        "pattern": "ます",
        "meaning_vi": "Dạng lịch sự của động từ.",
        "usage_notes": "毎朝七時に起きます。",
    },
    {
        "jlpt_level": "N5",
        "pattern": "ません",
        "meaning_vi": "Dạng phủ định lịch sự của động từ.",
        "usage_notes": "今日は学校へ行きません。",
    },
    {
        "jlpt_level": "N5",
        "pattern": "ました",
        "meaning_vi": "Dạng quá khứ lịch sự của động từ.",
        "usage_notes": "昨日日本語を勉強しました。",
    },
    {
        "jlpt_level": "N5",
        "pattern": "ませんでした",
        "meaning_vi": "Dạng phủ định quá khứ lịch sự.",
        "usage_notes": "昨晩テレビを見ませんでした。",
    },
    {
        "jlpt_level": "N5",
        "pattern": "の",
        "meaning_vi": "Chỉ sở hữu hoặc bổ nghĩa danh từ.",
        "usage_notes": "これは田中さんのかばんです。",
    },
    {
        "jlpt_level": "N5",
        "pattern": "を",
        "meaning_vi": "Trợ từ đánh dấu tân ngữ trực tiếp.",
        "usage_notes": "水を飲みます。",
    },
    {
        "jlpt_level": "N5",
        "pattern": "に",
        "meaning_vi": "Chỉ thời điểm, nơi đến hoặc đối tượng gián tiếp.",
        "usage_notes": "六時に起きます。",
    },
    {
        "jlpt_level": "N5",
        "pattern": "で",
        "meaning_vi": "Chỉ địa điểm xảy ra hành động hoặc phương tiện.",
        "usage_notes": "図書館で勉強します。",
    },
    {
        "jlpt_level": "N5",
        "pattern": "へ",
        "meaning_vi": "Chỉ hướng đi hoặc điểm đến.",
        "usage_notes": "来週京都へ行きます。",
    },
    {
        "jlpt_level": "N5",
        "pattern": "と",
        "meaning_vi": "Và, với.",
        "usage_notes": "友達と映画を見ます。",
    },
    {
        "jlpt_level": "N5",
        "pattern": "から",
        "meaning_vi": "Từ, kể từ.",
        "usage_notes": "授業は九時から始まります。",
    },
    {
        "jlpt_level": "N5",
        "pattern": "まで",
        "meaning_vi": "Đến, cho đến.",
        "usage_notes": "五時まで働きます。",
    },
    {
        "jlpt_level": "N5",
        "pattern": "ましょう",
        "meaning_vi": "Hãy cùng làm gì đó.",
        "usage_notes": "一緒に昼ご飯を食べましょう。",
    },
    {
        "jlpt_level": "N5",
        "pattern": "たいです",
        "meaning_vi": "Muốn làm gì.",
        "usage_notes": "日本へ行きたいです。",
    },
    {
        "jlpt_level": "N5",
        "pattern": "があります",
        "meaning_vi": "Có, tồn tại (đồ vật, sự vật).",
        "usage_notes": "机の上に本があります。",
    },
    {
        "jlpt_level": "N5",
        "pattern": "います",
        "meaning_vi": "Có, tồn tại (người, động vật).",
        "usage_notes": "教室に学生がいます。",
    },
    {
        "jlpt_level": "N5",
        "pattern": "ませんか",
        "meaning_vi": "Đề nghị, rủ ai đó cùng làm gì.",
        "usage_notes": "一緒に映画を見ませんか。",
    },
    {
        "jlpt_level": "N5",
        "pattern": "たり～たりします",
        "meaning_vi": "Làm những việc như..., liệt kê hành động.",
        "usage_notes": "週末は本を読んだり、映画を見たりします。",
    },

    {
        "jlpt_level": "N4",
        "pattern": "てもいいです",
        "meaning_vi": "Được phép làm gì.",
        "usage_notes": "ここで写真を撮ってもいいです。",
    },
    {
        "jlpt_level": "N4",
        "pattern": "てはいけません",
        "meaning_vi": "Không được làm gì.",
        "usage_notes": "ここでたばこを吸ってはいけません。",
    },
    {
        "jlpt_level": "N4",
        "pattern": "なければなりません",
        "meaning_vi": "Phải làm gì.",
        "usage_notes": "明日までに宿題を出さなければなりません。",
    },
    {
        "jlpt_level": "N4",
        "pattern": "なくてもいいです",
        "meaning_vi": "Không cần làm gì cũng được.",
        "usage_notes": "今日は来なくてもいいです。",
    },
    {
        "jlpt_level": "N4",
        "pattern": "ことができます",
        "meaning_vi": "Có thể làm gì.",
        "usage_notes": "私は漢字を読むことができます。",
    },
    {
        "jlpt_level": "N4",
        "pattern": "たことがあります",
        "meaning_vi": "Đã từng làm gì.",
        "usage_notes": "富士山に登ったことがあります。",
    },
    {
        "jlpt_level": "N4",
        "pattern": "ながら",
        "meaning_vi": "Vừa làm việc này vừa làm việc khác.",
        "usage_notes": "音楽を聞きながら勉強します。",
    },
    {
        "jlpt_level": "N4",
        "pattern": "そうです",
        "meaning_vi": "Trông có vẻ, nghe nói.",
        "usage_notes": "このケーキはおいしそうです。",
    },
    {
        "jlpt_level": "N4",
        "pattern": "ようと思います",
        "meaning_vi": "Định làm gì.",
        "usage_notes": "週末に友達に会おうと思います。",
    },
    {
        "jlpt_level": "N4",
        "pattern": "てから",
        "meaning_vi": "Sau khi làm gì.",
        "usage_notes": "宿題をしてから寝ます。",
    },
    {
        "jlpt_level": "N4",
        "pattern": "とき",
        "meaning_vi": "Khi, lúc.",
        "usage_notes": "暇なとき、本を読みます。",
    },
    {
        "jlpt_level": "N4",
        "pattern": "ている",
        "meaning_vi": "Đang làm, trạng thái đang diễn ra.",
        "usage_notes": "今、日本語を勉強しています。",
    },
    {
        "jlpt_level": "N4",
        "pattern": "たほうがいいです",
        "meaning_vi": "Nên làm gì.",
        "usage_notes": "もっと野菜を食べたほうがいいです。",
    },
    {
        "jlpt_level": "N4",
        "pattern": "ないほうがいいです",
        "meaning_vi": "Không nên làm gì.",
        "usage_notes": "夜遅くまで起きないほうがいいです。",
    },
    {
        "jlpt_level": "N4",
        "pattern": "ので",
        "meaning_vi": "Vì, bởi vì.",
        "usage_notes": "雨が降っているので、出かけません。",
    },

    {
        "jlpt_level": "N4",
        "pattern": "と思います",
        "meaning_vi": "Tôi nghĩ rằng.",
        "usage_notes": "明日は雨が降ると思います。",
    },
    {
        "jlpt_level": "N3",
        "pattern": "ばかり",
        "meaning_vi": "Chỉ toàn, vừa mới.",
        "usage_notes": "弟はゲームばかりしています。",
    },
    {
        "jlpt_level": "N3",
        "pattern": "ように",
        "meaning_vi": "Để, sao cho.",
        "usage_notes": "忘れないようにメモしてください。",
    },
      {
        "jlpt_level": "N3",
        "pattern": "ようになる",
        "meaning_vi": "Trở nên, bắt đầu có khả năng làm gì.",
        "usage_notes": "日本語が話せるようになりました。",
    },
    {
        "jlpt_level": "N3",
        "pattern": "ようにする",
        "meaning_vi": "Cố gắng, cố tạo thói quen làm gì.",
        "usage_notes": "毎日日本語を話すようにしています。",
    },
    {
        "jlpt_level": "N3",
        "pattern": "おかげで",
        "meaning_vi": "Nhờ vào, nhờ có.",
        "usage_notes": "先生のおかげで、試験に合格しました。",
    },
    {
        "jlpt_level": "N3",
        "pattern": "せいで",
        "meaning_vi": "Tại, do, vì nguyên nhân tiêu cực.",
        "usage_notes": "雨のせいで、試合が中止になりました。",
    },
    {
        "jlpt_level": "N3",
        "pattern": "ことにします",
        "meaning_vi": "Quyết định làm gì.",
        "usage_notes": "毎日運動することにしました。",
    },
    {
        "jlpt_level": "N3",
        "pattern": "ことになっています",
        "meaning_vi": "Được quy định, được sắp xếp là.",
        "usage_notes": "会議は九時に始まることになっています。",
    },
    {
        "jlpt_level": "N3",
        "pattern": "はずです",
        "meaning_vi": "Chắc là, đáng lẽ là.",
        "usage_notes": "田中さんはもう駅に着いたはずです。",
    },
    {
        "jlpt_level": "N3",
        "pattern": "かもしれません",
        "meaning_vi": "Có lẽ, có thể.",
        "usage_notes": "午後から雨が降るかもしれません。",
    },
    {
        "jlpt_level": "N3",
        "pattern": "によると",
        "meaning_vi": "Theo như.",
        "usage_notes": "天気予報によると、明日は晴れるそうです。",
    },
    {
        "jlpt_level": "N3",
        "pattern": "ために",
        "meaning_vi": "Vì, để.",
        "usage_notes": "試験に合格するために毎日勉強しています。",
    },
    {
        "jlpt_level": "N3",
        "pattern": "てしまう",
        "meaning_vi": "Làm xong mất, lỡ làm.",
        "usage_notes": "大切なメールを消してしまいました。",
    },
    {
        "jlpt_level": "N3",
        "pattern": "わけではない",
        "meaning_vi": "Không hẳn là.",
        "usage_notes": "日本語が嫌いなわけではありません。",
    },
]

GRAMMAR_SAMPLES.extend(NEW_GRAMMAR_ENTRIES)


def seed() -> int:
    db = SessionLocal()
    inserted = 0
    try:
        for item in GRAMMAR_SAMPLES:
            exists = (
                db.query(Grammar)
                .filter(
                    Grammar.pattern == item["pattern"],
                    Grammar.jlpt_level == item["jlpt_level"],
                )
                .first()
            )
            if exists:
                continue

            db.add(Grammar(**item))
            inserted += 1

        db.commit()
        return inserted
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    count = seed()
    print(f"Seeded {count} grammar records.")
