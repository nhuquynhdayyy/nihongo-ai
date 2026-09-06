# Nguồn dữ liệu: backend/app/data/jlpt_wordlist.json

Danh sách từ vựng N5-N1 trong file `jlpt_wordlist.json` được tổng hợp
(chỉ lấy cột `expression`, bỏ nghĩa/cách đọc/tag) từ dự án mã nguồn mở:

- Repo: https://github.com/elzup/jlpt-word-list (MIT License)
- Repo gốc (upstream): https://github.com/jamsinclair/open-anki-jlpt-decks (MIT License)
- Dữ liệu gốc: dựa trên bộ Anki deck lấy từ https://github.com/chyyran/jlpt-anki-decks,
  vốn dựa trên dữ liệu của tanos.co.uk (theo README của elzup/jlpt-word-list).

Ngày lấy dữ liệu: 2026-09-06 (từ nhánh `master`).

## Đã xử lý gì khi convert

- Chỉ giữ cột `expression` (mặt chữ), bỏ `reading` / `meaning` / `tags`.
- Loại các mục dạng tiếp đầu/tiếp vĩ ngữ ký hiệu bằng `～` (ví dụ `～区`) vì
  đây không phải "từ" độc lập theo cách fugashi tokenize câu, dễ gây nhiễu
  khi so khớp lemma.
- Loại trùng lặp trong cùng 1 cấp độ.
- Số liệu sau xử lý: N5 = 672 từ, N4 = 636 từ, N3 = 2100 từ, N2 = 1580 từ,
  N1 = 2640 từ (tổng cộng 7628 từ, đầy đủ 5 cấp N5→N1).
- Có 60 từ xuất hiện ở nhiều cấp độ trong dữ liệu gốc (ví dụ 上, 角, 明日...).
  `classify_jlpt_level()` ưu tiên giữ cấp DỄ NHẤT mà từ đó xuất hiện (do
  `_load_jlpt_wordlist()` nạp theo thứ tự N5→N4→N3→N2→N1 và dùng
  `dict.setdefault`, giá trị nạp trước không bị ghi đè bởi giá trị nạp sau).

## Lưu ý về giấy phép

Dữ liệu gốc theo MIT License — cho phép dùng, sửa, phân phối lại kể cả cho
mục đích thương mại, miễn giữ lại thông báo bản quyền/license gốc. File này
đóng vai trò là NOTICE để đáp ứng yêu cầu đó khi bạn phân phối lại project.

Nếu cần độ chính xác cao hơn (danh sách chính thức JLPT không được Japan
Foundation công bố công khai), nên đối chiếu thêm với các bộ đề luyện thi
uy tín hoặc tự hiệu đính trước khi dùng cho môi trường production.