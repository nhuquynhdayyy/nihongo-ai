# Test Report - Round 1, Learning API and Translator

> Đây là lần kiểm thử đầu tiên của nhóm learning/translator; không phải Round 4. Phân loại tổng hợp xem `TEST_REPORT_ROUND1_ROUND2.md`.

## Scope

This report covers the test additions that were not included in the game-logic report:

- `src/features/learn/learningApi.test.ts`
- `src/hooks/learningHooks.test.tsx`
- `src/components/translation/InstantTranslator.test.tsx`
- `src/features/games/LessonShell.test.tsx`

## Tested behavior

- Starting a learning session and generating a client key.
- Loading learning progress.
- Submitting learning answers, session answers and mnemonics.
- Grammar answer mutation.
- Generic question-generation mutation with default parameters.
- Translation grading success.
- Reading-exam submission failure.
- Instant translation debounce behavior.
- Empty input handling.
- Translation API success response.
- Translation API error response.
- Translation network failure.
- Copying translated text.
- Lesson shell rendering.
- Lesson result and retry action.

## Result

Command:

```text
npx vitest run src/features/learn/learningApi.test.ts src/hooks/learningHooks.test.tsx src/components/translation/InstantTranslator.test.tsx src/features/games/LessonShell.test.tsx --coverage --reporter=dot
```

| Metric | Result |
|---|---:|
| Test files | 4 passed |
| Tests | 9 passed |
| Failed | 0 |
| Statements | 70.93% |
| Branches | 66.66% |
| Functions | 64.86% |
| Lines | 73.41% |

The coverage values above are for the targeted module set and its loaded dependencies, not the entire frontend project.

## Remaining gaps in this group

- `learningApi.ts`: one fallback branch remains uncovered.
- `InstantTranslator`: swap-language and some debounce cleanup branches remain uncovered.
- The larger learning screens and game flows still require full UI interaction tests.
