# Test Report - Round 1, Game Logic

> Đây là lần kiểm thử đầu tiên của nhóm logic game; không phải Round 4. Phân loại tổng hợp xem `TEST_REPORT_ROUND1_ROUND2.md`.

## Scope

Added `src/features/games/gameBuilders.test.ts` for the data-building and validation branches used by the Japanese-learning games.

Covered functions:

- `buildVocabularyQuiz()` and `hasVocabularyQuizData()`.
- `buildBlankQuestions()`, `hasVocabBlankData()` and `romajiToKana()`.
- `buildGrammarDetectiveQuestions()` and `grammarFragment()`.
- `buildGrammarTranslationQuestions()`.
- `splitJapaneseSentence()` and `buildSentenceOrderQuestions()`.
- `hasFlashcardData()`, `hasVocabMemoryData()` and `hasBambooData()`.
- Valid and insufficient input data branches.

## Result

Command:

```text
npx vitest run src/features/games/gameBuilders.test.ts --coverage --reporter=dot
```

| Metric | Result |
|---|---:|
| Test files | 1 passed |
| Tests | 5 passed |
| Failed | 0 |
| Targeted loaded-module statements | 13.86% |
| Targeted loaded-module branches | 12.45% |
| Targeted loaded-module functions | 13.04% |
| Targeted loaded-module lines | 15.26% |

The targeted aggregate includes imported game components and shared dependencies. The official project-wide coverage must be measured again after this round is merged into the full suite.

## Remaining work

The interactive game components still need UI-flow tests for starting, answering, retrying, finishing, timer expiry and wrong-answer branches.
