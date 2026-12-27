# Test Report Round 8 – LearnScreen

## Phạm vi

- Module: `src/features/learn/LearnScreen.tsx`
- Test: `src/features/learn/LearnScreen.test.tsx`
- Công cụ: Vitest 4.1.11, Testing Library, jsdom, V8 coverage

## Kịch bản đã kiểm thử

1. Hiển thị khu vực học bắt đầu với Kana và chuyển từ Hiragana sang Katakana.
2. Hiển thị nhóm bài JLPT, nhập từ khóa không tồn tại để kiểm tra trạng thái danh sách rỗng, sau đó chuyển loại nội dung sang Ngữ pháp.

## Kết quả

- Test files: 1 passed
- Tests: 2 passed
- Failures: 0
- Warning query: 0 sau khi bổ sung dữ liệu mock cho API mục học.

## Coverage targeted

| Chỉ số | Kết quả |
|---|---:|
| Statements | 28.70% |
| Branches | 40.92% |
| Functions | 19.89% |
| Lines | 35.20% |

Coverage trên là kết quả đo riêng trong phạm vi chạy test `LearnScreen`; không đại diện cho coverage toàn bộ frontend.

## Vấn đề và xử lý

- Môi trường jsdom thiếu `IntersectionObserver`, làm component animation không thể mount. Đã bổ sung polyfill dùng chung trong `src/setupTests.ts`.
- Assertion ban đầu kiểm tra tiêu đề bài học không còn tồn tại là không đúng với UI thực tế vì tiêu đề bài đang chọn vẫn được giữ lại. Đã đổi assertion sang trạng thái “không tìm thấy bài phù hợp”.
- React Query cảnh báo query nhận `undefined` khi chuyển sang Ngữ pháp do mock thiếu dữ liệu. Đã bổ sung dữ liệu trả về cho `fetchCurriculumItems`.
