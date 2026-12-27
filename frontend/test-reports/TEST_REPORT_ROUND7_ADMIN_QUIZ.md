# Test Report - Round 1/2, Admin CMS and Vocabulary Quiz

> Kiểm thử lần đầu thuộc Round 1; assertion AdminPage bị fail được sửa và chạy lại thuộc Round 2. Không xem đây là Round 7. Phân loại tổng hợp xem `TEST_REPORT_ROUND1_ROUND2.md`.

## Scope

- `src/screens/AdminPage.test.tsx`
- `src/features/games/VocabularyQuizGame.test.tsx`

## Tested behavior

### AdminPage

- Admin dashboard rendering.
- Loading statistics from `/api/admin/stats`.
- Loading passage data.
- Users tab and `/api/admin/users` request.
- JSON import tab and its input controls.

### VocabularyQuizGame

- Insufficient-data empty state.
- Starting a practice round with a real valid item pool.
- Selecting an answer.
- Feedback status rendering.
- Moving to the result screen.
- Retry action rendering.

## Result

| Metric | Result |
|---|---:|
| Test files | 2 passed |
| Tests | 5 passed |
| Failed | 0 |
| Targeted statements | 36.21% |
| Targeted branches | 33.46% |
| Targeted functions | 25.51% |
| Targeted lines | 37.82% |

Important module-level results:

| Module | Statements | Branches | Functions | Lines |
|---|---:|---:|---:|---:|
| `VocabularyQuizGame.tsx` | 71.79% | 70.50% | 78.04% | 72.72% |
| `AdminPage.tsx` | 37.03% | 31.93% | 14.73% | 39.46% |

## Issues found and handled

The first AdminPage run failed because `/import/i` matched multiple elements. The test was corrected to target the exact `Import File JSON` button. The production code was not changed to hide the failure.

The initial default execution also encountered Windows `spawn EPERM` while Vite loaded its config. Running with the required execution permission allowed the same tests to run successfully.

## Remaining gaps

Admin CRUD actions, form validation, delete flows, JSON import success/error flows, user detail modal and most game modes still need direct interaction tests.
