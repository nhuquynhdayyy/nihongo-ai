import os
import sys

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.core.database import SessionLocal
from app.models.database import Grammar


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

GRAMMAR_SAMPLES.extend([{'jlpt_level': 'N5',
  'pattern': 'あまり',
  'meaning_vi': 'Không...lắm',
  'usage_notes': '『あまり』là phó từ biểu thị mức độ. Khi làm chức năng bổ nghĩa cho tính từ, động từ thì chúng được đặt '
                 'trước tính từ, động từ. Không…lắm'},
 {'jlpt_level': 'N5',
  'pattern': 'だ/です',
  'meaning_vi': 'Là...',
  'usage_notes': '『だ・です』Được đặt sau danh từ, tính từ đuôi “i” hoặc đuôi “na” làm vị ngữ,\u3000biểu thị sự phán đoán '
                 'hay khẳng định của người nói về một sự việc nào đó.『です』biểu thị sự lịch sự của người nói đối với '
                 'người nghe còn『だ』là thể rút gọn của『です』, đây là cách nói thân mật giữa những người thân, quen biết '
                 'nhau. Là…'},
 {'jlpt_level': 'N5',
  'pattern': 'だけ',
  'meaning_vi': 'Chỉ/thôi...',
  'usage_notes': '『だけ』Được đặt sau lượng từ hoặc danh từ để biểu thị ý nghĩa là “không nhiều hơn thế” hoặc “ngoài ra '
                 'không có cái khác”. Chỉ/thôi…'},
 {'jlpt_level': 'N5',
  'pattern': 'でも',
  'meaning_vi': 'Những thứ như.../hoặc là...gì đó...',
  'usage_notes': '『でも』Khi muốn đề nghị hoặc đề xuất một cái gì đó với người khác, chúng ta dùng trợ từ でも để biểu thị '
                 'một thứ tượng trưng trong một nhóm các đối tượng thuộc cùng một phạm trù. Những thứ như…/hoặc là…gì '
                 'đó…'},
 {'jlpt_level': 'N5',
  'pattern': 'でしょう',
  'meaning_vi': 'Phải không...',
  'usage_notes': '『でしょう』Được dùng với giọng cao hơn để xác nhận sự đồng ý của người nghe về một vấn đề nào đó và mong '
                 'muốn người nghe sẽ đồng ý với ý kiến của mình. Phải không…'},
 {'jlpt_level': 'N5',
  'pattern': 'ですか',
  'meaning_vi': 'À/phải không？',
  'usage_notes': '『ですか』Được dùng khi người nói nêu rõ đối tượng cần xác nhận và dùng mẫu câu này để xác nhận. Trợ '
                 'từ［か］mang chức năng xác nhận. À/phải không？'},
 {'jlpt_level': 'N5',
  'pattern': 'どの',
  'meaning_vi': '...nào？',
  'usage_notes': '『どの』dùng để hỏi khi muốn xác định một đối tượng (vật hoặc người) nào đó trong một nhóm gồm 3 đối '
                 'tượng trở lên.『どの』thì bắt buộc phải đi với danh từ còn『どれ』thì không cần, ngoài ra『どれ』chỉ được dùng '
                 'để hỏi về vật, còn『どの』thì dùng được cho cả người và vật. …nào？'},
 {'jlpt_level': 'N5',
  'pattern': 'どのくらい',
  'meaning_vi': '...khoảng bao lâu？',
  'usage_notes': '『どのくらい』Được dùng để hỏi về khoảng thời gian khi làm một việc nào đó. …khoảng bao lâu？'},
 {'jlpt_level': 'N5',
  'pattern': 'どうして',
  'meaning_vi': 'Tại sao...',
  'usage_notes': '『どうして』Là nghi vấn từ, được dùng khi người nói muốn hỏi lý do, nguyên nhân của sự việc. Trong giao '
                 'tiếp thông thường, nó còn mang sắc thái trách móc, phê bình nhẹ.『どうして』có thể sử dụng với cấp trên. '
                 'Tại sao…'},
 {'jlpt_level': 'N5',
  'pattern': 'どうやって',
  'meaning_vi': 'Làm thế nào/cách nào？',
  'usage_notes': '『どうやって』Được dùng khi muốn hỏi về trình tự hoặc cách thức làm một việc gì đó. Làm thế nào/cách nào？'},
 {'jlpt_level': 'N5',
  'pattern': 'が',
  'meaning_vi': 'Nhưng',
  'usage_notes': '『～が』Là trợ từ nối tiếp và có ý nghĩa là ” nhưng “. Khi dùng『～が』để nối 2 câu ( mệnh đề ) thì chúng ta '
                 'được một câu. Khi muốn miêu tả một hiện tượng tự nhiên thì dùng『～が』trước chủ đề đó. Nhưng…'},
 {'jlpt_level': 'N5',
  'pattern': 'がほしいです',
  'meaning_vi': 'Muốn...',
  'usage_notes': '『 がほしいです 』Mẫu câu biểu thị ham muốn sở hữu một vật hoặc một người nào đó của người nói. Nó cũng được '
                 'dùng để hỏi về ham muốn của người nghe. 『 がほしいですが．．． 』Mẫu câu này có thể dùng để thể hiện mong muốn '
                 'với người đối diện để người đó đáp ứng cho mình. Muốn…'},
 {'jlpt_level': 'N5',
  'pattern': 'がいちばん…です',
  'meaning_vi': 'Nhất là...',
  'usage_notes': '『がいちばん…です』Mẫu câu này dùng để nói về sự lựa chọn của người nói. Trong số những đối tượng đó (vật/địa '
                 'điểm/người/thời điểm) có nội dung được biểu thị qua tính từ ở mức độ cao nhất. Nhất là…'},
 {'jlpt_level': 'N5',
  'pattern': 'がいます',
  'meaning_vi': 'Có...',
  'usage_notes': '『がいます』Mẫu câu này dùng để nói về nơi ở, sự hiện hữu của người hoặc vật, đối tượng được nhắc đến '
                 'trong câu là những đối tượng có thể chuyển động được như người hoặc động vật. Có…'},
 {'jlpt_level': 'N5',
  'pattern': 'ぐらい',
  'meaning_vi': 'Khoảng...',
  'usage_notes': '『ぐらい』Được thêm vào sau lượng từ chỉ số lượng để biểu thị ý là “khoảng…”, sử dụng trong trường hợp '
                 'người nói không thể đưa ra được con số chính xác mà chỉ là ước chừng, đại khái là như vậy… Khoảng…'},
 {'jlpt_level': 'N5',
  'pattern': '一緒に',
  'meaning_vi': 'Cùng/cùng với...',
  'usage_notes': '『一緒に』Là phó từ mang ý nghĩa là “cùng/cùng nhau”, diễn tả ý cùng với ai đó làm việc gì đó. Cùng/cùng '
                 'với…'},
 {'jlpt_level': 'N5',
  'pattern': 'いつ',
  'meaning_vi': 'Khi nào/bao giờ...',
  'usage_notes': '『いつ』Được dùng khi muốn hỏi về thời điểm thực hiện một hành động nào đó. Đối với『いつ』thì không dùng '
                 'trợ từ『に』ở phía sau và đây cũng là cách để phân biệt『いつ』với những nghi vấn từ khác. Khi nào/bao '
                 'giờ…'},
 {'jlpt_level': 'N5',
  'pattern': 'いつも',
  'meaning_vi': 'Lúc nào cũng/luôn...',
  'usage_notes': '『いつも』Diễn tả một hành động, một thói quen thường xuyên xảy ra. Lúc nào cũng/luôn…'},
 {'jlpt_level': 'N5',
  'pattern': 'じゃない・ではない',
  'meaning_vi': 'Không phải là...',
  'usage_notes': '『じゃない・ではない』là thể phủ định của［です］, phủ định một sự việc nào đó không phải là…và được dùng nhiều '
                 'trong giao tiếp hàng ngày.［ではない］được dùng trong văn viết hoặc các bài phát biểu trang trọng. Không '
                 'phải là…'},
 {'jlpt_level': 'N5',
  'pattern': 'か',
  'meaning_vi': 'Phải không/hả/à？',
  'usage_notes': '『か』Trợ từ này được dùng để biểu thị sự không chắc chắn, sự nghi vấn của người nói về một sự việc nào '
                 'đó. Phải không/hả/à？'},
 {'jlpt_level': 'N5',
  'pattern': 'か～か',
  'meaning_vi': '...là...hay là？',
  'usage_notes': '『か～か』Mẫu câu nghi vấn này dùng để hỏi về sự lựa chọn của người nghe. Người nghe sẽ lựa chọn câu trả '
                 'lời ở vế trước hoặc là vế sau. …là…hay là？'},
 {'jlpt_level': 'N5',
  'pattern': 'から～まで',
  'meaning_vi': 'Từ～đến',
  'usage_notes': '『から』biểu thị điểm bắt đầu và 『まで』biểu thị điểm kết thúc của thời gian và địa điểm. Từ～đến…'},
 {'jlpt_level': 'N5',
  'pattern': 'けど',
  'meaning_vi': 'Mặc dù...nhưng...',
  'usage_notes': '『けど』Được dùng để nối 2 vế câu có ý nghĩa trái ngược, tương phản nhau. Mẫu câu này được dùng nhiều '
                 'trong hội thoại thường ngày. Mặc dù…nhưng…'},
 {'jlpt_level': 'N5',
  'pattern': 'ことがある',
  'meaning_vi': 'Đã từng...',
  'usage_notes': '『ことがある』Mẫu câu này được dùng để biểu thị ai đó đã từng làm một việc nào đó trong qua khứ. Đã từng…'},
 {'jlpt_level': 'N5',
  'pattern': 'くれます',
  'meaning_vi': '...Cho tôi',
  'usage_notes': '『くれます』Cũng giống như『もらいます』, mẫu câu này biểu thị sự biết ơn của bên tiếp nhận hành vi. Sự khác biệt '
                 'giữa 2 cấu trúc này đấy là: 『もらいます』Chủ ngữ là đối tượng tiếp nhận hành vi, được ai đó làm cái gì đó '
                 'cho… 『くれます』 Chủ ngữ là đối tượng thực hiện hành vi, trong trường hợp đối tượng tiếp nhận hành vi là'},
 {'jlpt_level': 'N5',
  'pattern': 'までに',
  'meaning_vi': 'Trước...',
  'usage_notes': '『までに』Mẫu câu này biểu thị thời hạn mà động tác hay hành động cần phải thực hiện. Hay nói cách khác '
                 'cần phải thực hiện động tác hay hành động trước thời điểm được biểu thị bằng までに. Trước…'},
 {'jlpt_level': 'N5',
  'pattern': 'まえに',
  'meaning_vi': 'Trước khi...',
  'usage_notes': '『まえに』 1. Trường hợp của động từ: Mẫu câu này biểu thị rằng động tác ở động từ 2 xảy ra trước động từ '
                 '1. Động từ 1 luôn ở thể nguyên dạng cho dù động từ 2 có ở thời quá khứ hay tương lai. 2. Trường hợp '
                 'của danh từ: Khi dùng『まえに』sau danh từ chúng ta phải thêm の vào. Danh từ ở trước『まえに』là danh từ biểu'},
 {'jlpt_level': 'N5',
  'pattern': 'ましょうか',
  'meaning_vi': '...nhé.',
  'usage_notes': '『ましょうか』Mẫu câu này dùng khi người nói muốn nêu ra đề nghị làm một việc gì đó cho người nghe. …nhé.'},
 {'jlpt_level': 'N5',
  'pattern': 'も',
  'meaning_vi': 'Cũng...',
  'usage_notes': '『も』Được dùng khi danh từ diễn tả chủ đề của câu giống với danh từ tương ứng ở câu trước. Cũng…'},
 {'jlpt_level': 'N5',
  'pattern': 'もらいます',
  'meaning_vi': '...Cho tôi',
  'usage_notes': '『もらいます』Dùng để biểu thị sự biết ơn, cảm kích ai đó đã làm việc gì đó cho mình, cho người tiếp nhận '
                 'hành vi. …Cho tôi'},
 {'jlpt_level': 'N5',
  'pattern': 'もし/いくら',
  'meaning_vi': 'Nếu.../Cho dù...',
  'usage_notes': '『もし/いくら』 『もし』được dùng để nhấn mạnh ý kiến của người nói trong điều kiện được giả định và luôn đi '
                 'cùng với たら, còn『いくら』nhấn mạnh mức độ của điều kiện và đi cùng với ても/でも. Nếu…/Cho dù…'},
 {'jlpt_level': 'N5',
  'pattern': 'もう',
  'meaning_vi': 'Đã...rồi/nữa/không thể nữa...',
  'usage_notes': '『もう』Có ý nghĩa là “đã/rồi…” việc gì đó, tùy vào danh từ hay thì ở vế phía sau mà nội dung của câu sẽ '
                 'thay đổi. 1. Nếu ở vế phía sau là động từ ở thể quá khứ thì もう biểu thị một hành động nào đó đã kết '
                 'thúc ở thời điểm hiện tại. 2. Nếu ở vế phía sau là động từ ở thể phủ định thì もう biểu thị ý nữa/khô'},
 {'jlpt_level': 'N5',
  'pattern': 'ないでください',
  'meaning_vi': 'Xin đừng.../không...',
  'usage_notes': '『ないでください』Mẫu câu này dùng khi muốn yêu cầu ai đó đừng làm một việc nào đó. Xin đừng…/không…'},
 {'jlpt_level': 'N5',
  'pattern': 'ないと',
  'meaning_vi': 'Phải làm gì đó...',
  'usage_notes': '『ないと』Mẫu câu này được dùng khi muốn thể hiện là phải làm một việc gì đó. Đây là cách nói ngắn gọn '
                 'của mẫu câu『ないといけません』. Phải làm gì đó…'},
 {'jlpt_level': 'N5',
  'pattern': 'なかなか',
  'meaning_vi': 'Khó mà/mãi mà...',
  'usage_notes': '『なかなか』Là phó từ biểu thị mức độ, luôn đi cùng với động từ ở thể phủ định và diễn tả ý ” không dễ gì '
                 '” hoặc ” không đúng như mong đợi “, diễn tả một tình trạng nào đó mãi mà không thể thực hiện được. '
                 'Khó mà/mãi mà…'},
 {'jlpt_level': 'N5',
  'pattern': 'なります',
  'meaning_vi': 'Trở nên...',
  'usage_notes': '『なります』Mang nghĩa là “trở thành, trở nên”, nó biểu thị sự thay đổi về trạng thái. Trở nên…'},
 {'jlpt_level': 'N5',
  'pattern': 'ね',
  'meaning_vi': 'Nhỉ/nhé/quá...',
  'usage_notes': '『ね 』Được thêm vào cuối câu để biểu thị sự thông cảm, đồng tình của người nói đối với người nghe. '
                 'Cũng có khi nó còn được dùng để thể hiện sự kỳ vọng của người nói vào sự đồng ý của người nghe hay '
                 'là mang chức năng xác nhận (ý kiến/thái độ của người nghe). Nhỉ/nhé/quá…'},
 {'jlpt_level': 'N5',
  'pattern': 'にいく',
  'meaning_vi': 'Đi làm gì đó...',
  'usage_notes': '『にいく』Được dùng để diễn tả ý đi đâu đó để làm việc gì đó, đi với mục đích gì đó… Danh từ ở mẫu câu '
                 'này là những từ chỉ phương hướng hoặc địa điểm. Đi làm gì đó…'},
 {'jlpt_level': 'N5',
  'pattern': 'に/へ',
  'meaning_vi': 'Ở/đến...',
  'usage_notes': '『に/へ』Được dùng để chỉ địa điểm, phương hướng, nơi diễn ra sự việc hay là chỉ một hành động hướng về '
                 'phía nào đó. Danh từ đứng trước に/へ phải là từ chỉ địa điểm, nơi chốn. Ở/đến…'},
 {'jlpt_level': 'N5',
  'pattern': 'のが下手',
  'meaning_vi': 'Rất dở/kém/không giỏi làm gì đó...',
  'usage_notes': '『のが下手』Mẫu câu này diễn tả ý người nói rất kém, rất dở khi làm một việc gì đấy và sự việc đó được '
                 'biểu đạt bằng động từ đứng trước のが下手. Chức năng của『の』trong mẫu câu này trợ từ biến động từ trở '
                 'thành danh từ. Rất dở/kém/không giỏi làm gì đó…'},
 {'jlpt_level': 'N5',
  'pattern': 'の中で～が一番',
  'meaning_vi': 'Trong...nhất là gì？',
  'usage_notes': '『の中で～が一番』Mẫu câu này dùng để yêu cầu người nghe lựa chọn một đối tượng nào đó có nội dung được biểu '
                 'thị qua tính từ ở mức độ cao nhất. Trong…nhất là gì？'},
 {'jlpt_level': 'N5',
  'pattern': 'のが上手',
  'meaning_vi': 'Rất giỏi làm gì đó...',
  'usage_notes': '『のが上手』Mẫu câu này diễn tả ý người nói rất giỏi khi làm một việc gì đấy và sự việc đó được biểu đạt '
                 'bằng động từ đứng trước のが上手. Chức năng của『の』trong mẫu câu này trợ từ biến động từ trở thành danh '
                 'từ. Rất giỏi làm gì đó…'},
 {'jlpt_level': 'N5',
  'pattern': 'たことがある',
  'meaning_vi': 'Đã từng',
  'usage_notes': '『たことがある』Cấu trúc này được sử dụng để diễn tả về kinh nghiệm đã từng hoặc chưa từng làm gì đó. Thể '
                 'khẳng định ( たことがある ): đã từng làm gì đó. Thể phủ định ( たことがない ): chưa từng làm gì đó. Đã từng…'},
 {'jlpt_level': 'N5',
  'pattern': 'たら',
  'meaning_vi': 'Nếu...thì...',
  'usage_notes': '『たら』Mẫu câu này được dùng khi người nói muốn biểu thị ý kiến, tình trạng, yêu cầu của mình trong '
                 'trường hợp được giả định. Nếu…thì…'},
 {'jlpt_level': 'N5',
  'pattern': 'たり～たり',
  'meaning_vi': 'Làm...làm...',
  'usage_notes': '『たり～たり』Mẫu câu này được dùng khi muốn nêu ra, liệt kê một số động tác trong một nhóm nhiều động tác. '
                 'Trong mẫu câu này thì của động từ được biểu hiện ở cuối câu. Làm…làm…'},
 {'jlpt_level': 'N5',
  'pattern': 'てあげる',
  'meaning_vi': 'Cho ai đó...',
  'usage_notes': '『てあげる』Dùng để biểu thị một người nào đó làm việc tốt cho ai đó với thiện ý. Cho ai đó…'},
 {'jlpt_level': 'N5',
  'pattern': 'てください',
  'meaning_vi': 'Hãy làm gì',
  'usage_notes': '『てください』Mẫu câu này được dùng khi người nói muốn nhờ vả, sai khiến hoặc khuyên nhủ người nghe. Khi '
                 'nói với cấp trên, người lớn tuổi thì không dùng mẫu câu này với ý nghĩa sai khiến. Hãy làm gì…'},
 {'jlpt_level': 'N5',
  'pattern': 'ても',
  'meaning_vi': 'Dù...cũng...',
  'usage_notes': '『ても』Mẫu câu này được dùng khi 1 hành động nào đó trong 1 hoàn cảnh nhất định đáng ra phải làm nhưng '
                 'lại không làm, 1 việc nào đó đáng ra phải xảy ra nhưng lại không xảy ra, hoặc 1 kết quả trái với '
                 'quan niệm thông thường của mọi người. Dù…cũng…'},
 {'jlpt_level': 'N5',
  'pattern': 'と言います',
  'meaning_vi': 'Nói/nói rằng...',
  'usage_notes': '『と言います』 1. Được dùng khi muốn trích dẫn trực tiếp lời nói của ai đó, phần trích dẫn được để trong『』. '
                 '2. Dùng khi muốn trích dẫn gián tiếp, nhắc lại lời ai đó đã nói. Động từ được chia ở thể thông '
                 'thường và không dùng『』. Nói/nói rằng…'},
 {'jlpt_level': 'N5',
  'pattern': 'とても',
  'meaning_vi': 'Rất...',
  'usage_notes': '『とても』Là phó từ biểu thị mức độ và đứng trước tính từ để bổ nghĩa cho tính từ. Luôn được dùng trong '
                 'các câu khẳng định. Rất…'},
 {'jlpt_level': 'N5',
  'pattern': 'は',
  'meaning_vi': 'Là...',
  'usage_notes': '『は』Trợ từ này được dùng để biểu thị rằng danh từ đứng trước nó là chủ đề của câu. Người nói '
                 'đặt『は』trước chủ đề mà mình muốn nói đến và lập thành câu bằng cách thêm vào sau『は』những thông tin '
                 'cần thiết. Là…'},
 {'jlpt_level': 'N5',
  'pattern': 'はどうですか',
  'meaning_vi': '...thế nào？ như thế nào rồi？',
  'usage_notes': '『はどうですか？』Cấu trúc này được dùng để hỏi về cảm nghĩ, cảm tưởng, ấn tượng của người nghe về một sự '
                 'việc nào đấy. …thế nào？ như thế nào rồi？'},
 {'jlpt_level': 'N5',
  'pattern': 'は～より…です',
  'meaning_vi': '...hơn...',
  'usage_notes': '『は～より…です』Đây là cách nói so sánh lấy danh từ số 2 làm tiêu chuẩn để nói về tính chất hoặc trạng thái '
                 'của danh từ số 1. Mẫu câu này dùng để nhấn mạnh danh từ số 1. …hơn…'},
 {'jlpt_level': 'N5',
  'pattern': 'や',
  'meaning_vi': 'Như là...',
  'usage_notes': '『や』Trợ từ này được dùng khi muốn liệt kê các danh từ. Nếu như trợ từ と được dùng để liệt kê hết tất '
                 'cả các đối tượng, thì trợ từ や được dùng để liệt kê một số đối tượng tiêu biểu (2 danh từ trở lên) '
                 'mà thôi. Có thể sử dụng trợ từ など ở cuối danh từ để biểu thị rõ rằng còn có những đối tượng khác '
                 'ngoà'},
 {'jlpt_level': 'N5',
  'pattern': 'よ',
  'meaning_vi': 'Đấy/nhé/cơ...',
  'usage_notes': '『よ』Được đặt ở cuối câu để nhấn mạnh một thông tin nào đó mà người nghe chưa biết, hoặc để nhấn mạnh '
                 'ý kiến hoặc sự phán đoán của người nói đối với người nghe. Đấy/nhé/cơ…'},
 {'jlpt_level': 'N5',
  'pattern': 'より～のほうが',
  'meaning_vi': 'So với～thì',
  'usage_notes': '『より～のほうが』Đây là cách nói đảo ngược lại trật tự của hai danh từ, còn về ý nghĩa thì N1 vẫn ở mức độ '
                 'cao hơn so với N2. So với～thì…'},
 {'jlpt_level': 'N5',
  'pattern': 'ぜひ',
  'meaning_vi': 'Nhất định/thế nào cũng phải...',
  'usage_notes': '『ぜひ』được dùng để thể hiện ý chí của người nói, quyết tâm vượt qua khó khăn để thực hiện việc gì đó. '
                 'Ngoài ra còn được để thể hiện nguyện vọng, yêu cầu của người nói khi đề nghị ai đó làm việc gì đó. '
                 'Nhất định/thế nào cũng phải…'},
 {'jlpt_level': 'N4',
  'pattern': '間',
  'meaning_vi': 'Trong khi/suốt trong/giữa...',
  'usage_notes': '『間』Mẫu câu này được dùng để diễn tả ý trong một giai đoạn nào đó, có một hành động hay sự việc nào '
                 'đó diễn ra một cách liên tục từ đầu đến cuối giai đoạn. Trong khi/suốt trong/giữa…'},
 {'jlpt_level': 'N4',
  'pattern': '間に',
  'meaning_vi': 'Trong khi/trong lúc/trong khoảng...',
  'usage_notes': '『 間 に』Diễn tả khoảng thời gian diễn ra một trạng thái hay hành động kéo dài. Đứng sau từ này sẽ là '
                 'câu diễn đạt hành động hay sự việc được tiến hành vào một thời điểm nào đó trong khoảng thời gian '
                 'trên. Trong khi/trong lúc/trong khoảng…'},
 {'jlpt_level': 'N4',
  'pattern': 'あとで',
  'meaning_vi': 'Sau đó...',
  'usage_notes': '『あとで』Dùng để diễn tả sự việc được biểu thị ở động từ 2 xảy ra sau khi sự việc được biểu thị ở động '
                 'từ 1 hoặc danh từ xảy ra. So với『Vてから』thì mẫu câu này thể hiện rõ hơn trình tự thời gian trước sau '
                 'giữa các sự việc. Sau đó…'},
 {'jlpt_level': 'N4',
  'pattern': 'ば～ほど',
  'meaning_vi': 'Càng...càng...',
  'usage_notes': '『ば～ほど』Mẫu câu này diễn tả sự biến đổi tương ứng về mức độ hoặc phạm vi của nội dung được nêu ở phần '
                 'sau của câu, khi mà điều kiện được nêu ở phần trước của câu thay đổi. Càng…càng…'},
 {'jlpt_level': 'N4',
  'pattern': '場合は',
  'meaning_vi': 'Trong trường hợp.../khi...',
  'usage_notes': '『 場合 は』Là cách nói về một trường hợp giả định nào đó.Phần tiếp theo sau biểu thị cách xử lý trong '
                 'trường hợp đó,hoặc kết quả xảy ra. Trong trường hợp…/khi…'},
 {'jlpt_level': 'N4',
  'pattern': 'だけで',
  'meaning_vi': 'Chỉ cần...',
  'usage_notes': '『だけで』Mẫu câu này được dùng khi muốn diễn tả ý “chỉ cần làm việc gì/có gì đó thì sẽ…”, theo người nói '
                 'thì chỉ cần điều kiện được nêu ra ở phía trước là đủ rồi. Chỉ cần…'},
 {'jlpt_level': 'N4',
  'pattern': '出す',
  'meaning_vi': 'Bắt đầu/đột nhiên...',
  'usage_notes': '『出す』Mẫu câu này được dùng khi muốn diễn tả một hành động nào đó bắt đầu một cách bất ngờ, ngoài dự '
                 'đoán. Bắt đầu/đột nhiên…'},
 {'jlpt_level': 'N4',
  'pattern': 'でございます',
  'meaning_vi': 'Là(kính ngữ)...',
  'usage_notes': '『でございます』Đây là một phiên bản lịch sự hơn của です, thường được nhân viên làm việc sử dụng cho khách '
                 'hàng. Là(kính ngữ)…'},
 {'jlpt_level': 'N4',
  'pattern': 'が必要',
  'meaning_vi': 'Cần...',
  'usage_notes': '『が必要』Mẫu câu này được dùng khi muốn diễn tả ý “cái gì đó, vật gì đó là cần thiết…” Cần…'},
 {'jlpt_level': 'N4',
  'pattern': 'がり',
  'meaning_vi': 'Có xu hướng/dễ trở nên...',
  'usage_notes': '『がり』Cấu trúc がる không sử dụng để nói về bản thân mình nhưng chúng ta có thể sử dụng cấu trúc がり này '
                 'để nói về tính cách của bản thân mình hoặc ai đó. Có xu hướng/dễ trở nên…'},
 {'jlpt_level': 'N4',
  'pattern': '始める',
  'meaning_vi': 'Bắt đầu...',
  'usage_notes': '『始める』Mẫu câu này được dùng khi muốn diễn tả ý “bắt đầu thực hiện một hành động nào đó…”. Hành động '
                 'này nằm trong kế hoạch của người nói, không có yếu tố bất ngờ xảy ra. Bắt đầu…'},
 {'jlpt_level': 'N4',
  'pattern': '必要がある',
  'meaning_vi': 'Cần/cần phải...',
  'usage_notes': '『ひつようがある』Mẫu câu này được dùng khi muốn diễn tả ý “cần phải làm một cái gì đó, rằng nó là cần thiết '
                 'để làm một cái gì đó…”. 必要 (hitsuyou) có nghĩa là cần thiết và がある (ga aru) có nghĩa là có, vì vậy '
                 'nó được dịch theo nghĩa đen là cần phải có… Cần/cần phải…'},
 {'jlpt_level': 'N4',
  'pattern': 'ほうがいい',
  'meaning_vi': 'Nên/không nên',
  'usage_notes': '『ほうがいい』Mẫu câu này dùng để khuyên nhủ.Trong một số trường hợp mẫu câu này mang lại ấn tượng áp đặt '
                 'đối với người khác, vì thế khi dùng chú ý đến văn cảnh. Nên/không nên…'},
 {'jlpt_level': 'N4',
  'pattern': 'いいですか',
  'meaning_vi': '...phải làm thế nào？',
  'usage_notes': '『いいですか』Mẫu câu này được dùng để yêu cầu người nghe cho chỉ thị hoặc lời khuyên về cách làm một việc '
                 'gì đó, hoặc về một việc cần thiết phải làm. …phải làm thế nào？'},
 {'jlpt_level': 'N4',
  'pattern': '意向形',
  'meaning_vi': 'Thể ý định, ý hướng',
  'usage_notes': '『意向形』Mẫu câu này được dùng khi muốn rủ rê hoặc yêu cầu người nghe đồng ý với mình chuyện gì đó, cách '
                 'nói này tương tự với cấu trúc［～ましょう］. Ngoài ra cấu trúc này còn được dùng khi người nói đề nghị được '
                 'giúp, làm cho người nghe việc gì đó. Thể ý định, ý hướng'},
 {'jlpt_level': 'N4',
  'pattern': '一方だ',
  'meaning_vi': 'Ngày càng...',
  'usage_notes': '『一方だ』Dùng để diễn tả một tình trạng cứ ngày càng tiến triển không ngừng theo một chiều hướng nhất '
                 'định nào đó. Luôn đi cùng với động từ chỉ sự thay đổi như なる、増える、上がる… Ngày càng…'},
 {'jlpt_level': 'N4',
  'pattern': 'いらっしゃる',
  'meaning_vi': 'Đi/đến/ở/có...',
  'usage_notes': '『いらっしゃる』Đây là kính ngữ của động từ いる, 行く, 来る thường được dùng khi nói chuyện với khách hàng, đối '
                 'tác hay người có địa vị cao, người có bối phận cao hơn… Đi/đến/ở/có…'},
 {'jlpt_level': 'N4',
  'pattern': 'いただけませんか',
  'meaning_vi': 'Cho phép...được không？',
  'usage_notes': '『いただけませんか』Mẫu câu này được dùng khi muốn yêu cầu ai đó cho phép mình làm việc gì đó. Cho phép…được '
                 'không？'},
 {'jlpt_level': 'N4',
  'pattern': 'いたします',
  'meaning_vi': 'Làm (dạng lịch sự của する)...',
  'usage_notes': '『いたします』Đây là cách nói khiêm tốn của chủ thể là người nói (khiêm nhường ngữ), được dùng để nói rằng '
                 'bản thân sẽ làm điều gì đó. Làm (dạng lịch sự của する)…'},
 {'jlpt_level': 'N4',
  'pattern': '条件形',
  'meaning_vi': 'Thể điều kiện',
  'usage_notes': '『条件形』Được dùng để biểu thị điều kiện cần thiết để một sự việc nào đó xảy ra. Nếu…'},
 {'jlpt_level': 'N4',
  'pattern': 'かどうか',
  'meaning_vi': 'hay không？',
  'usage_notes': '『かどうか』Được dùng khi muốn lồng một câu nghi vấn mà không dùng nghi vấn từ vào trong câu văn. …hay '
                 'không？'},
 {'jlpt_level': 'N4',
  'pattern': '可能形',
  'meaning_vi': 'Thể khả năng',
  'usage_notes': '『可能形』Động từ ở thể khả năng, diễn tả việc ai đó có khả năng làm một việc gì đó. Hoặc là diễn tả một '
                 'điều kiện, tức là một việc gì đó có thể thực hiện trong một hoàn cảnh nào đó. Thể khả năng'},
 {'jlpt_level': 'N4',
  'pattern': 'からつくります',
  'meaning_vi': 'Làm từ/bằng...',
  'usage_notes': '『からつくります』Được sử dụng khi muốn nói về việc sản xuất một vật. Chúng ta sủ dụng から đối với nguyên liệu '
                 '( không còn thấy nguyên liệu trên sản phẩm ) và で đối với vật liệu ( nhìn thấy vật liệu trên sản '
                 'phẩm ). Làm từ/bằng…'},
 {'jlpt_level': 'N4',
  'pattern': 'かしら',
  'meaning_vi': 'Không biết là.../phân vân là...',
  'usage_notes': '『かしら』Mẫu câu này được dùng khi muốn diễn tả suy đoán không chắc chắn của người nói “biết đâu có thể '
                 'là như thế…” hoặc tâm trạng lo lắng, e ngại “e rằng là như vậy…”. Nếu là trường hợp chỉ có một mình '
                 'người nói thì chúng ta có thể hiểu đấy là người nói đang phân vân, thắc mắc điều gì đó, nhưng trong'},
 {'jlpt_level': 'N4',
  'pattern': '謙譲語',
  'meaning_vi': 'Thể khiêm nhường ngữ',
  'usage_notes': '『謙譲語』Đây là cách nói hạ mình (khiêm nhường) mà người nói dùng để nói về hành vi của bản thân mình, '
                 'qua đó thể hiện sự kính trọng của mình đối với người nghe hoặc người được nói tới. Cách nói này được '
                 'dùng với người ngoài (cấp trên, người lớn tuổi…). Thể khiêm nhường ngữ'},
 {'jlpt_level': 'N4',
  'pattern': '禁止形',
  'meaning_vi': 'Thể cấm chỉ',
  'usage_notes': '『禁止形』Dùng để ra lệnh cho ai đó không được làm một hành vi nào đó. Thể cấm chỉ'},
 {'jlpt_level': 'N4',
  'pattern': 'きっと',
  'meaning_vi': 'Chắc chắn...',
  'usage_notes': '『きっと』Phó từ này được dùng trong trường hợp người nói khá chắc chắn vào suy đoán của mình. Xác suất '
                 '(suy đoán là đúng) nằm trong phạm vi từ mức độ rất cao cho đến mức độ tương đương với でしょう Chắc '
                 'chắn…'},
 {'jlpt_level': 'N4',
  'pattern': '頃',
  'meaning_vi': 'Khoảng/tầm...',
  'usage_notes': '『頃』Mẫu câu này luôn đi cùng với mốc thời gian hay thời điểm cụ thể nào đó, mục đích là diễn tả vào '
                 'khoảng thời gian đó có sự việc nào đó sẽ xảy ra. Khoảng/tầm…'},
 {'jlpt_level': 'N4',
  'pattern': 'くださいませんか',
  'meaning_vi': 'Có được không...',
  'usage_notes': '『くださいませんか』Được dùng khi muốn nhờ ai đó làm gì đó cho mình. Đây là cách nói có mức độ lịch sự cao, '
                 'nhưng so với［～いただけませんか］thì không bằng. Có được không…'},
 {'jlpt_level': 'N4',
  'pattern': 'くする',
  'meaning_vi': 'Làm cho...',
  'usage_notes': '『くする』Mẫu này được sử dụng để biến tính từ đuôi い thành trạng từ, mục đích là nhấn mạnh sự việc sẽ '
                 'phát triển, trở nên như mong muốn hay yêu cầu của người nói. Làm cho…'},
 {'jlpt_level': 'N4',
  'pattern': '急に',
  'meaning_vi': 'Đột nhiên/đột ngột/bất ngờ....',
  'usage_notes': '『急に』Mẫu câu này được dùng khi muốn diễn tả một sự việc nào đó bất ngờ xảy ra, nằm ngoài chủ đích của '
                 'người nói. Đột nhiên/đột ngột/bất ngờ….'},
 {'jlpt_level': 'N4',
  'pattern': 'まだ',
  'meaning_vi': 'Vẫn/vẫn còn...',
  'usage_notes': '『まだ』Diễn tả một hành động hoặc một trạng thái còn tiếp diễn. Vẫn/vẫn còn…'},
 {'jlpt_level': 'N4',
  'pattern': 'まだ～いません',
  'meaning_vi': 'Vẫn chưa...',
  'usage_notes': '『まだ～いません』Dùng để diễn đạt một việc gì đó chưa phát sinh hoặc một động tác nào đó chưa được thực hiện '
                 'tại thời điểm hiện tại. Vẫn chưa…'},
 {'jlpt_level': 'N4',
  'pattern': 'または',
  'meaning_vi': 'Hoặc là...',
  'usage_notes': '『または』Đây là cách nói muốn người nghe đưa ra sự lựa chọn, “A” hoặc là “B” đều được. Cách nói này khá '
                 'nhẹ nhàng nên được sử dụng nhiều trong hội thoại. Hoặc là…'},
 {'jlpt_level': 'N4',
  'pattern': '命令形',
  'meaning_vi': 'Thể mệnh lệnh',
  'usage_notes': '『命令形』Thể mệnh lệnh được dùng để bắt buộc ai đó phải thực hiện một hành vi nào đó. Bởi kiểu câu này '
                 'mang sắc thái mạnh, áp đặt nên không sử dụng với cấp trên, người xa lạ… để tránh gây xúc phạm, thất '
                 'lễ hoặc đánh giá không tốt. Thể mệnh lệnh'},
 {'jlpt_level': 'N4',
  'pattern': 'もしかしたら',
  'meaning_vi': 'Có thể là/hoặc là/biết đâu...',
  'usage_notes': '『もしかしたら』Phó từ này thường đi cùng với［～かもしれません］.So với câu không có［もしかしたら］thì câu có［もしかしたら］biểu '
                 'thị khả năng thấp hơn. Có thể là/hoặc là/biết đâu…'},
 {'jlpt_level': 'N4',
  'pattern': 'んです',
  'meaning_vi': 'Vì/bởi vì...',
  'usage_notes': '『んです』Được dùng để nhấn mạnh ý nghĩa giải thích về nguyên nhân, lý do, căn cứ… Vì/bởi vì…'},
 {'jlpt_level': 'N4',
  'pattern': 'んですが',
  'meaning_vi': 'Ý tôi là/nhưng',
  'usage_notes': '『んですが』Có chức năng mở đầu câu chuyện mà người nói muốn trình bày. Phần tiếp theo là câu đề nghị, mời '
                 'gọi, hoặc câu xin phép. Từ 『が』trong trường hợp này được dùng để nối các vế của câu văn, nó biểu thị '
                 'sắc thái ngập ngừng, đắn đo của người nói. Ý tôi là/nhưng…'},
 {'jlpt_level': 'N4',
  'pattern': 'ないで',
  'meaning_vi': 'Mà không...',
  'usage_notes': '『ないで』Mẫu câu này dùng để nói trong trường hợp có 2 việc không thể thực hiện đồng thời được, và ai đó '
                 'lựa chọn làm việc được biểu thị ở động từ 2 mà không làm việc ở động từ 1. Mà không…'},
 {'jlpt_level': 'N4',
  'pattern': 'なくて',
  'meaning_vi': 'Vì/sau khi...',
  'usage_notes': '『なくて』Phần đầu biểu thị nguyên nhân, còn phần sau biểu thị kết quả phát sinh do nguyên nhân đó. Khác '
                 'với から thì mẫu câu này có nhiều giới hạn trong cách dùng. Vì/sau khi…'},
 {'jlpt_level': 'N4',
  'pattern': 'なら',
  'meaning_vi': 'Nếu mà/nếu là',
  'usage_notes': '『なら』Dùng để diễn đạt thông tin, suy nghĩ, nhận định, lời khuyên…của người nói về một chủ đề mà ai đó '
                 'đã nêu ra trước đó. Nếu mà/nếu là…'},
 {'jlpt_level': 'N4',
  'pattern': 'なさい',
  'meaning_vi': 'Hãy...',
  'usage_notes': '『なさい』Mẫu câu này được dùng khi muốn đưa ra yêu cầu, ra lệnh với người nghe. Nó nhẹ nhàng hơn thể '
                 'mệnh lệnh của động từ (てください) vì thế nữ giới thường dùng mẫu câu này hơn là thể mệnh lệnh của động '
                 'từ. Mẫu câu này thường được dùng trong những trường hợp như khi cha mẹ nói với con cái, giáo viên '
                 'nói vớ'},
 {'jlpt_level': 'N4',
  'pattern': 'なさる',
  'meaning_vi': 'Làm/thực hiện (kính ngữ)...',
  'usage_notes': '『なさる』Mẫu câu này được dùng khi diễn tả ý tôn kính khi nói về hành động của một người có địa vị cao '
                 'hơn mình. Làm/thực hiện (kính ngữ)…'},
 {'jlpt_level': 'N4',
  'pattern': 'に気がつく',
  'meaning_vi': 'Nhận thấy/chợt nhận ra...',
  'usage_notes': '『に気がつく』Mẫu câu này được dùng khi muốn diễn tả ý: người nói chợt nhận ra, phát hiện ra là bản thân đã '
                 'quên hoặc bỏ sót điều gì đó. Nhận thấy/chợt nhận ra…'},
 {'jlpt_level': 'N4',
  'pattern': 'にみえる',
  'meaning_vi': 'Trông giống như...',
  'usage_notes': '『にみえる』Mẫu câu này được dùng khi muốn diễn tả ý “cảm thấy giống như là…”, đây chỉ là nhận định khách '
                 'quan của người nói dựa trên những gì mình quan sát được. Trông giống như…'},
 {'jlpt_level': 'N4',
  'pattern': 'によって',
  'meaning_vi': 'Do/bởi...',
  'usage_notes': 'Khi dùng các động từ biểu thị sự “sáng tạo”, “tạo ra”, “tìm thấy”…ở thể bị động thì chúng ta không '
                 'dùng『に』mà dùng『によって』để biểu thị chủ thể của hành vi. Do/bởi…'},
 {'jlpt_level': 'N4',
  'pattern': 'にくいです',
  'meaning_vi': 'Khó...',
  'usage_notes': '『にくいです』Dùng để biểu thị việc làm một việc gì đó là khó khăn. Ngoài ra còn dùng để biểu thị tính chất '
                 'của chủ thể (người hoặc vật) là khó thay đổi, hoặc biểu thị một việc gì đó khó xảy ra. 『にくい』cách '
                 'chia giống tính từ đuôi い. Khó…'},
 {'jlpt_level': 'N4',
  'pattern': 'のを知っていますか',
  'meaning_vi': 'Có biết...hay không？',
  'usage_notes': '『のを知っていますか』Mẫu câu này được dùng để hỏi xem người nghe có biết nội dung được biểu thị ở phần '
                 'trước『の』hay không. Có biết…hay không？'},
 {'jlpt_level': 'N4',
  'pattern': 'のを忘れた',
  'meaning_vi': 'Quên...',
  'usage_notes': '『のを忘れた』Cấu trúc này được dùng khi muốn nói rằng người nói đã quên làm một việc gì đó. Quên làm việc '
                 'gì đó…'},
 {'jlpt_level': 'N4',
  'pattern': 'のが好き',
  'meaning_vi': 'Thích làm gì đó...',
  'usage_notes': '『のが好き』Mẫu câu này diễn tả ý người nói thích làm một việc nào đó và sự việc đó được biểu đạt bằng '
                 'động từ đứng trước のが好き. Chức năng của『の』trong mẫu câu này trợ từ biến động từ thành danh từ. Thích '
                 'làm gì đó…'},
 {'jlpt_level': 'N4',
  'pattern': 'のが～です',
  'meaning_vi': 'Là...',
  'usage_notes': '『のが～です』Mẫu câu này được dùng khi muốn diễn tả một đặc trưng nào đó của sự việc được nhắc đến trong '
                 'câu. Là…'},
 {'jlpt_level': 'N4',
  'pattern': 'のに',
  'meaning_vi': 'Thế mà/vậy mà...',
  'usage_notes': '『のに』Được dùng khi mệnh đề phía sau biểu thị một kết quả trái ngược với kết quả đáng lẽ phải có nếu '
                 'suy đoán từ nội dung của mệnh đề phía trước. Thế mà/vậy mà…'},
 {'jlpt_level': 'N4',
  'pattern': 'のは～です',
  'meaning_vi': 'Là...',
  'usage_notes': '『のは～です』Trong mẫu câu này, được dùng để thay thế danh từ biểu thị đồ vật, người, địa điểm…để nêu ra '
                 'chủ đề của câu. Là…'},
 {'jlpt_level': 'N4',
  'pattern': 'おきに',
  'meaning_vi': 'Cứ cách...',
  'usage_notes': '『おきに』Mẫu câu này đi sau những danh từ chỉ thời gian, cự li để diễn tả ý “lặp lại theo từng khoảng, '
                 'cứ cách một khoảng thời gian hoặc cự li nào đó thì…”. Cứ cách…'},
 {'jlpt_level': 'N4',
  'pattern': '終わる',
  'meaning_vi': 'Hoàn thành/làm xong...',
  'usage_notes': '『終わる』Mẫu câu này được dùng khi muốn diễn tả ý làm việc gì đó cho đến khi hoàn thành, kết thúc mới '
                 'thôi. Hoàn thành/làm xong…'},
 {'jlpt_level': 'N4',
  'pattern': 'さ',
  'meaning_vi': 'Sự/độ/cái...',
  'usage_notes': '『さ』Đi sau tính từ đuôi い（đổi đuôi いー＞さ）, biến tính từ đó thành danh từ. Thể hiện mức độ hoặc kích '
                 'thước của sự việc được nhắc đến trong câu. Sự/độ/cái…'},
 {'jlpt_level': 'N4',
  'pattern': 'さっき',
  'meaning_vi': 'Vừa nãy/lúc nãy...',
  'usage_notes': '『さっき』Mẫu câu này được dùng khi muốn diễn tả một hành động, sự việc nào đó vừa mới kết thúc, hoàn '
                 'thành trước thời điểm nói. Vừa nãy/lúc nãy…'},
 {'jlpt_level': 'N4',
  'pattern': 'さすが',
  'meaning_vi': 'Quả nhiên/quả là...',
  'usage_notes': '『さすが』Mẫu câu này được dùng khi muốn diễn tả ý một sự việc có kết quả đúng như suy nghĩ của người '
                 'nói. Quả nhiên/quả là…'},
 {'jlpt_level': 'N4',
  'pattern': 'し～し',
  'meaning_vi': 'Vừa...vừa',
  'usage_notes': '『し～し』Mẫu câu này được dùng để nối các mệnh đề hoặc câu có chung quan điểm. Ngoài ra còn thường dùng '
                 'để liệt kê lý do, nguyên nhân cho một hành động tiếp theo sau đó. Vừa…vừa…'},
 {'jlpt_level': 'N4',
  'pattern': '使役形',
  'meaning_vi': 'Thể sai khiến',
  'usage_notes': '『使役形』Động từ thể sai khiến biểu thị một trong hai nghĩa là “bắt buộc” hoặc “cho phép”. Nó được dùng '
                 'trong trường hợp khi mà quan hệ trên dưới rõ ràng, ví dụ như cấp trên-cấp dưới, bố mẹ-con cái…và '
                 'người trên bắt buộc hoặc cho phép người dưới làm một việc gì đó. Thể sai khiến'},
 {'jlpt_level': 'N4',
  'pattern': 'しか～ない',
  'meaning_vi': 'Chỉ...',
  'usage_notes': '『しか～ない』Luôn đi cùng với động từ ở thể phủ định. Nó nhấn mạnh phần đứng trước, giới hạn phần đó và '
                 'phủ định những nội dung khác còn lại. Chỉ…'},
 {'jlpt_level': 'N4',
  'pattern': '尊敬語',
  'meaning_vi': 'Tôn kính ngữ',
  'usage_notes': '『尊敬語』Là cách nói được dùng để biểu thị sự kính trọng của người nói đối với người nghe hoặc người '
                 'được nói tới, khi nói về hành vi hoặc trạng thái của người nghe hoặc người được nói tới. Tôn kính '
                 'ngữ'},
 {'jlpt_level': 'N4',
  'pattern': 'それで',
  'meaning_vi': 'Do đó/vì thế...',
  'usage_notes': '『それで』Là liên từ dùng để nối 2 vế lại với nhau. Phần đứng trước nó giải thích nguyên nhân hoặc lý do '
                 'của sự việc và phần đứng sau diễn tả diễn biến của sự việc. Do đó/vì thế…'},
 {'jlpt_level': 'N4',
  'pattern': 'それに',
  'meaning_vi': 'Hơn thế nữa...',
  'usage_notes': '『それに』Được dùng khi muốn bổ sung thêm một tình tiết hoặc điều gì đó vào tình huống hoặc điều đã nói '
                 'trước đó. Hơn thế nữa…'},
 {'jlpt_level': 'N4',
  'pattern': 'それは',
  'meaning_vi': 'Cái đó/chuyện đó/thế thì...',
  'usage_notes': '『それは』Mẫu câu này được dùng khi người nói muốn nhắc lại điều mà đối phương đã nói ngay trước đó, '
                 'nhưng do câu nói quá dài nên sử dụng それは để rút ngắn câu nói mà không cần phải nhắc lại y nguyên. '
                 'Cái đó/chuyện đó/thế thì…'},
 {'jlpt_level': 'N4',
  'pattern': 'すぎます',
  'meaning_vi': 'Quá...',
  'usage_notes': '『すぎます』Biểu thị sự vượt quá giới hạn cho phép của một hành vi hoặc một trạng thái. Chính vì thế, '
                 'thông thường mẫu câu được dùng để nói về những điều không tốt. Quá…'},
 {'jlpt_level': 'N4',
  'pattern': 'たぶん',
  'meaning_vi': 'Có lẽ...',
  'usage_notes': '『たぶん』Phó từ này biểu thị mức độ chắc chắn thấp hơn［きっと］, và thường được dùng kèm '
                 'với［でしょう］hoặc［～と思います］. Có lẽ…'},
 {'jlpt_level': 'N4',
  'pattern': 'たらいいですか',
  'meaning_vi': 'Nên/phải làm thế nào？',
  'usage_notes': '『たらいいですか』Mẫu câu này được dùng khi người nói muốn người nghe khuyên bảo hoặc hướng dẫn mình phải làm '
                 'hoặc nên làm gì đó trong một tình huống nào đó. Nên/phải làm thế nào？'},
 {'jlpt_level': 'N4',
  'pattern': 'てある',
  'meaning_vi': 'Có làm gì đó',
  'usage_notes': '『てある』Thể hiện trạng thái của chủ thể N, thường được dùng khi ai đó trong quá khứ đã tác động lên chủ '
                 'thể N thông qua việc thực hiện hành động V, kết quả của hành động đó vẫn đang được lưu giữ lại ở '
                 'hiện tại. Có làm gì đó…'},
 {'jlpt_level': 'N4',
  'pattern': 'て来ます',
  'meaning_vi': 'Đi đâu đó rồi về...',
  'usage_notes': '『て来ます』Diễn đạt ý nghĩa “đi đến một địa điểm nào đó để thực hiện một hành vi nào đó, rồi quay trở '
                 'về”. Đi đâu đó rồi về…'},
 {'jlpt_level': 'N4',
  'pattern': 'てみます',
  'meaning_vi': 'Thử làm...',
  'usage_notes': '『てみます』Mẫu câu này biểu thị ý muốn thử làm gì đó. Thử làm…'},
 {'jlpt_level': 'N4',
  'pattern': 'ておきます',
  'meaning_vi': 'Làm gì trước...',
  'usage_notes': '『ておきます』 1. Dùng để diễn tả việc hoàn thành xong một động tác hoặc hành vi cần thiết nào đó trước một '
                 'thời điểm nhất định. 2. Dùng để diễn tả việc hoàn thành xong một động tác cần thiết nào đó để chuẩn '
                 'bị cho lần sử dụng sau hoặc diễn tả một giải pháp tạm thời nào đó. 3. Dùng để diễn tả việc giữ nguy'},
 {'jlpt_level': 'N4',
  'pattern': 'てしまいます',
  'meaning_vi': 'Xong/lỡ làm...',
  'usage_notes': '『てしまいます』Dùng để diễn tả đã lỡ làm, đã hoàn thành, kết thúc việc gì đó. Bởi vì mẫu câu này nhấn mạnh '
                 'ý nghĩa “kết thúc, hoàn thành” nên luôn đi cùng với các phó từ như もう、ぜんぶ. 『てしまいます』\u3000Diễn tả sự '
                 'kết thúc, hoàn thành trong tương lai gần. 『てしまいました』Nhấn mạnh sự việc nào đó đã kết thúc, đã được '
                 'hoàn thà'},
 {'jlpt_level': 'N4',
  'pattern': 'てすみません',
  'meaning_vi': 'Xin lỗi...',
  'usage_notes': '『てすみません』Mẫu câu này được dùng khi muốn bày tỏ sự xin lỗi, hối lỗi về một việc nào đó. Xin lỗi…'},
 {'jlpt_level': 'N4',
  'pattern': 'てよかった',
  'meaning_vi': 'May quá/may mà đã...',
  'usage_notes': '『てよかった』Cấu trúc này được dùng khi muốn diễn tả cảm giác vui mừng, an tâm khi đã làm một điều gì đó. '
                 'Tuy「よかった」là tính từ ở dạng quá khứ, nhưng trong mẫu câu này nó lại diễn tả tâm trạng ở hiện '
                 'tại của người nói. May quá/may mà đã…'},
 {'jlpt_level': 'N4',
  'pattern': '丁寧語',
  'meaning_vi': 'Thể lịch sự',
  'usage_notes': '『丁寧語』Là cách nói lịch sự mà người nói dùng để biểu thị sự kính trọng của mình đối với người nghe. '
                 'Đây là cách nói thường được dùng nhất trong hội thoại thường ngày, và có thể dùng với “người nhà” và '
                 '“người ngoài”. Thể lịch sự'},
 {'jlpt_level': 'N4',
  'pattern': 'と言っていました',
  'meaning_vi': 'Đã nói là...',
  'usage_notes': '『と言っていました』Mẫu câu này được dùng khi muốn truyền đạt lại lời nhắn của người thứ 3. Đã nói là…'},
 {'jlpt_level': 'N4',
  'pattern': 'と思っています',
  'meaning_vi': 'Định làm',
  'usage_notes': '『と思っています』Mẫu câu này được dùng để bày tỏ ý định của người nói.『Động từ thể ý hướng ✙ と思っています』biểu '
                 'thị rằng ý định của người nói đã được hình thành từ trước lúc nói và hiện tại vẫn tiếp diễn. Có thể '
                 'được dùng để biểu thị ý định của người thứ 3. Định làm…'},
 {'jlpt_level': 'N4',
  'pattern': 'と伝えていただけませんか',
  'meaning_vi': 'Có thể...được không？',
  'usage_notes': '『と伝えていただけませんか』Mẫu câu này được dùng khi muốn nhờ truyền đạt lại lời nhắn của ai đó một cách lịch sự. '
                 'Đặc biệt mẫu câu này được dùng nhiều trong kinh doanh như điện thoại, email… Có thể…được không？'},
 {'jlpt_level': 'N4',
  'pattern': '途中で',
  'meaning_vi': 'Trên đường/giữa chừng...',
  'usage_notes': '『途中で』Diễn tả ý “giữa chừng” khi một hành động đang xảy ra thì có một hành động khác chen ngang hoặc '
                 'xen vào. Trên đường/giữa chừng…'},
 {'jlpt_level': 'N4',
  'pattern': 'という意味です',
  'meaning_vi': 'Nghĩa là...',
  'usage_notes': '『という意味です』Mẫu câu này dùng để giải thích ý nghĩa của một từ hoặc một câu nào đó. Nghĩa là…'},
 {'jlpt_level': 'N4',
  'pattern': 'とか～とか',
  'meaning_vi': 'Như là/hoặc là...',
  'usage_notes': '『とか～とか』Mẫu câu này tương tự như cấu trúc『～や』, được dùng để nêu ra các ví dụ. Tuy nhiên so với『～や』thì '
                 'cấu trúc này được dùng trong hội thoại nhiều hơn, ngoài ra cấu trúc『とか～とか』này còn có thể được đặt '
                 'sau danh từ ở cuối câu. Như là/hoặc là…'},
 {'jlpt_level': 'N4',
  'pattern': 'ところです',
  'meaning_vi': 'Vừa mới/vừa xong...',
  'usage_notes': '『ところです』Mẫu câu này được dùng để biểu thị và nhấn mạnh rằng thời điểm hiện tại có vị trí như thế nào '
                 'trong quá trình tiến triển của một hành vi hay một sự việc nào đó. 『Vるところです』: Biểu thị một việc gì '
                 'đó sắp bắt đầu. Thường đi cùng với これから、ちょうど、今から… 『Vているところです』: Biểu thị một việc gì đó đang diễn '
                 'ra.'},
 {'jlpt_level': 'N4',
  'pattern': 'とおりに',
  'meaning_vi': 'Làm theo/như/đúng như...',
  'usage_notes': '『とおりに』Dùng để yêu cầu người nghe hãy làm một việc gì đó theo đúng như đã nghe, nhìn, đọc hoặc học… '
                 'Biểu thị một động tác nào đó được thực hiện theo đúng nội dung được biểu thị trong danh từ. Làm '
                 'theo/như/đúng như…'},
 {'jlpt_level': 'N4',
  'pattern': 'つもりです',
  'meaning_vi': 'Sẽ/định',
  'usage_notes': '『つもりです』Diễn đạt ý định sẽ làm gì đó của người nói, dự định này được suy nghĩ từ trước đó tới bây giờ '
                 'chứ không phải là ý định bộc phát xảy ra trong lúc nói. Sẽ/định…'},
 {'jlpt_level': 'N4',
  'pattern': '続ける',
  'meaning_vi': 'Tiếp tục...',
  'usage_notes': '『続ける』Mẫu câu này được dùng khi muốn nhấn mạnh ý “không dừng lại” của một hành động nào đó. Diễn tả '
                 'từ khi bắt đầu hành động là cứ liên tục làm mà không hề dừng lại. Tiếp tục…'},
 {'jlpt_level': 'N4',
  'pattern': '受身形',
  'meaning_vi': 'Thể bị động',
  'usage_notes': '『受身形』Mẫu câu này được sử dụng khi chủ thể bị ai đó, vật gì đó tác động đến bằng hành động V. Khi nói '
                 'về chủ thể gây ra hành động thì chúng ta thêm に vào trước danh từ. Bị (ai đó làm gì đó)…'},
 {'jlpt_level': 'N4',
  'pattern': 'やすいです',
  'meaning_vi': 'Dễ...',
  'usage_notes': '『やすいです』Dùng để biểu thị việc làm một việc gì đó dễ dàng. Ngoài ra còn dùng để biểu thị tính chất của '
                 'chủ thể (người hoặc vật) là dễ thay đổi, hoặc biểu thị một việc gì đó dễ xảy ra. 『～やすい』cách chia '
                 'giống tính từ đuôi い. Dễ…'},
 {'jlpt_level': 'N4',
  'pattern': 'やっと',
  'meaning_vi': 'Cuối cùng thì...',
  'usage_notes': '『やっと』Mẫu câu này được dùng khi muốn diễn tả ý cuối cùng thì người nói đã thực hiện được những mong '
                 'muốn của mình sau khi trải qua những vất vả, khổ nhọc hoặc tốn nhiều thời gian. Thể hiện tâm trạng '
                 'thoải mái như trút được gánh nặng của người nói. Cuối cùng thì…'},
 {'jlpt_level': 'N4',
  'pattern': '予定です',
  'meaning_vi': 'Dự định/kế hoạch',
  'usage_notes': '『 予定 です』Diễn tả một dự định, lịch trình hay kế hoạch đã được quyết định, không phải là ý định đơn '
                 'thuần của người nói, không dùng với các việc xảy ra hàng ngày. Dự định/kế hoạch…'},
 {'jlpt_level': 'N4',
  'pattern': 'ようです',
  'meaning_vi': 'Hình như/có lẽ...',
  'usage_notes': '『ようです』Là cách nói biểu thị sự suy đoán mang tính chủ quan dựa trên thông tin mà người nói nhận được '
                 'từ giác quan của mình. Đôi khi phó từ［どうも］,với nghĩa là không rõ nội dung mà mình nói là sự thật hay '
                 'không, được dùng kèm trong mẫu câu này. Hình như/có lẽ…'},
 {'jlpt_level': 'N4',
  'pattern': '全然～ない',
  'meaning_vi': 'Hoàn toàn không...',
  'usage_notes': '『全然～ない』Mẫu câu này được dùng để nhấn mạnh ý phủ định, diễn tả một sự việc nào đó hoàn toàn không…, '
                 'chẳng chút nào… Hoàn toàn không…'},
 {'jlpt_level': 'N4',
  'pattern': 'づらい',
  'meaning_vi': 'Khó làm...',
  'usage_notes': '『づらい』Mẫu câu này dùng để diễn tả ý làm việc gì đó thật khó. Sử dụng trong trường hợp cảm giác sự khó '
                 'khăn thiên về tâm lý. Mẫu câu này tương tự như『にくい』nhưng 『にくい』nói đến sự khó khăn về năng lực, kỹ '
                 'năng. Còn『づらい』nói đến khó khăn về cảm xúc, tâm trạng. Khó làm…'},
 {'jlpt_level': 'N3',
  'pattern': '上げる',
  'meaning_vi': 'Làm...xong',
  'usage_notes': '『上げる』Mẫu câu này dùng để nói đến việc đã hoàn thành hoàn toàn, kết thúc một công việc. Và hành động '
                 'này phải làm liên tục, kéo dài trong một khoảng thời gian nhất định. Làm…xong…'},
 {'jlpt_level': 'N3',
  'pattern': '合う',
  'meaning_vi': 'Làm điều gì đó cùng nhau...',
  'usage_notes': '『合う』Mẫu câu này được dùng để thể hiện rằng hành động này đang được thực hiện cùng với người khác. '
                 'Động từ 合う luôn được nối ở cuối động từ khác. Làm điều gì đó cùng nhau…'},
 {'jlpt_level': 'N3',
  'pattern': 'ばよかった',
  'meaning_vi': 'Giá mà...thì tốt rồi',
  'usage_notes': '『ばよかった』Dùng để thể hiện sự tiếc nuối của người nói về một việc đã làm hoặc đã không làm trong quá '
                 'khứ. Giá mà…thì tốt rồi'},
 {'jlpt_level': 'N3',
  'pattern': 'ば～のに',
  'meaning_vi': 'Thế mà/giá mà',
  'usage_notes': '『ば～のに』Dùng thể hiện ý tiếc nuối về sự việc đã xảy ra không như mong muốn của bản thân. Thế mà/giá '
                 'mà…'},
 {'jlpt_level': 'N3',
  'pattern': 'ばかりか～も',
  'meaning_vi': 'Không chỉ có...mà còn',
  'usage_notes': '『ばかりか～も』Dùng khi thể hiện sự việc, sự vật có thêm một đặc điểm (không tốt) ngoài đặc điểm đã '
                 'biết.Thể hiện sự khó chịu, thất vọng, không hài lòng… Không chỉ có…mà còn…'},
 {'jlpt_level': 'N3',
  'pattern': 'べきだ',
  'meaning_vi': 'Phải/nên làm gì',
  'usage_notes': '『べきだ』Mẫu câu này được dùng trong trường hợp người nói phải (mang ý bắt buộc) thực hiện hoặc không '
                 'thực hiện một hành động nào đó. Mẫu câu này được sử dụng trong cả văn viết và hội thoại thường ngày. '
                 'Phải/nên làm gì…'},
 {'jlpt_level': 'N3',
  'pattern': '別に～ない',
  'meaning_vi': 'không thực sự/ không hẳn....',
  'usage_notes': '『別に～ない』Mẫu câu này được dùng để diễn tả một sự việc nào đó rất bình thường, không có gì đặc biệt hay '
                 'không quan trọng lắm đối với người nói. Cấu trúc này tương tự với 特に～ない. không thực sự…/ không đặc '
                 'biệt…/ không hẳn….'},
 {'jlpt_level': 'N3',
  'pattern': 'ぶりに',
  'meaning_vi': 'sau (mới lại)...',
  'usage_notes': '『ぶりに』Mẫu câu này đi sau danh từ chỉ thời gian, diễn đạt ý “đã làm việc gì đó mà lâu lắm rồi không '
                 'làm”, đôi khi danh từ chỉ thời gain ở đây là rất ngắn nhưng người nói lại cảm thấy dài. sau (mới '
                 'lại)…/ lần đầu tiên trong (khoảng thời gian)…'},
 {'jlpt_level': 'N3',
  'pattern': 'ちゃった',
  'meaning_vi': 'Làm gì đó mất rồi',
  'usage_notes': '『ちゃった』Đây là cách nói ngắn gọn của Vてしまう , diễn tả ý nghĩa : Đã hoàn thành xong một việc gì đó ; '
                 'đang làm giở một việc gì đó ;  lỡ, tiếc nuối về sự việc đã qua. Làm gì đó mất rồi/luôn rồi…'},
 {'jlpt_level': 'N3',
  'pattern': 'だけでなく',
  'meaning_vi': 'không chỉ...mà còn/ không những...mà còn...',
  'usage_notes': '『だけでなく』Mẫu câu này được dùng để thể hiện ý “không chỉ A mà B cũng…” hoặc “cả A và B đều…”, thường đi '
                 'cùng với も. không chỉ…mà còn/ không những…mà còn…'},
 {'jlpt_level': 'N3',
  'pattern': 'だけしか',
  'meaning_vi': 'Chỉ ... mà thôi',
  'usage_notes': '『だけしか』Dùng để nhấn mạnh ý chỉ có ít hoặc ngoài ra không có cái khác. Chỉ N mà thôi…'},
 {'jlpt_level': 'N3',
  'pattern': 'だけど',
  'meaning_vi': 'Nhưng mà',
  'usage_notes': '『だけど』Mẫu câu này được dùng khi muốn thể hiện ý vế phía sau có nội dung ngược lại với những gì được '
                 'dự đoán từ nội dung của vế phía trước. Hiểu 1 cách đơn giản là 2 vế có ý nghĩa trái ngược, tương '
                 'phản nhau. Mẫu câu này tương tự với けれど、しかし. Nhưng mà…'},
 {'jlpt_level': 'N3',
  'pattern': 'ですから',
  'meaning_vi': 'Vì vậy',
  'usage_notes': '『ですから』Dùng khi nêu kết quả, hệ quả của câu trước. Câu đi liền trước thường là nêu lý do, phán đoán, '
                 'kết quả đương nhiên. Vì vậy …'},
 {'jlpt_level': 'N3',
  'pattern': 'どんなに～ても',
  'meaning_vi': 'Cho dù có như thế nào/cho dù là bao nhiêu đi nữa',
  'usage_notes': '『どんなに～ても』Dùng khi muốn cường điệu hóa sự việc, nhấn mạnh sự việc không thể/ có thể ở mức độ cao.'},
 {'jlpt_level': 'N3',
  'pattern': 'どうしても',
  'meaning_vi': 'bằng bất cứ giá nào, dù thế nào đi chăng nữa',
  'usage_notes': '『どうしても』Mẫu câu này được dùng để biểu đạt ý “người nói sẵn sàng làm việc gì đó để đạt được mục đích, '
                 'mong muốn”. Đây là cách nói thể hiện quyết tâm, tinh thần vượt khó của người nói. Nếu vế phía sau '
                 'どうしても là động từ ở thể phủ định thì diễn tả ý người nói đã cố gắng làm gì đó nhưng không thể hoàn '
                 'thàn'},
 {'jlpt_level': 'N3',
  'pattern': 'ふりをする',
  'meaning_vi': 'Giả vờ làm gì/Tỏ ra như thể là...',
  'usage_notes': '『ふりをする』Diễn tả mặc dù thực tế không phải như vậy nhưng thái độ,hành động tỏ ra như vậy Giả vờ làm '
                 'gì…/Tỏ ra như thể là…'},
 {'jlpt_level': 'N3',
  'pattern': 'ふと',
  'meaning_vi': 'Đột nhiên/bất ngờ/chợt',
  'usage_notes': '『ふと』Mẫu câu này diễn tả ý “đột ngột, bất ngờ, chợt…” làm một việc nào đó do ngẫu hứng, đột ngột chứ '
                 'không hề có kế hoạch hay mục đích bất kể nào trước đó. Đột nhiên/bất ngờ/chợt…'},
 {'jlpt_level': 'N3',
  'pattern': 'がる',
  'meaning_vi': 'Ý muốn(của người khác)',
  'usage_notes': '『がる』Dùng khi muốn nhắc đến, miêu tả, diễn đạt lại cảm xúc, ý hướng của người khác, không phải của '
                 'bản thân. Ý muốn(của người khác)'},
 {'jlpt_level': 'N3',
  'pattern': 'ごらん',
  'meaning_vi': 'Hãy làm/thử xem...',
  'usage_notes': '『ごらん』Được dùng trong trường hợp người nói đưa ra yêu cầu, đề nghị làm việc gì đó đối với người ít '
                 'tuổi, cấp dưới hay gia đình, bạn bè thân thiết. Hãy làm/thử xem…'},
 {'jlpt_level': 'N3',
  'pattern': 'ごとに',
  'meaning_vi': 'mỗi/cứ mỗi/cứ...lại...',
  'usage_notes': '『ごとに』Mẫu câu này được dùng để diễn tả ý “cứ mỗi lần…lại…”, hoặc nói về một sự việc nào đó cứ lặp đi '
                 'lặp lại theo quy luật. mỗi/cứ mỗi/cứ…lại…'},
 {'jlpt_level': 'N3',
  'pattern': 'はずだ',
  'meaning_vi': 'Chắc chắn là…',
  'usage_notes': '『はずだ』Là cấu trúc nói về sự đánh giá, nhận định của người nói, cho rằng sự vật, sự việc đấy là đương '
                 'nhiên, và kết luận đấy dựa trên một căn cứ nào đó có mức độ chính xác cao. Chắc chắn là…'},
 {'jlpt_level': 'N3',
  'pattern': 'ほど',
  'meaning_vi': 'Thường...(hơn)',
  'usage_notes': '『ほど』Dùng để nói đến một phía, một bên nào đó thì sẽ có đặc điểm hơn/kém hơn như thế nào. Mang tính '
                 'chất so sánh. Thường…(hơn)'},
 {'jlpt_level': 'N3',
  'pattern': '一度に',
  'meaning_vi': 'Cùng một lúc/tất cả trong một...',
  'usage_notes': '『一度に』Mẫu câu này diễn tả ý làm việc gì đó cùng một lúc, làm tất cả cùng một lúc. Nhấn mạnh số lượng '
                 'đồ vật, việc làm được nhắc đến trong câu. Cùng một lúc/tất cả trong một…'},
 {'jlpt_level': 'N3',
  'pattern': 'いくら～ても',
  'meaning_vi': 'bất kể thế nào/dù thế nào đi chăng nữa...',
  'usage_notes': '『いくら～ても』Mẫu câu này được sử dụng nhiều khi muốn nhấn mạnh điều kiện, mức độ của vế phía trước nhưng '
                 'kết quả, trạng thái, hành động của vế phía sau cũng không thay đổi hoặc không bị ảnh hưởng gì. Bất '
                 'kể thế nào/dù thế nào đi chăng nữa…'},
 {'jlpt_level': 'N3',
  'pattern': '一体',
  'meaning_vi': 'Rốt cuộc/ không biết là/ vậy thì',
  'usage_notes': '『一体』Mẫu câu này được sử dụng nhiều trong câu nghi vấn, thể hiện thái độ không chắc chắn, không rõ '
                 'của người nói về sự việc nào đó. Rốt cuộc/ không biết là/ vậy thì…'},
 {'jlpt_level': 'N3',
  'pattern': 'か何か',
  'meaning_vi': 'Hay gì đó',
  'usage_notes': '『か何か』Mẫu câu này dùng khi người nói không thể chỉ rõ việc đó là gì, chỉ biết rằng đó là việc giống '
                 'như vậy, đôi khi là gợi ý sự lựa chọn cho người nghe. Hay gì đó…'},
 {'jlpt_level': 'N3',
  'pattern': 'かける',
  'meaning_vi': 'Chưa xong/dở dang',
  'usage_notes': '『かける』Diễn tả hành động còn chưa kết thúc ,vẫn đang trong quá trình thực hiện, chưa hoàn thành. Hàng '
                 'động dở dang có thể là có chủ ý hoặc là không có chủ ý. Chưa xong/dở dang…'},
 {'jlpt_level': 'N3',
  'pattern': 'かなあ',
  'meaning_vi': 'Hay sao/mong sao/có...không đây',
  'usage_notes': '『かなあ』Dùng trong trường hợp thể hiện sự hi vọng hay sự nghi vấn của bản thân về một vấn đề nào đó. Đa '
                 'phần có hàm ý sự lo lắng, băn khoăn về sự việc xảy ra. Hay sao/mong sao/có…không đây'},
 {'jlpt_level': 'N3',
  'pattern': '必ずしも～とは限らない',
  'meaning_vi': 'Không nhất thiết  là...',
  'usage_notes': '『必ずしも～とは限らない』Thường dùng trong trường hợp phủ định một mệnh đề, tình huống nào đó không phải áp dụng '
                 'cho toàn bộ, không phải dùng cho tất cả các trường hợp. Không nhất thiết là/không chắc chắn là…'},
 {'jlpt_level': 'N3',
  'pattern': 'から～にかけて',
  'meaning_vi': 'Từ...đến',
  'usage_notes': '『から～にかけて』Dùng trong trường hợp miêu tả khoảng thời gian, không gian mà điểm bắt đầu và kết thúc '
                 'không xác định chính xác. Diễn tả ý “suốt trong khoảng giữa hai địa điểm hoặc thời điểm đó…” có sự '
                 'việc gì đó xảy ra. Từ…đến…'},
 {'jlpt_level': 'N3',
  'pattern': '代わりに',
  'meaning_vi': 'Thay vì/đổi lại/thay cho',
  'usage_notes': '『代わりに』Sử dụng để diễn tả tuy có những điều tốt nhưng bù lại cũng có những điều không tốt hoặc ngược '
                 'lại.Thể hiện mặt tích cực và tiêu cực của sự vật,vấn đề. Thay vì/đổi lại/thay cho…'},
 {'jlpt_level': 'N3',
  'pattern': '結局',
  'meaning_vi': 'Sau tất cả/ cuối cùng',
  'usage_notes': '『結局』Mẫu câu này được dùng để diễn tả ý kết luận, kết quả cuối cùng của sự việc. Thường dùng để nói '
                 'lên những kết luận, kết quả mà  ý chí của con người không đạt tới được, mặc dù đã nỗ lực hay mong '
                 'đợi. Cấu trúc này mang sắc thái phủ định hoặc tiêu cực nên ít sử dụng cho những việc tích cực. Sau '
                 'tất'},
 {'jlpt_level': 'N3',
  'pattern': '決して～ない',
  'meaning_vi': 'Nhất định không/tuyệt đối không',
  'usage_notes': '『決して～ない』Dùng khi muốn thể hiện quyết tâm không thực hiện một hành động nào đó. Nhất định không/tuyệt '
                 'đối không…'},
 {'jlpt_level': 'N3',
  'pattern': 'きり',
  'meaning_vi': 'Chỉ có/có',
  'usage_notes': '『きり』Dùng để nhấn mạnh số lượng ít. Chỉ có/có…'},
 {'jlpt_level': 'N3',
  'pattern': '切る / 切れる / 切れない',
  'meaning_vi': 'Hết/không hết',
  'usage_notes': '『切る』Hoàn thành việc gì đó (một cách trọn vẹn,triệt để) 『切れる』Có thể làm xong việc gì đấy từ đầu đến '
                 'cuối 『切れない』Không thể xong,không thể hoàn thành việc gì đó (do quá nhiều,quá sức…) Hết/không hết…'},
 {'jlpt_level': 'N3',
  'pattern': 'っけ',
  'meaning_vi': 'Có phải...đúng không/có phải là',
  'usage_notes': '『っけ』Dùng nhiều trong hội thoại, đặt ở cuối câu để xác nhận lại những điều được nghe hoặc những gì mà '
                 'người nói chưa nhớ rõ và muốn hỏi lại. Có phải…đúng không/có phải là…'},
 {'jlpt_level': 'N3',
  'pattern': '込む',
  'meaning_vi': '(Nhét) vào/ (chất) lên',
  'usage_notes': '『込む』Đi sau tha động từ diễn tả ý nghĩa cho vào trong một cái gì đó, vào một nơi nào đó. Ngoài ra còn '
                 'dùng để tạo ra một động từ mang ý nghĩa “làm gì một cách triệt để, đầy đủ, làm một việc gì đó trong '
                 'một thời gian dài…”. Ý nghĩa 1: Để di chuyển một cái gì đó bên trong (ví dụ 1-5). Ý nghĩa 2: Để làm'},
 {'jlpt_level': 'N3',
  'pattern': 'こそ',
  'meaning_vi': 'Chính là.../nhất định là',
  'usage_notes': '『こそ』Đi sau N chỉ sự vật,sự việc nào đó,nhằm nhấn mạnh nó. Chính là…/nhất định là…'},
 {'jlpt_level': 'N3',
  'pattern': 'こと',
  'meaning_vi': 'Về việc',
  'usage_notes': '『こと』Dùng khi nói đến một chủ đề có liên quan đến hành động, sự việc nào đó. Thường dùng với ý nghĩa '
                 'lịch sự, trang trọng. Về việc…'},
 {'jlpt_level': 'N3',
  'pattern': 'ことだ',
  'meaning_vi': 'Nên/không nên',
  'usage_notes': '『ことだ』 Dùng khi khuyên bảo người khác rằng việc đó quan trọng, hoặc gợi ý nên hay không nên làm gì '
                 'đó. Nên/không nên…'},
 {'jlpt_level': 'N3',
  'pattern': 'ことになる',
  'meaning_vi': 'Sẽ/được quy định là',
  'usage_notes': '『ことになる』Diễn tả những kế hoạch không phải do bản thân quyết định. Thường là nhấn mạnh kết quả của sự '
                 'việc chứ không muốn làm rõ chủ thể đưa ra quyết định đó ( khác với ことにする ). Sẽ/được quy định là..'},
 {'jlpt_level': 'N3',
  'pattern': 'ことにする',
  'meaning_vi': 'Cố gắng/quyết định(làm gì)',
  'usage_notes': '『ことにする』Dùng khi thể hiện ý chủ động của chủ thể trong việc thực hiện hành động là cố gắng, quyết '
                 'định việc gì. Cố gắng/quyết định(làm gì)…'},
 {'jlpt_level': 'N3',
  'pattern': 'ことはない',
  'meaning_vi': 'Không cần phải',
  'usage_notes': '『ことはない』Dùng trong trường hợp muốn nói với đối phương không nhất thiết phải thực hiện một số hành '
                 'động nào đó. Dù không thực hiện hành động đó vẫn chấp nhận được. Không cần phải..'},
 {'jlpt_level': 'N3',
  'pattern': 'ことは～が',
  'meaning_vi': 'Thì...nhưng mà',
  'usage_notes': '『ことは～が』Dùng trong trường hợp muốn giải thích, bày tỏ sự thật thấp hơn, không đến mức độ như đối '
                 'phương nghĩ. Thì…nhưng mà…'},
 {'jlpt_level': 'N3',
  'pattern': 'くらい',
  'meaning_vi': 'Đến cỡ/đến mức/cỡ',
  'usage_notes': '『くらい』Dùng để nói đến mức độ, quy mô dùng so sánh với sự vật, sự việc. Đến cỡ/đến mức/cỡ…'},
 {'jlpt_level': 'N3',
  'pattern': 'くらい～はない',
  'meaning_vi': 'Cỡ như...thì không',
  'usage_notes': '『くらい～はない』Dùng trong trường hợp đề cao mức độ của sự vật, sự việc, con người. Mang ý khẳng định ngoài '
                 'sự vật, sự việc, con người đó thì không có gì tương đương để thay thế. Cỡ như…thì không'},
 {'jlpt_level': 'N3',
  'pattern': 'くれと',
  'meaning_vi': 'Được nói/bị nói/bị nhắc nhở',
  'usage_notes': '『くれと』Mẫu câu này dùng trong trường hợp được/bị ai đó bảo, nhờ vả, nhắc nhở làm hoặc không làm gì. '
                 '『くれと』Thường dùng trong trường hợp thân mật, không cứng nhắc như cấu trúc『なと』 Được nói/bị nói/bị nhắc '
                 'nhở…'},
 {'jlpt_level': 'N3',
  'pattern': 'くせに',
  'meaning_vi': 'Dù.../mà.../lại còn',
  'usage_notes': '『くせに』Diễn tả tâm trạng tức giận,quở trách,khinh miệt của người nói đối với người/vật được nói đến. '
                 'It dùng khi nói trang trọng. Dù…/mà…/lại còn…'},
 {'jlpt_level': 'N3',
  'pattern': 'まま',
  'meaning_vi': 'Cứ để nguyên/giữ nguyên',
  'usage_notes': '『まま』Diễn tả tình trạng giữ nguyên không thay đổi. Cứ để nguyên/giữ nguyên…'},
 {'jlpt_level': 'N3',
  'pattern': 'まるで～よう',
  'meaning_vi': 'Cứ như là/giống như là',
  'usage_notes': '『まるで～よう』Dùng trong trường hợp muốn so sánh một sự việc, hành động ở mức cao, tương đương với điều mà '
                 'người khác không thể hình dung ra nổi, khó tin. Cứ như là/giống như là…'},
 {'jlpt_level': 'N3',
  'pattern': 'まさか',
  'meaning_vi': 'Không thể nào/ lẽ nào/ làm gì có chuyện',
  'usage_notes': '『まさか』Luôn đi cùng với mệnh đề phủ định, dùng để diễn tả ý chuyện như vậy không thể xảy ra trên '
                 'thực tế, việc đó khó xảy ra hoặc khó có thể thực hiện được. Ngoài ra còn dùng để diễn tả sự '
                 'nghi ngờ của người nói về sự việc. Không thể nào/ lẽ nào/ làm gì có chuyện…'},
 {'jlpt_level': 'N3',
  'pattern': 'ますように',
  'meaning_vi': 'Mong sao',
  'usage_notes': '『ますように』Thể hiện nguyện vọng thiết tha của người nói. Mong sao…'},
 {'jlpt_level': 'N3',
  'pattern': 'まったく～ない',
  'meaning_vi': 'Hoàn toàn không',
  'usage_notes': '『まったく～ない』Dùng khi khẳng định sự vật, sự việc hoàn toàn không có, không thể xảy ra. Hoàn toàn '
                 'không/chẳng…tí nào…'},
 {'jlpt_level': 'N3',
  'pattern': 'めったにない',
  'meaning_vi': 'Hiếm khi',
  'usage_notes': '『めったにない』Thường dùng trong trường hợp số lượng của sự vật, sự việc rất ít, hầu như hiếm khi có được, '
                 'xảy ra. Hiếm khi…'},
 {'jlpt_level': 'N3',
  'pattern': 'み',
  'meaning_vi': 'Điểm/sự(danh từ)',
  'usage_notes': '『み』Được thêm vào sau tính từ để tạo thành danh từ chỉ tình trạng hay tính chất. Hậu tố『み』chỉ có thể '
                 'thêm vào vào một số tính từ nhất định như: 悲しい、楽しい、弱い、苦しい… Nhiều tính từ có thể được danh từ hóa '
                 'bằng cách thêm cả hậu tố『さ』và hậu tố『み』nhưng về ý nghĩa có chút khác nhau. Hậu tố『さ』nhấn mạnh mức độ '
                 'cò'},
 {'jlpt_level': 'N3',
  'pattern': 'みたい',
  'meaning_vi': 'Giống như là.../có vẻ như là.../giống như',
  'usage_notes': '『みたい』Thể hiện sự suy đoán của người nói;so sánh những người/vật có tính chất tương tự hoặc là đưa ra '
                 'ví dụ tiêu biểu để so sánh. Giống như là…/có vẻ như là…/giống như…'},
 {'jlpt_level': 'N3',
  'pattern': 'ものだ',
  'meaning_vi': 'Đã thường làm gì',
  'usage_notes': '『ものだ』Dùng để nhắc đến những việc đã xảy ra trong quá khứ (không kéo dài đến hiện tại), miêu tả những '
                 'thói quen, hành động thường xuyên xảy ra. Nhấn mạnh về những kỷ niệm, hồi ức. Đã thường làm gì…'},
 {'jlpt_level': 'N3',
  'pattern': 'もし～たなら',
  'meaning_vi': 'Giả sử là...thì',
  'usage_notes': '『もし～たなら』Dùng khi muốn đưa ra giả thuyết về một sự việc không có thật và hệ quả của sự việc không có '
                 'thật đó. Giả sử là…thì…'},
 {'jlpt_level': 'N3',
  'pattern': 'もし～としても',
  'meaning_vi': 'Giả sử là...thì cũng',
  'usage_notes': '『もし～としても』Dùng khi nói đến giả định mang tính khả thi thấp. としたって được dùng nhiều trong kaiwa, hội '
                 'thoại hàng ngày. Giả sử…thì cũng…'},
 {'jlpt_level': 'N3',
  'pattern': 'もしかすると～かもしれない',
  'meaning_vi': 'Có lẽ là/có khả năng là',
  'usage_notes': '『もしかすると～かもしれない』Dùng khi miêu tả sự suy đoán của người nói và sự suy đoán này thường dựa trên cảm '
                 'tính. Có lẽ là/có khả năng là…'},
 {'jlpt_level': 'N3',
  'pattern': 'もしも～なら',
  'meaning_vi': 'Giả sử/nếu...thì/thì cũng',
  'usage_notes': '『もしも～なら』Dùng trong trường hợp đưa ra điều kiện giả định. Giả sử/nếu…thì/thì cũng…'},
 {'jlpt_level': 'N3',
  'pattern': 'むしろ',
  'meaning_vi': 'Hơn là/ thà là...còn hơn',
  'usage_notes': '『むしろ』Cấu trúc này thường đi với dạng A(より)むしろB, diễn tả ý B có mức độ cao hơn A. Cách nói này không '
                 'chỉ đơn thuần là so sánh 2 vế với nhau mà còn biểu đạt nhận định của người nói rằng “nếu phải chọn '
                 'một trong hai thì có lẽ cái sau sẽ tốt hơn”. Hơn là/ thà là…còn hơn…'},
 {'jlpt_level': 'N3',
  'pattern': 'んだもん',
  'meaning_vi': 'Thì là vì',
  'usage_notes': '『んだもん』Dùng để giải thích lý do kèm theo tâm trạng không vui vẻ, khó chịu, thất vọng. Thường dùng '
                 'trong văn nói thân mật, thông dụng. Thì là vì…'},
 {'jlpt_level': 'N3',
  'pattern': 'んだって',
  'meaning_vi': 'Nghe nói là',
  'usage_notes': '『んだって』Dùng khi muốn tường thuật lại sự việc nghe được, trích dẫn lời của ai đó. Thường dùng trong '
                 'giao tiếp, hội thoại hàng ngày. Nghe nói là…'},
 {'jlpt_level': 'N3',
  'pattern': 'ないことはない',
  'meaning_vi': 'Không phải là không',
  'usage_notes': '『ないことはない』Dùng trong trường hợp muốn nói rằng không phải bản thân phủ định sự việc, sự vật mà muốn '
                 'bày tỏ lý do, mức độ thấp hơn so với phủ định. Không phải là không…'},
 {'jlpt_level': 'N3',
  'pattern': 'なんか',
  'meaning_vi': 'Mấy thứ như/mấy chuyện như',
  'usage_notes': '『なんか』Dùng khi muốn đánh giá thấp sự việc, sự vật nào đó. Hoặc là người nói muốn nhấn mạnh sự phủ '
                 'định với sự việc, sự vật, theo sau thường là động từ mang ý phủ định Mấy thứ như/mấy chuyện như…'},
 {'jlpt_level': 'N3',
  'pattern': 'なと',
  'meaning_vi': 'Bị nói/bị nhắc nhở...là hãy làm gì đó',
  'usage_notes': '『なと』Dùng khi tường thuật lại một mệnh lệnh người khác giao cho mình. Bị nói/bị nhắc nhở…là hãy làm '
                 'gì đó…'},
 {'jlpt_level': 'N3',
  'pattern': 'なぜなら',
  'meaning_vi': 'Bởi vì',
  'usage_notes': '『なぜなら』Dùng để nêu lý do, nguyên nhân của một kết luận, quyết định được nêu ra trước đó. Nếu nói tại '
                 'sao thì là vì…/ Bởi vì…'},
 {'jlpt_level': 'N3',
  'pattern': 'に関して',
  'meaning_vi': 'Về/Liên quan đến',
  'usage_notes': '『に関して』Diễn tả ý liên quan tới cái gì đó, về cái gì đó, việc gì đó. Thường được sử dụng nhiều trong '
                 'điều tra, tìm hiểu hoặc nghiên cứu…Đây là cách nói trang trọng, kiểu cách hơn について. Về/Liên quan '
                 'đến…'},
 {'jlpt_level': 'N3',
  'pattern': 'に代わって',
  'meaning_vi': 'Thay cho/thay mặt',
  'usage_notes': '『に代わって』Sử dụng khi “làm việc khác,sử dụng cái khác…thay cho một người/một vật vốn có trách nhiệm '
                 'phải thực hiện. Thay cho/thay mặt/thay thế cho（ai đó）'},
 {'jlpt_level': 'N3',
  'pattern': 'に慣れる',
  'meaning_vi': 'Quen với một cái gì đó',
  'usage_notes': '『に 慣 れる』Cấu trúc này này diễn tả ý ” quen với một cái gì đó…”, dùng khi người nói đã ở trong hoàn '
                 'cảnh đó một thời gian dài hoặc đã có kinh nghiệm. Ngoài ra, mẫu câu này còn diễn tả ý một sự việc, '
                 'hoàn cảnh, trạng thái có khả năng chuyển sang một sự việc, hoàn cảnh, trạng thái khác. Quen với một '
                 'cái'},
 {'jlpt_level': 'N3',
  'pattern': 'において',
  'meaning_vi': 'Tại, ở, trong',
  'usage_notes': '『において』Mẫu câu chỉ địa điểm, thời gian diễn ra hành động. Đây là cách nói trang trọng, lịch sự. Tại, '
                 'ở, trong…'},
 {'jlpt_level': 'N3',
  'pattern': 'に対して',
  'meaning_vi': 'Đối với',
  'usage_notes': '『に対して』Dùng để diễn tả quan điểm hay đánh giá. Đối với…'},
 {'jlpt_level': 'N3',
  'pattern': 'にとって',
  'meaning_vi': 'Đối với',
  'usage_notes': '『にとって』Được sử dụng đi sau một cá nhân hoặc tổ chức để diễn tả ý “nếu nhìn từ lập trường của người đó '
                 'hoặc tổ chức đó thì…” Đối với…'},
 {'jlpt_level': 'N3',
  'pattern': 'について',
  'meaning_vi': 'Về',
  'usage_notes': '『について』Sử dụng để diễn tả ý nghĩa ” liên quan đến/về điều đó…” .Thường sử dụng trong văn nói. ” Về…”'},
 {'jlpt_level': 'N3',
  'pattern': 'によれば',
  'meaning_vi': 'Theo... / Dựa vào',
  'usage_notes': '『によれば』Diễn tả nguồn thông tin của một sự kiện nào đó. Theo… / Dựa vào….'},
 {'jlpt_level': 'N3',
  'pattern': 'に～れる',
  'meaning_vi': 'Bị(ai đó/ cái gì đó)',
  'usage_notes': '『に～れる』Thường dùng để nói đến những tình huống gặp khó khăn, khổ sở do một yếu tố nào đó. Động từ '
                 'được dùng ở thể bị động và chủ thể được thể hiện rõ trong câu văn(bị ai đó/ cái gì đó…làm…). Bị(ai '
                 'đó/ cái gì đó)…'},
 {'jlpt_level': 'N3',
  'pattern': 'に比べて',
  'meaning_vi': 'So với',
  'usage_notes': '『に比べて』”So với”…dùng trong mẫu câu so sánh'},
 {'jlpt_level': 'N3',
  'pattern': 'にしても',
  'meaning_vi': 'Cho dù',
  'usage_notes': '『にしても』Dùng để cường điệu hóa sự việc rằng dù ở mức độ thấp/cao hơn thì cũng không chấp nhận được. '
                 'Cho dù…'},
 {'jlpt_level': 'N3',
  'pattern': 'にしては',
  'meaning_vi': 'Vậy mà',
  'usage_notes': '『にしては』 Diễn tả 1 việc gì đó khác với suy nghĩ,tưởng tượng.Vế trước 『にしては』miêu tả vấn đề được nói đến '
                 ',nhưng vế sau (sự thật)lại ngược với suy nghĩ ,tưởng tượng của bạn. Vậy mà…'},
 {'jlpt_level': 'N3',
  'pattern': 'っぱなし',
  'meaning_vi': 'Để nguyên,giữ nguyên',
  'usage_notes': '『っぱなし』Dùng để thể hiện tình trạng của sự vật, sự việc được duy trì liên tục trong khi một hành động, '
                 'sự việc khác diễn ra. Hoặc chỉ đơn giản nói về việc giữ nguyên một tình trạng nào đó. Để nguyên,giữ '
                 'nguyên…'},
 {'jlpt_level': 'N3',
  'pattern': 'っぽい',
  'meaning_vi': 'Giống như là',
  'usage_notes': '『っぽい』 Giống như là (tính chất/vẻ ngoài giống),có cảm giác giống… Sự khác nhau giữa 『っぽい』và 『みたい』： '
                 '『っぽい』thường chỉ so sánh 2 người/vật có tính chất tương tự nhau,gần với nhau. 『みたい』so sánh cả 2 '
                 'người/vật không liên quan gì đến nhau.'},
 {'jlpt_level': 'N3',
  'pattern': 'らしい',
  'meaning_vi': 'Cảm thấy như là.../giống như là',
  'usage_notes': '『らしい』 Diễn tả sự so sánh với 1 vật/người đặc trưng nào đó（ tức là vật/người đó có những tính chất '
                 'riêng biệt mà vật mang ra so sánh làm cho mình có cảm giác gần giống như thế. Cảm thấy như là…/giống '
                 'như là…'},
 {'jlpt_level': 'N3',
  'pattern': 'れる',
  'meaning_vi': 'Bị/được(bị động)',
  'usage_notes': '『れる』Dùng để tường thuật lại một sự việc được thực hiện bởi một chủ thể khác(chủ thể bị ẩn). Hoặc nói '
                 'về những việc được biết đến rộng rãi. Động từ được dùng ở mẫu câu này là động từ ở thể bị động. '
                 'Bị/được(bị động)…'},
 {'jlpt_level': 'N3',
  'pattern': 'さえ',
  'meaning_vi': 'Ngay cả.../thậm chí',
  'usage_notes': '『さえ』Dùng để nhấn mạnh điều gì đó là dĩ nhiên. Ngay cả…/thậm chí…'},
 {'jlpt_level': 'N3',
  'pattern': '最中に',
  'meaning_vi': 'Đúng lúc đang,ngay giữa lúc đang',
  'usage_notes': '『最中に』” Đúng lúc đang,ngay giữa lúc đang…”thì có sự việc bất ngờ,ngoài dự đoán xảy ra'},
 {'jlpt_level': 'N3',
  'pattern': 'せいぜい',
  'meaning_vi': 'Tối đa/ nhiều lắm cũng chỉ',
  'usage_notes': '『せいぜい』Mẫu câu này được dùng để diễn tả ý “tối đa, nhiều lắm cũng chỉ…”, miêu tả một sự vật, sự việc '
                 'tối đa nhất cũng chỉ được như thế này; cố gắng làm cũng chỉ là… Tối đa/ hết mức/ nhiều lắm cũng '
                 'chỉ…'},
 {'jlpt_level': 'N3',
  'pattern': 'せてください',
  'meaning_vi': 'Có thể cho phép tôi ~ làm gì',
  'usage_notes': '『せてください』Dùng để xin phép đối phương cho mình làm việc gì đó. Có thể cho phép tôi ~ làm gì..'},
 {'jlpt_level': 'N3',
  'pattern': 'しばらく',
  'meaning_vi': 'Một lúc/ trong một thời gian',
  'usage_notes': '『しばらく』Mẫu câu này được dùng khi muốn diễn tả ý trong khoảng thời gian này, trong thời gian ngắn này '
                 'sẽ có sự việc gì đó xảy ra. Thời gian ngắn ở đây có thể tính bằng phút, giờ hoặc ngày tùy thuộc vào '
                 'cảm nhận của người nói. Một lúc/ trong một thời gian…'},
 {'jlpt_level': 'N3',
  'pattern': 'その結果',
  'meaning_vi': 'Kết qủa là',
  'usage_notes': '『その結果』Dùng trong trường hợp một sự việc đã xảy ra trong quá khứ là lý do dẫn đến kết quả của sự việc '
                 'tiếp theo. Được dùng làm từ để nối 2 câu lại với nhau. Kết qủa là…'},
 {'jlpt_level': 'N3',
  'pattern': 'そのために',
  'meaning_vi': 'Vì thế/do đó',
  'usage_notes': '『そのために』Dùng làm từ nối tiếp diễn lý do, mục tiêu được nêu ra trước đó để tiếp nối đến kết quả. Vì '
                 'thế/do đó…'},
 {'jlpt_level': 'N3',
  'pattern': 'その上',
  'meaning_vi': 'Thêm vào đó/hơn nữa',
  'usage_notes': '『その上』Thường dùng trong trường hợp muốn bổ sung một đặc điểm nữa của sự vật, sự việc, con người. '
                 'Thường dùng với hàm ý khen ngợi, nâng cao hơn nữa. Thêm vào đó/hơn nữa…'},
 {'jlpt_level': 'N3',
  'pattern': 'それと',
  'meaning_vi': 'Và/vẫn còn',
  'usage_notes': '『それと』Dùng khi muốn thêm, gia tăng số lượng của sự vật, sự việc, con người. Và/vẫn còn…'},
 {'jlpt_level': 'N3',
  'pattern': 'それとも',
  'meaning_vi': 'Hay là/hoặc là',
  'usage_notes': '『それとも』Dùng khi muốn liên kết 2 câu hỏi, nhằm đưa ra nhiều sự lựa chọn cho đối phương. Hay là/hoặc '
                 'là…'},
 {'jlpt_level': 'N3',
  'pattern': 'すでに',
  'meaning_vi': 'Đã...rồi',
  'usage_notes': '『すでに』Mẫu câu này diễn tả một hành động, một sự việc nào đó đã xảy ra trong quá khứ, mang nghĩa '
                 '“đã…rồi” và luôn đi cùng với động từ ở thể quá khứ. Ngoài ra, cấu trúc này còn diễn tả ý ở thời điểm '
                 'đó sự việc, hành động được nhắc đến đã ở trạng thái như vậy rồi. Đã…rồi'},
 {'jlpt_level': 'N3',
  'pattern': '少しも～ない',
  'meaning_vi': 'Một chút cũng không',
  'usage_notes': '『少しも～ない』Dùng để nhấn mạnh sự phủ định. Một chút cũng không/hoàn toàn không…'},
 {'jlpt_level': 'N3',
  'pattern': 'たところ',
  'meaning_vi': 'Sau khi thử làm',
  'usage_notes': '『たところ』Dùng trong trường hợp muốn nói đến sự ngạc nhiên, mức độ trầm trọng của vấn đề sau khi thử làm '
                 'gì đó. Sau khi thử làm…'},
 {'jlpt_level': 'N3',
  'pattern': 'たとたんに',
  'meaning_vi': 'Vừa mới(làm gì)thì...',
  'usage_notes': '『たとたんに』Dùng trong trường hợp một sự việc xảy ra ngay khi một hành động nào đó vừa được thực hiện. Vế '
                 'sau không dùng các mẫu câu nghĩa chủ động ( tha động từ ) hoặc dùng để sai khiến, bắt buộc. Vừa '
                 'mới(làm gì)thì…'},
 {'jlpt_level': 'N3',
  'pattern': 'たびに',
  'meaning_vi': 'Mỗi khi,mỗi lần',
  'usage_notes': '『たびに』Dùng trong trường hợp nhắc đến một sự việc thường xảy ra mỗi khi có một tình huống cụ thể nào '
                 'đó. Mỗi khi,mỗi lần…'},
 {'jlpt_level': 'N3',
  'pattern': '確かに',
  'meaning_vi': 'Chắc chắn/Không sai/chính xác là như vậy',
  'usage_notes': '『 確 かに』Cấu trúc này được dùng khi người nói muốn tán đồng, thừa nhận điều mà đối phương nhắc đến là '
                 'đúng, chính xác. Sự khác nhau giữa 確かに và 確か: 確か: Hình như, hình như là (khi nhớ không rõ lắm về một '
                 'điều gì đó, hơi mơ hồ). 確かに: Không sai, chính xác là như vậy, chắc chắn. Chắc chắn/Không sai/chính'},
 {'jlpt_level': 'N3',
  'pattern': 'たて',
  'meaning_vi': 'Mới...xong',
  'usage_notes': '『たて』Là cách diễn tả ” tình trạng vừa mới thực hiện,làm xong…” hoặc dùng trong trường hợp cái gì đấy '
                 'vừa mới xảy ra và vẫn còn nhìn thấy. Mới…xong'},
 {'jlpt_level': 'N3',
  'pattern': 'たとえ～ても',
  'meaning_vi': 'Giả sử/thậm chí là...thì cũng',
  'usage_notes': '『たとえ～ても』Dùng khi muốn nhấn mạnh ý khẳng định một sự việc, hành động nào đó bất chấp có điều kiện '
                 'khác xảy ra. Giả sử/thậm chí là…thì cũng…'},
 {'jlpt_level': 'N3',
  'pattern': '例えば',
  'meaning_vi': 'Ví dụ như/chẳng hạn như',
  'usage_notes': '『例えば』Cấu trúc này được sử dụng để nêu ví dụ hoặc trình bày kĩ hơn về điều được nói ở trước đó. Ví dụ '
                 'như/chẳng hạn như…'},
 {'jlpt_level': 'N3',
  'pattern': 'てはじめて',
  'meaning_vi': 'Làm gì đó thì bắt đầu',
  'usage_notes': '『てはじめて』Thường dùng trong trường hợp sau khi thực hiện hành động nào đó thì mới bắt đầu nhận thức '
                 'được, hiểu được một vấn đề nào đó. Làm gì đó thì bắt đầu…'},
 {'jlpt_level': 'N3',
  'pattern': 'てほしい',
  'meaning_vi': 'Muốn(ai đó)làm gì',
  'usage_notes': '『てほしい』Sử dụng để diễn đạt mong muốn,nguyện vọng của người nói đối với người nghe hoặc người nào '
                 'đó.Thể hiện mong muốn ai đó làm hoặc không làm điều gì đó cho mình. Muốn(ai đó)làm gì…'},
 {'jlpt_level': 'N3',
  'pattern': 'て済む',
  'meaning_vi': 'Chỉ tốn (có)/giải quyết xong (chỉ bằng)/chỉ cần...là xong',
  'usage_notes': '『て 済 む』Cấu trúc này được dùng để diễn tả ý “chỉ cần làm thế là đủ để giải quyết xong một việc gì '
                 'đó”. Chỉ tốn (có)/giải quyết xong (chỉ bằng)/chỉ cần…là xong'},
 {'jlpt_level': 'N3',
  'pattern': '的',
  'meaning_vi': 'Mang tính/ mang tính chất/về mặt...',
  'usage_notes': '『 的 』Hậu tố này luôn đính kèm ở cuối của một danh từ, biến danh từ đó thành tính từ đuôi な(～的な) hoặc '
                 'trạng từ (～的に). Nhấn mạnh sự vật, sự việc đó mang tính chất là… Lưu ý là không phải tất cả các danh '
                 'từ đều có thể đi với 的 mà chỉ có một số danh từ đặc biệt như: 基本、健康、論理、精神… Mang tính/ mang tính chấ'},
 {'jlpt_level': 'N3',
  'pattern': 'といいなあ',
  'meaning_vi': 'Ước gì/mong sao',
  'usage_notes': '『といいなあ』Dùng để thể hiện ý muốn, mong ước của cá nhân. Thuộc dạng câu cảm thán. Ước gì/mong sao…'},
 {'jlpt_level': 'N3',
  'pattern': 'といっても',
  'meaning_vi': 'Dù nói là...nhưng',
  'usage_notes': '『といっても』Diễn tả thực tế so với điều đã nghĩ từ trước đó khác nhau. Dù nói là…nhưng…'},
 {'jlpt_level': 'N3',
  'pattern': 'という',
  'meaning_vi': 'Cái gọi là',
  'usage_notes': '『という』Cái/việc/người mà được gọi là N. Định nghĩa cái người nghe không biết. Dùng để gọi tên. Danh từ '
                 '1 là chỉ cái/người cụ thể còn danh từ 2 chỉ đối tượng hay 1 nhóm nói chung. Cái gọi là…'},
 {'jlpt_level': 'N3',
  'pattern': 'ということだ',
  'meaning_vi': 'Dường như là/có nghĩa là',
  'usage_notes': '『ということだ』Là cách nói truyền đạt lại nội dung đã nghe thấy, đọc được. Nói đến ý nghĩa, sự thật, kết '
                 'quả rút ra. Có thể dùng động từ ở dạng ý hướng, mệnh lệnh. Dường như là/có nghĩa là…'},
 {'jlpt_level': 'N3',
  'pattern': 'というの',
  'meaning_vi': 'Cái việc/ cái gọi là',
  'usage_notes': '『というの』được thêm vào mệnh đề để danh từ hóa cho mệnh đề đó. Cái việc/ cái gọi là…'},
 {'jlpt_level': 'N3',
  'pattern': 'というのは',
  'meaning_vi': 'Nghĩa là',
  'usage_notes': '『というのは』Dùng để định nghĩa hoặc giải thích. Nghĩa là…'},
 {'jlpt_level': 'N3',
  'pattern': 'というと',
  'meaning_vi': 'Nói đến',
  'usage_notes': '『というと』Lấy một ví dụ làm đại diện liên quan đến chủ đề, giúp liên tưởng, nhớ đến chủ đề đó. Nói đến…'},
 {'jlpt_level': 'N3',
  'pattern': 'というより',
  'meaning_vi': 'Hơn là nói',
  'usage_notes': '『というより』Diễn tả ý nghĩa hơn là…nhưng cái nói đằng sau mới là thích đáng hơn. Hơn là nói…'},
 {'jlpt_level': 'N3',
  'pattern': 'ところだった',
  'meaning_vi': 'Suýt chút nữa thì',
  'usage_notes': '『ところだった』Dùng cho trường hợp muốn bày tỏ cảm xúc đối với sự việc suýt chút nữa là đã xảy ra, đáng lẽ '
                 'là đã xảy ra( cảm xúc thất vọng, tức giận, buồn bã, nhẹ nhõm…) Suýt chút nữa thì…'},
 {'jlpt_level': 'N3',
  'pattern': 'ところで',
  'meaning_vi': 'Nhân tiện thì/nhân dịp',
  'usage_notes': '『ところで』Dùng trong trường hợp muốn đề cập đến một vấn đề khác, đổi chủ đề câu chuyện giũa chừng. Nhân '
                 'tiện thì/nhân dịp…'},
 {'jlpt_level': 'N3',
  'pattern': 'ところが',
  'meaning_vi': 'Nhưng mà',
  'usage_notes': '『ところが』Thường dùng trong trường hợp phủ định một suy đoán, dự định hoặc suy nghĩ về sự việc, hành '
                 'động. Nhưng mà…'},
 {'jlpt_level': 'N3',
  'pattern': 'とく',
  'meaning_vi': 'Làm sẵn, làm trước việc gì',
  'usage_notes': '『とく』Đây là cách nói ngắn gọn của Vておく. Có 3 ý nghĩa: 1. Chuẩn bị sẵn trước một việc gì đó. 2. Xử lý '
                 'công việc. 3. Giữ nguyên hiện trạng. Làm sẵn, làm trước việc gì…'},
 {'jlpt_level': 'N3',
  'pattern': 'とおり',
  'meaning_vi': 'Đúng như',
  'usage_notes': '『とおり』Dùng để biểu thị một động tác nào đó được thực hiện theo đúng nội dung đã được biểu thị trước '
                 'đó. Đúng như…'},
 {'jlpt_level': 'N3',
  'pattern': '通す',
  'meaning_vi': 'Làm cho đến cùng/liên tục làm/qua...',
  'usage_notes': '『通す』Đi sau động từ ở thể từ điển, diễn tả ý: làm việc gì đó cho đến khi kết thúc, hoàn thành nó. '
                 'Ngoài ra còn biểu đạt ý làm liên tục, xuyên suốt một mạch đến cuối sự việc nào đó. Làm cho đến '
                 'cùng/liên tục làm/qua…'},
 {'jlpt_level': 'N3',
  'pattern': 'としたら',
  'meaning_vi': 'Giả sử/nếu cho rằng',
  'usage_notes': '『としたら 』Là cách nói nêu lên điều kiện giả định,”giả sử điều đó là sự thật”hoặc giả định một tình '
                 'huống không rõ ràng.Vế sau thể hiện ý chí,phán đoán hay nhận định của người nói. Giả sử/nếu cho '
                 'rằng…'},
 {'jlpt_level': 'N3',
  'pattern': 'ついでに',
  'meaning_vi': 'Nhân tiện.../Tiện thể',
  'usage_notes': '『ついでに』Diễn tả ý nghĩa khi thực hiện một hành vi ban đầu thì nhân tiện thực hiện thêm một hành vi '
                 'khác. Nhân tiện…/Tiện thể…'},
 {'jlpt_level': 'N3',
  'pattern': 'つまり',
  'meaning_vi': 'Hay nói cách khác là',
  'usage_notes': '『つまり』Dùng để diễn đạt cùng một ý tưởng nhưng với cách dùng từ hay cách nói khác. A,hay nói cách khác '
                 'là B'},
 {'jlpt_level': 'N3',
  'pattern': 'うちに',
  'meaning_vi': 'Trong lúc/trong khi',
  'usage_notes': '『うちに』Dùng trong trường hợp thực hiện một hành động nào đó trong khoảng thời gian không xác định. '
                 'Khoảng thời gian không xác định này là khoảng thời gian mà một sự việc, tình trạng nào đó vẫn còn '
                 'tiếp diễn. Trong lúc/trong khi…'},
 {'jlpt_level': 'N3',
  'pattern': 'は別として',
  'meaning_vi': 'Ngoại trừ/...thì không nói/không quan trọng',
  'usage_notes': '『は別として』Tùy thuộc vào vế phía trước là danh từ hay động từ thì は別として sẽ biểu đạt ý nghĩa khác nhau. '
                 '1. N + は別として: Biểu đạt ý N là đặc biệt, là ngoại lê. Ngoại trừ N ra thì… 2. V/Aい/Aな + は別として: Luôn đi '
                 'cùng với nghi vấn từ (かどうか), biểu đạt ý người nói không quan trọng, không đặt nặng vấn đề phía '
                 'trước'},
 {'jlpt_level': 'N3',
  'pattern': 'はもちろん',
  'meaning_vi': 'Không chỉ/không những...mà còn',
  'usage_notes': '『はもちろん』Diễn tả ý nghĩa” N thì đương nhiên rồi nhưng ngoài ra còn có…” Biểu thị một sự vật, sự việc '
                 'là cái điển hình, tất yếu nhưng sau đó còn có những cái khác cùng loại. Không chỉ/không những…mà '
                 'còn…'},
 {'jlpt_level': 'N3',
  'pattern': 'は～で有名',
  'meaning_vi': 'Nổi tiếng vì.../nổi tiếng với...',
  'usage_notes': '『は～で 有名 』Cấu trúc này được sử dụng khi muốn diễn tả người, địa danh, sự vật…được biết đến, nổi tiếng '
                 'bởi một tính chất, thuộc tính hay lĩnh vực nào đó. Nổi tiếng vì…/nổi tiếng với…'},
 {'jlpt_level': 'N3',
  'pattern': 'わけだ',
  'meaning_vi': 'Hèn chi/chẳng trách là',
  'usage_notes': '『わけだ』Dùng khi nói đến sự tất nhiên của kết quả(với giải thích nguyên nhân ở câu trước/sau). Hèn '
                 'chi/chẳng trách là/đương nhiên là…'},
 {'jlpt_level': 'N3',
  'pattern': 'わけがない',
  'meaning_vi': 'Không lý nào/không có khả năng',
  'usage_notes': '『わけがない』Thường dùng trong trường hợp khẳng định một sự việc nào đó không thể nào xảy ra được (dựa '
                 'trên căn cứ của bản thân). Không lý nào/không có khả năng…'},
 {'jlpt_level': 'N3',
  'pattern': 'わけにはいかない',
  'meaning_vi': 'Nên không thể/đành phải',
  'usage_notes': '『わけにはいかない』Dùng trong trường hợp muốn biểu lộ cảm xúc bị buộc phải làm một hành động nào đó (dù không '
                 'muốn), do tình thế bắt buộc. Nên không thể/đành phải…'},
 {'jlpt_level': 'N3',
  'pattern': 'わりには',
  'meaning_vi': 'Dù.../tuy...nhưng',
  'usage_notes': '『わりには』Là cách nói nhận định,đánh giá,so sánh.Diễn tả ý muốn nói “so với dự đoán hoặc so với tiêu '
                 'chuẩn thông thường thì tương đối/khá là…” Dù…/tuy…nhưng…'},
 {'jlpt_level': 'N3',
  'pattern': 'わざと',
  'meaning_vi': 'Cố tình/cố ý...',
  'usage_notes': '『わざと』Mẫu câu này được sử dụng để diễn tả ý ai đó cố ý, cố tình làm việc gì đó. Diễn tả một hành động '
                 'có mục đích, có chủ ý. Cố tình/cố ý…'},
 {'jlpt_level': 'N3',
  'pattern': 'わざわざ',
  'meaning_vi': 'Cất công....',
  'usage_notes': '『わざわざ』Mẫu câu này dùng để diễn tả một hành động đặc biệt, phải dành thời gian hoặc công sức để làm, '
                 'được thực hiện có chủ ý chứ không phải là do tình cờ. Cấu trúc này được sử dụng nhiều trong trường '
                 'hợp muốn diễn tả sự tốt bụng, thiện ý của ai đó. Cất công….'},
 {'jlpt_level': 'N3',
  'pattern': 'よりも',
  'meaning_vi': 'Hơn/so với/hơn là...',
  'usage_notes': '『よりも』Đây là phiên bản nhấn mạnh hơn của より và cũng có thể được sử dụng như というより. Dùng để so sánh 2 '
                 'sự việc, sự vật với nhau và nhấn mạnh rằng sự việc, sự vật ở vế phía trước luôn hơn vế phía sau. '
                 'Hơn/so với/hơn là…'},
 {'jlpt_level': 'N3',
  'pattern': 'ようと思う',
  'meaning_vi': 'Dự định làm gì',
  'usage_notes': '『ようと思う』Dùng để thể hiện ý chí, dự dịnh, kế hoạch của chủ thể. Động từ sử dụng ở thể ý hướng ( 意向形 ). '
                 'Dự định làm gì…'},
 {'jlpt_level': 'N3',
  'pattern': 'ようとしない',
  'meaning_vi': 'Không định làm gì',
  'usage_notes': '『ようとしない』Dùng để thể hiện việc không cảm nhận được ý chí thực hiện hành động hay động tác đó. Động từ '
                 'sử dụng ở thể ý hướng ( 意向形 ). Không định làm gì…'},
 {'jlpt_level': 'N3',
  'pattern': 'ようとする',
  'meaning_vi': 'Định làm gì',
  'usage_notes': '『ようとする』Dùng để diễn tả ý định của chủ thể trong khoảnh khắc, khoảng thời gian ngắn. Động từ sử dụng '
                 'ở thể ý hướng ( 意向形 ). Định làm gì…'},
 {'jlpt_level': 'N3',
  'pattern': 'ように言う',
  'meaning_vi': 'Nói(ai)/nhờ(ai)...hãy/không làm gì đó',
  'usage_notes': '『ように言う』Được dùng khi muốn nhờ ai đó truyền đạt lại mệnh lệnh của mình với người khác. Hoặc dùng khi '
                 'diễn tả lại một mệnh lệnh được truyền đạt bởi người khác. Nói(ai)/nhờ(ai)…hãy/không làm gì đó…'},
 {'jlpt_level': 'N3',
  'pattern': 'ずに',
  'meaning_vi': 'Không',
  'usage_notes': '『ずに』Dùng trong trường hợp chúng ta sẽ bỏ qua một hành động mà tự nhiên, bình thường sẽ làm. Không…'}]
)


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
