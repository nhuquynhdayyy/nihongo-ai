# Full Frontend Coverage Report

> Coverage được cập nhật theo Round 1 và Round 2 của hệ thống kiểm thử. Các tên file cũ có hậu tố ROUND vẫn được giữ để tránh mất liên kết, không còn là cách phân loại đợt kiểm thử.

Command:

```text
npx vitest run --coverage --reporter=dot
```

| Metric | Result |
|---|---:|
| Test files | 36 passed |
| Tests | 113 passed |
| Failed | 0 |
| Statements | 28.85% (1546/5357) |
| Branches | 27.83% (1314/4720) |
| Functions | 26.73% (404/1511) |
| Lines | 32.40% (1344/4148) |

Compared with the previous full measurement, the additions increased coverage from 24.49% to 28.85% for statements and from 27.91% to 32.40% for lines.

The project-wide target of 70% statements/lines/functions and 60% branches has not been reached. The largest remaining gaps are the game UI flows, `LearnScreen`, `AdminPage`, `MemriseDbSession`, `KanaLearningPath` and audio hooks.

## Round 7 full-suite update

After adding the Admin CMS and Vocabulary Quiz tests, the full suite was rerun:

| Metric | Result |
|---|---:|
| Test files | 42 passed |
| Tests | 127 passed |
| Failed | 0 |
| Statements | 35.59% |
| Branches | 32.79% |
| Functions | 32.23% |
| Lines | 39.85% |

The target is still not reached. `LearnScreen.tsx`, most game components, and the deeper Admin CRUD flows remain the largest gaps.
## Round 8 – Full suite sau khi bổ sung LearnScreen

Lệnh xác nhận:

```bash
npx vitest run --coverage --reporter=dot --maxWorkers=1
```

Kết quả thực tế:

- 43 test files passed
- 129 tests passed
- Failures: 0
- Statements: 38.79% (2078/5357)
- Branches: 39.72% (1875/4720)
- Functions: 34.61% (523/1511)
- Lines: 43.68% (1812/4148)

So với mốc full suite trước đó (35.59% statements, 32.79% branches, 32.23% functions, 39.85% lines), coverage đã tăng lần lượt 3.20, 6.93, 2.38 và 3.83 điểm phần trăm.

Round 8 bổ sung kiểm thử thực tế cho `LearnScreen`, bao gồm Kana, nhóm bài JLPT, lọc nhóm bài và chuyển loại nội dung sang Ngữ pháp. Coverage targeted của riêng `LearnScreen.tsx` đạt 28.70% statements, 40.92% branches, 19.89% functions và 35.20% lines.

Mục tiêu trên 70% cho statements/lines/functions và trên 60% cho branches chưa đạt; các vùng còn thiếu lớn nhất hiện là UI game, `LearnScreen`, `AdminPage`, `AuthModal`, `CustomReadingPractice` và các luồng tương tác nhiều nhánh.
