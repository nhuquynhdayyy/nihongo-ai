# Audit UI/UX trang học JLPT — NihonGo AI

Ngày audit: 28/10/2026  
URL: `http://localhost:5173/learn/jlpt`  
Preset: `saas-dashboard` (màn hình học có catalog, trạng thái tiến độ, bộ lọc và các workflow tương tác)

## 1. Tổng quan

Trang có hướng đi thị giác nhất quán với hệ thống Bauhaus mềm: màu matcha/peach/sky, card có shadow cứng, các trạng thái bài học và nhóm hoạt động được phân tách khá rõ. Cấu trúc React cũng đã có các nhánh loading, error, empty, khóa bài, session học và kết quả.

Điểm trừ lớn nhất là luồng học Memrise đang che thanh tiến độ của chính session, khiến người học không biết đang ở bước nào. Ngoài ra, hệ thống CSS hiện có nhiều lớp override theo thứ tự file, còn các nút hoạt động học chưa đồng nhất trạng thái ARIA.

Do browser access host/Chrome automation bị hệ thống chặn trong phiên audit này, các kiểm tra bằng click/keyboard, console và ảnh chụp tại desktop/tablet/mobile chưa thể xác nhận trực tiếp. Những mục đó được đánh dấu `Chưa xác minh`, không được coi là đạt.

## 2. Kết quả runtime đã xác nhận

| Kiểm tra | Kết quả | Bằng chứng |
|---|---|---|
| Vite route | Đạt | `GET /learn/jlpt` trả HTTP 200 và HTML có `lang="vi"`, UTF-8 |
| Catalog N5 vocabulary | Đạt | `GET /api/curriculum/N5/vocab/catalog` trả HTTP 200, JSON hợp lệ; dữ liệu giải mã đúng UTF-8 (`Bài 1`) |
| Items bài 1 | Đạt | `GET /api/curriculum/N5/vocab/items?group_id=lesson-1&limit=2000` trả HTTP 200, có `私`, `Bài 1` |
| Games bài 1 | Đạt | `GET /api/curriculum/N5/vocab/games?group_id=lesson-1` trả HTTP 200 và danh sách game khả dụng |
| API tiến độ khi chưa đăng nhập | Đúng theo bảo mật | `GET /api/learning/progress/N5` trả HTTP 401 |
| Tạo session khi chưa đăng nhập | Đúng theo bảo mật | `POST /api/learning/sessions` trả HTTP 401 |
| Desktop/tablet/mobile screenshot | Chưa xác minh | Chrome/browser access host không khả dụng |
| Click level, bài, filter, game, session | Chưa xác minh | Không có browser automation trong phiên |
| Console/network sau render | Chưa xác minh | Không truy cập được DevTools/runtime console |

## 3. Scorecard

| Khu vực | Điểm | Mức | Ưu tiên |
|---|---:|---|---|
| Thứ bậc thị giác | 4/5 | Tốt | Trung bình |
| Bố cục và responsive | 3/5 | Cần cải thiện | Cao |
| Thiết kế tương tác | 3/5 | Cần cải thiện | Cao |
| Accessibility | 3/5 | Cần cải thiện | Cao |
| Trạng thái loading/error/empty | 4/5 | Tốt | Trung bình |
| Frontend implementation | 3/5 | Cần cải thiện | Trung bình |
| Production polish | 3/5 | Cần cải thiện | Trung bình |

Điểm tổng quan: **3.3/5**. Đây là điểm dựa trên code inspection và các request HTTP đã xác nhận; chưa bao gồm điểm visual/runtime cho các viewport vì browser bị chặn.

## 4. Lỗi đã xác nhận

### JLPT-001 — Thanh tiến độ session bị ẩn

