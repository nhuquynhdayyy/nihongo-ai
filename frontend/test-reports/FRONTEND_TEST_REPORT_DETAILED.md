# BÁO CÁO KIỂM THỬ FRONTEND CHI TIẾT

## 1. Thông tin chung

| Nội dung | Giá trị |
|---|---|
| Dự án | Nihongo AI Frontend |
| Công nghệ | React 19, TypeScript, Vite |
| Unit/integration test | Vitest 4.1.11, Testing Library, jsdom |
| E2E test | Playwright |
| Coverage provider | V8 |
| Thư mục kiểm thử | `C:\nihongo-ai\nihongo-ai\frontend` |

## 2. Quy ước Round

- **Round 1** là lần đầu kiểm thử một chức năng hoặc module.
- **Round 2** chỉ dành cho test case bị fail ở Round 1, sau đó được sửa nguyên nhân và chạy lại.
- Các tên file cũ có hậu tố `ROUND4`, `ROUND5`… chỉ là tên lịch sử, không phải cách phân loại chính thức nữa.
- Báo cáo chính thức được tổng hợp tại file này và `TEST_REPORT_ROUND1_ROUND2.md`.

## 3. Kết quả tổng quan

### 3.1. Vitest

Lệnh chạy:

```bash
npx vitest run --coverage --reporter=dot --maxWorkers=1
```

Kết quả đã xác nhận:

| Chỉ số | Kết quả |
|---|---:|
| Test files | 43 passed |
| Tests | 129 passed |
| Failed | 0 |
| Statements | 38.79% (2078/5357) |
| Branches | 39.72% (1875/4720) |
| Functions | 34.61% (523/1511) |
| Lines | 43.68% (1812/4148) |

### 3.2. Playwright E2E

Các luồng E2E đã có:

| File | Phạm vi | Kết quả sau Round 2 |
|---|---|---:|
| `tests/auth-modal.spec.ts` | Mở/đóng và tương tác Auth Modal | Có trong bộ E2E đã xác nhận |
| `tests/learn-jlpt.spec.ts` | Điều hướng và học JLPT | Có trong bộ E2E đã xác nhận |
| `tests/profile-settings.spec.ts` | Hồ sơ và cài đặt | Có trong bộ E2E đã xác nhận |

Tổng kết bộ E2E gồm 3 file: **16/16 pass** ở lần xác nhận sau Round 2.

Lưu ý: 43 test files và 129 tests ở trên là kết quả của Vitest. E2E Playwright được báo cáo riêng, không cộng vào con số 43 của Vitest.

## 4. Round 1 – Lần kiểm thử đầu tiên

### 4.1. Ứng dụng, component và màn hình

Các nhóm đã có test lần đầu:

- `App` và điều hướng ứng dụng.
- Component lõi, furigana, progress, question card, question navigator.
- Reading panel, reading result modal, rubric score.
- Translation result modal và InstantTranslator.
- Vocab lookup: click-to-lookup, result panel, màn hình tra cứu.
- Daily dashboard, notebook, practice, profile, settings.
- Reading exam, reading result, reset password, translation practice.
- AdminPage.

### 4.2. Chức năng học tiếng Nhật

- Kana learning path và KanaArt.
- LearnScreen.
- Curriculum API và learning API.
- Hook `useLesson`.
- Các learning hooks.
- Memrise database session.
- Japanese audio và Kana audio.
- Progress store.

### 4.3. Game học tiếng Nhật

- Game builder và logic chuyển đổi dữ liệu.
- Bamboo Panda logic.
- LessonShell.
- Vocabulary quiz.
- Một phần các game grammar, blank, flashcard, matching, sentence order, story và interactive game được import trong suite hoặc có test một phần.

### 4.4. API, hook và tiện ích

- `apiClient`.
- Reading API.
- `useEvaluateTranslation`.
- `useGenerateQuestions`.
- Learning hooks.
- Xử lý thành công, lỗi mạng và lỗi API ở một số hook/translator.

## 5. Round 2 – Các lỗi thật đã phát hiện và xử lý

