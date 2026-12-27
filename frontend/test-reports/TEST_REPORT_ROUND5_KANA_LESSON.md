# Test Report - Round 1/2, Kana Learning and Lesson Hook

> Kiểm thử lần đầu thuộc Round 1; các lỗi cô lập test được sửa và chạy lại thuộc Round 2. Không xem đây là Round 5. Phân loại tổng hợp xem `TEST_REPORT_ROUND1_ROUND2.md`.

## Scope

- `src/features/learn/KanaLearningPath.test.tsx`
- `src/features/learn/useLesson.test.tsx`

## Tested behavior

- Kana empty-data state.
- Kana roadmap rendering.
- Kana introduction stage.
- Navigation from introduction to games.
- Navigation from games to boss/check stage.
- Loading curriculum groups and lesson items.
- Disabled query behavior when the feature is disabled or no group is selected.

## Result

| Metric | Result |
|---|---:|
| Test files | 2 passed |
| Tests | 4 passed |
| Failed | 0 |
| Targeted statements | 35.39% |
| Targeted branches | 32.36% |
| Targeted functions | 29.82% |
| Targeted lines | 43.64% |

The first run exposed two test-isolation/query issues. They were corrected in the tests by scoping the stage navigation and clearing API mocks before each case. No production behavior was bypassed.

The full-project coverage must be rerun after this round to calculate the new global value.