- Mức độ: **Cao** — ảnh hưởng trực tiếp đến khả năng định hướng trong luồng học.
- Tái hiện theo code: mở `/learn/jlpt` → chọn bài vocabulary → chọn `Học` → bắt đầu session. Component render `learn-session-progress` và `learn-session-chunk-progress`, nhưng CSS ẩn cả hai.
- Bằng chứng: `MemriseDbSession.tsx:226` render progressbar; `index.css:3717-3718` đặt `display: none` cho cả hai phần tử.
- Ảnh hưởng: người học không biết vị trí câu hiện tại, tổng số bước, hoặc tiến độ chặng khi đang trả lời.
- File ảnh hưởng: `frontend/src/features/learn/MemriseDbSession.tsx`, `frontend/src/index.css`.
- Fix đề xuất: hiển thị một progressbar chính cho bước hiện tại và một label nhỏ cho chặng; không hiển thị hai thanh có cùng ý nghĩa.

### JLPT-002 — Trạng thái chọn của activity bar không được biểu đạt nhất quán bằng ARIA

- Mức độ: **Cao** cho keyboard/screen reader, **Trung bình** về visual.
- Tái hiện theo code: vào bài vocabulary và quan sát các nút `Học`, `Danh sách`, `Flashcard`, `Trắc nghiệm`, `Điền từ`, `Nối cặp`.
- Bằng chứng: `LearnScreen.tsx:979-986` chỉ dùng class `is-active`; chỉ nút Gấu trúc có `aria-pressed` ở dòng 985. Các nút grammar ở dòng 994-997 đã có `aria-pressed`.
- Ảnh hưởng: người dùng hỗ trợ tiếp cận không biết hoạt động nào đang được chọn; CSS và semantics có thể lệch nhau.
- File ảnh hưởng: `frontend/src/features/learn/LearnScreen.tsx`.
- Fix đề xuất: thêm `aria-pressed` cho toàn bộ activity buttons và dùng một hàm tính activity hiện tại thay vì nhiều điều kiện rời.

### JLPT-003 — CSS có nhiều lớp override và rule trùng cho cùng component

- Mức độ: **Trung bình** — tăng nguy cơ regression và làm responsive khó dự đoán.
- Tái hiện theo code: tìm `.practice-mode-tabs`, `.learn-item-grid`, `.learn-group-grid`, `.learn-activity-option` trong `index.css`.
- Bằng chứng: các selector này xuất hiện ở nhiều vùng khác nhau; `.practice-mode-tabs` có rule cũ và rule “sample UI” về sau, cùng các media query ở nhiều vị trí.
- Ảnh hưởng: sửa một breakpoint hoặc trạng thái có thể bị rule phía sau ghi đè; khó biết style nào là nguồn chính.
- File ảnh hưởng: `frontend/src/index.css`.
- Fix đề xuất: tách dần token/layout/navigation/learning/games/responsive; giữ một lớp override cuối cùng cho legacy trong thời gian chuyển đổi.

### JLPT-004 — `aria-live` đang bọc toàn bộ vùng nội dung tương tác

- Mức độ: **Trung bình**.
- Tái hiện theo code: vào phần nội dung bài và dùng screen reader/keyboard khi filter hoặc chọn game.
- Bằng chứng: `LearnScreen.tsx:939` đặt `aria-live="polite"` trên toàn bộ `.learn-content`, bên trong chứa toolbar, input, buttons và danh sách từ.
- Ảnh hưởng: screen reader có thể đọc lại quá nhiều nội dung khi một phần nhỏ thay đổi, gây nhiễu và làm mất vị trí hiện tại.
- File ảnh hưởng: `frontend/src/features/learn/LearnScreen.tsx`.
- Fix đề xuất: bỏ `aria-live` khỏi container lớn; tạo vùng status riêng cho thay đổi filter/loading/error và dùng `aria-busy` cho vùng đang tải.

### JLPT-005 — Trạng thái notebook lỗi không có retry trực tiếp

