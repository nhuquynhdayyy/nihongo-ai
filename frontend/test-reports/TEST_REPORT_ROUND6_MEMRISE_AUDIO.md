# Test Report - Round 1/2, Memrise Session and Audio

> Kiểm thử lần đầu thuộc Round 1; lỗi mock `Audio` được sửa và chạy lại thuộc Round 2. Không xem đây là Round 6. Phân loại tổng hợp xem `TEST_REPORT_ROUND1_ROUND2.md`.

## Scope

- `src/features/learn/MemriseDbSession.test.tsx`
- `src/features/learn/useJapaneseAudio.test.tsx`

## Tested behavior

- Unauthenticated Memrise session state.
- Session creation loading state.
- Locked/session creation error state with retry controls.
- Japanese speech synthesis fallback.
- Audio URL playback through `new Audio()`.
- Audio ended event resetting the playing state.

## Result

| Metric | Result |
|---|---:|
| Test files | 2 passed |
| Tests | 5 passed |
| Failed | 0 |
| Targeted statements | 40.50% |
| Targeted branches | 25.82% |
| Targeted functions | 27.77% |
| Targeted lines | 44.65% |

The first run found an invalid `Audio` mock because production code constructs the object with `new Audio()`. The mock was corrected to behave as a constructor; the production code was not bypassed.

The remaining Memrise branches include answer submission, feedback, completion, mnemonic saving, retry and next-session flows.
