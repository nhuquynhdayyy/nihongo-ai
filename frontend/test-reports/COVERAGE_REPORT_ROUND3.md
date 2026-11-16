# Frontend Coverage Report - Round 3

## Execution result

Command:

```text
npx vitest run --coverage --reporter=dot
```

| Metric | Result |
|---|---:|
| Test files | 31 passed |
| Tests | 99 passed |
| Statements | 24.49% |
| Branches | 24.66% |
| Functions | 22.76% |
| Lines | 27.91% |

## Newly tested areas

- Core UI components and reading result modal.
- Vocabulary notebook: authentication state, loading, filtering, expanding entries, memorization and API failure.
- Password reset: token validation, password validation, API success/failure and visibility controls.
- Reading result screen: score summary, answered/unanswered states, evidence selection and DOM sanitization.
- Custom reading API: quiz generation, evaluation, file extraction and error handling.
- Progress store: user scoping, malformed storage, update, toggle and subscription behavior.
- Curriculum API: catalog/items/games/kana validation and concurrent Chat LINE request deduplication.

## Remaining coverage gaps

The aggregate is not high yet because several large modules have little or no direct test coverage, especially:

- `src/features/games/*`
- `src/features/learn/LearnScreen.tsx`
- `src/screens/AdminPage.tsx`
- `src/components/translation/InstantTranslator.tsx`
- `src/features/learn/learningApi.ts`, `useLesson.ts` and `useKanaAudio.ts`

The HTML report is available at `coverage/index.html`.