| Khu vực | Lỗi ở Round 1 | Cách xử lý | Kết quả |
|---|---|---|---|
| Bộ unit/component ban đầu | 9 pass, 15 fail do test lệch UI/API và thiếu mock môi trường | Đồng bộ assertion, mock API và jsdom setup | 68/68 pass |
| KanaLearningPath/useLesson | Mock/query chưa được cô lập giữa các test, chọn stage chưa ổn định | Reset mock và scope assertion | 4/4 pass |
| MemriseDbSession | Mock `Audio` không dùng được với `new Audio()` | Sửa mock thành constructor hợp lệ | 5/5 pass |
| AdminPage | `/import/i` khớp nhiều phần tử | Dùng role và accessible name chính xác | Test pass |
| LearnScreen | Thiếu `IntersectionObserver` trong jsdom | Bổ sung polyfill trong `setupTests.ts` | 2/2 pass |
| LearnScreen | Assertion kiểm tra sai vì tiêu đề bài vẫn hiển thị ở khu vực bài đang chọn | Đổi assertion theo trạng thái UI thực tế | Test pass |
| LearnScreen | Mock query Ngữ pháp trả `undefined` | Bổ sung dữ liệu mock cho `fetchCurriculumItems` | Hết warning query |
| Playwright accessibility | 2 lỗi `aria-label` không khớp nội dung hiển thị | Sửa thuộc tính accessibility và chạy lại | 16/16 pass |

## 6. Coverage theo module chính

| Module | Statements | Branches | Functions | Lines |
|---|---:|---:|---:|---:|
| `LearnScreen.tsx` | 28.70% | 40.92% | 19.89% | 35.20% |
| `AdminPage.tsx` | 37.03% | 31.93% | 14.73% | 39.46% |
| `VocabularyQuizGame.tsx` | 69.87% | 68.34% | 73.17% | 72.72% |
| `KanaLearningPath.tsx` | 59.34% | 63.09% | 50.90% | 85.45% |
| `MemriseDbSession.tsx` | 30.00% | 16.37% | 19.35% | 32.43% |
| `InstantTranslator.tsx` | 70.45% | 60.71% | 70.00% | 73.17% |
| `readingApi.ts` | 90.47% | 84.61% | 66.66% | 100.00% |
| `progressStore.ts` | 97.82% | 94.11% | 92.85% | 97.29% |

Các số trên là số liệu V8 được lấy từ lần chạy full suite đã hoàn tất; không phải số ước lượng.

## 7. Các cảnh báo còn tồn tại

Trong full suite không có test fail, nhưng còn các cảnh báo cần xử lý:

- Một test cố ý mô phỏng lỗi mạng nên Vitest in stack trace `Error: network`.
- `TranslationPracticeScreen` còn cảnh báo React `act(...)` do một số cập nhật bất đồng bộ chưa được bao quanh bằng `waitFor` hoặc `act`.
- Một số game UI có coverage thấp hoặc bằng 0 vì mới chỉ có test logic/builders, chưa có test tương tác đầy đủ.
- Coverage toàn hệ thống chưa đạt mục tiêu: statements/lines/functions trên 70% và branches trên 60%.

## 8. Chức năng chưa được bao phủ đầy đủ

Các phần chưa thể kết luận là đã test toàn bộ chức năng:

- Các game tương tác: bắt đầu, trả lời đúng/sai, retry, hoàn thành, hết giờ và chuyển câu.
- Các nhánh CRUD, validation, xóa, import thành công/thất bại và modal chi tiết của AdminPage.
- Các luồng đầy đủ của LearnScreen: loading, lỗi API, không đăng nhập, đăng nhập, chọn bài, chuyển level và khôi phục tiến độ.
- Các luồng gửi đáp án, phản hồi, hoàn thành, lưu mnemonic, retry và next session của MemriseDbSession.
- Timeout thực tế của API AI và các trạng thái loading dài.
- Một số nhánh lỗi và cleanup của audio hooks.
- AuthModal, CustomReadingPractice, KanjiStroke và một số component VocabLookup.

## 9. Kết luận

Frontend hiện có bộ test thực thi được gồm 43 file Vitest và 3 file Playwright E2E. Full Vitest hiện đạt 43/43 test files và 129/129 tests pass. Round 2 đã xử lý các lỗi thực tế phát hiện ở Round 1.

Tuy nhiên, số lượng test pass không đồng nghĩa coverage đã đầy đủ. Coverage hiện tại mới đạt 38.79% statements, 39.72% branches, 34.61% functions và 43.68% lines. Vì vậy cần tiếp tục bổ sung test tương tác cho game, LearnScreen, AdminPage, MemriseDbSession và các trạng thái lỗi/timeout AI trước khi kết luận đạt mục tiêu trên 70%.