- Mức độ: **Trung bình**.
- Tái hiện theo code: lỗi request `GET /api/notebook` khi mở danh sách từ.
- Bằng chứng: `LearnScreen.tsx:484-495` chỉ set `notebookNotice('Chưa tải được trạng thái sổ tay.')`; không có nút retry hoặc refetch trạng thái.
- Ảnh hưởng: người dùng có thể thấy nút “+ Sổ tay” sai trạng thái trong cả phiên hiện tại và không có hành động phục hồi rõ ràng.
- File ảnh hưởng: `frontend/src/features/learn/LearnScreen.tsx`.
- Fix đề xuất: thêm nút `Thử lại`, hoặc chuyển notebook state sang React Query để có `isError/refetch` thống nhất.

## 5. Các điểm đang hoạt động tốt

- Route và các API catalog/items/games trả dữ liệu hợp lệ, có kiểm tra shape trong `curriculumApi.ts`.
- Có nhánh loading, error, empty cho catalog và nội dung bài; session có retry khi tạo phiên lỗi.
- Bài bị khóa được chặn ở cả UI và backend; request session/progress chưa đăng nhập trả 401 thay vì lộ dữ liệu.
- Các control level/content/filter đã dùng `aria-pressed`; group bài có `aria-disabled` và trạng thái locked rõ ràng.
- Session học có các trạng thái intro/mcq/rmcq/listen/type, feedback, XP, combo và kết quả cuối phiên trong `MemriseDbSession.tsx`.
- Input gõ đáp án có label ARIA; card vocabulary có checkbox và nút sổ tay với `aria-label`/`aria-pressed`.

## 6. Các điểm chưa nhất quán trong design system

- Có hai ngôn ngữ control: nhiều phần dùng `border-radius`/shadow Bauhaus, session Memrise lại dùng palette riêng (`#ffb900`, `#10243a`, `#b9c3d1`). Cần quy định rõ session là biến thể có chủ đích hay phải dùng token chung.
- `index.css` gần 4.000 dòng với nhiều block cùng selector và media query lặp; đây là nguyên nhân chính của các lỗi viền, bo góc, overflow đã gặp trong quá trình chỉnh UI.
- Một số trạng thái active được biểu diễn bằng class/CSS, một số bằng `aria-pressed`; cần thống nhất state model.
- Font weight 900/1000 xuất hiện dày ở navigation, group tile, activity option và vocabulary row; metadata phụ có thể giảm xuống 600–700 để hierarchy dễ đọc hơn.
- Các progress component có nhiều kiểu visual và một số bị ẩn ở session; nên dùng một component/token progress duy nhất theo ngữ cảnh.

## 7. Kết quả kiểm thử và phần còn thiếu

### Đã kiểm tra

- HTTP route `/learn/jlpt`: 200.
- Catalog, item list, game availability N5 bài 1: 200 và JSON/UTF-8 hợp lệ.
- Auth boundary cho progress và create session: 401 khi chưa đăng nhập.
- Static source inspection cho semantics, loading/error/empty, session flow và CSS responsive rules.

### Chưa thể kiểm tra trực tiếp

- Screenshot và layout thực tế tại 1366px, tablet và 390/430px.
- Click/keyboard flow: chọn N5–N1, bài khóa/mở, filter, notebook, game, intro → answer → feedback → session summary.
- Focus order, focus ring thực tế, screen reader announcement.
- Console errors, failed assets, request timing và layout shift sau render.
- Auth modal từ trang JLPT khi chọn bài khóa lúc chưa đăng nhập.

## 8. Thứ tự sửa đề xuất

1. **Hiển thị lại progress session đúng một lần**: progress câu hiện tại + label chặng, không trùng với progress catalog.
2. **Chuẩn hóa semantics của activity bar**: thêm `aria-pressed`, focus state và status live riêng cho loading/filter/error.
3. **Tách và hợp nhất CSS learning/responsive**: xử lý dứt điểm các rule override của `.learn-*`, tránh tiếp tục thêm patch ở cuối `index.css`.
4. **Bổ sung retry cho notebook và test các trạng thái API**: loading, 401, 403/423, 5xx, empty list và retry sau lỗi.
5. **Chạy re-audit runtime trên browser thật** ở desktop 1366px, tablet 768px, mobile 390px/430px; ghi lại screenshot, console, keyboard path và network result trước khi chốt điểm accessibility/responsive.
