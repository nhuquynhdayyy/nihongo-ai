# Báo cáo kiểm thử Frontend

## 1. Thông tin dự án

- Dự án: Nihongo AI Frontend
- Framework: React 19 + TypeScript
- Build tool: Vite
- Môi trường: Windows, Node.js v24.13.0, npm 11.6.2
- Unit/component: Vitest, Testing Library, jsdom, MSW
- E2E: Playwright, axe-core

## 2. Phạm vi

Đã kiểm tra tra cứu từ vựng và Kanji, Sổ tay, luyện thi JLPT, ngữ pháp, đọc hiểu, dịch câu và phân tích AI, trạng thái loading/error, điều hướng, accessibility, lint và production build.

## 3. Kết quả thực thi

| Hạng mục | Kết quả |
|---|---|
| Unit/component suite | 68 test pass, 0 fail |
| Playwright E2E | 16 pass, 0 fail |
| JLPT + axe targeted suite | 4 pass, 0 fail |
| Lint | Pass; còn warnings |
| Production build | Pass |
| Coverage | Đã cài provider; coverage toàn dự án chưa tổng hợp được |

Pass rate của các test thực thi: 100%.

## 4. Lịch sử kiểm thử Round 1 và Round 2

| Round | Phạm vi/lệnh | Kết quả thực tế | Vấn đề ghi nhận |
|---|---|---|---|
| Round 1 | Lint | Failed | 2 lỗi React Hook trong `NotebookScreen`; còn nhiều warning lint |
| Round 1 | Unit/component test mục tiêu | 9 pass, 15 fail | Một số test lệch contract UI/API hiện tại; thiếu mock submit đọc hiểu; lỗi `matchMedia` và `speechSynthesis` trong jsdom |
| Round 1 | Production build | Passed | Có cảnh báo bundle JavaScript lớn hơn 500 kB |
| Round 1 | Playwright E2E | 16/16 pass | Có log proxy `ECONNREFUSED` do Backend chưa chạy |
| Round 2 | Sửa và chạy lại unit/component suite | 68/68 pass | Đã đồng bộ test với UI/API hiện tại và bổ sung mock/accessibility setup |
| Round 2 | Lint | Passed | Còn warning, không còn lỗi blocking |
| Round 2 | Playwright E2E lần kiểm tra accessibility | 14 pass, 2 fail | Axe phát hiện `aria-label` của navigation không khớp nội dung hiển thị |
| Round 2 | Playwright E2E sau sửa accessibility | 16/16 pass | Không còn lỗi axe nghiêm trọng |
| Round 2 | Production build | Passed | Còn cảnh báo bundle size của Vite |
| Round 2 | Coverage | Provider đã cài; coverage test mẫu chạy được | Coverage toàn dự án chưa hoàn tất bước tổng hợp trong môi trường hiện tại |

Round 1 là kết quả trước khi sửa. Round 2 bao gồm các lần sửa, chạy lại và xác nhận cuối; số liệu cuối dùng để đánh giá là 68/68 unit/component pass, 16/16 E2E pass và lint/build pass.

## 5. Đối chiếu theo chức năng

- Tra cứu từ vựng/Kanji: đã có test component cho tìm kiếm, chọn kết quả, ResultPanel và audio.
- Sổ tay từ vựng: chưa có test riêng cho `NotebookScreen`; cần bổ sung.
- Luyện thi JLPT: đã kiểm tra grammar, vocabulary, mock exam và trạng thái bắt đầu bài.
- Ngữ pháp và đọc hiểu: đã kiểm tra payload, loading/error, submit và kết quả review.
- Dịch câu và AI: đã kiểm tra hook tạo challenge, chấm điểm và modal kết quả.
- API chậm/lỗi: đã có kiểm tra loading/error/retry ở các màn chính; nên bổ sung test delay riêng cho AI.
- Điều hướng: đã kiểm tra route refresh, chuyển màn và các luồng E2E profile/settings.

## 6. Static analysis

Lint thoát với mã 0. Các warning còn lại chủ yếu liên quan exhaustive-deps, set-state-in-effect, Math.random trong render và unused variables. Production build thành công; Vite còn cảnh báo bundle JavaScript lớn hơn 500 kB.

## 7. Giới hạn môi trường

E2E ghi nhận log `ECONNREFUSED` khi Vite proxy gọi Backend chưa chạy. Đây là giới hạn môi trường, không được ghi nhận là bug ứng dụng vì toàn bộ E2E vẫn pass nhờ mock/route handling.

Đã cài `@vitest/coverage-v8@4.1.11`. Coverage test mẫu chạy được; coverage toàn dự án chưa hoàn tất bước tổng hợp trong môi trường hiện tại và không được suy diễn từ test mẫu.

## 8. Kết luận

Frontend đạt kết quả tốt trên các test hiện có: unit/component và E2E đều pass. Rủi ro còn lại là thiếu test riêng cho Sổ tay, coverage chưa đo được và một số warning lint cần dọn dẹp trước nghiệm thu.

## 9. Lệnh đã thực thi

```text
npm test
npx vitest run --coverage
npm run lint
npm run build
npm run test:e2e
npx playwright test tests/learn-jlpt.spec.ts
```
