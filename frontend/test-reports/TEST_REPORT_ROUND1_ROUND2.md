# Frontend Test Report – Round 1 và Round 2

## Quy ước phân loại

- **Round 1**: lần đầu tiên kiểm thử một chức năng hoặc module.
- **Round 2**: chỉ áp dụng cho test case/module có lỗi ở lần đầu, sau đó được sửa nguyên nhân và chạy lại.
- Không sử dụng Round 3, Round 4… để đánh số các nhóm chức năng mới.

## Round 1 – Kiểm thử lần đầu

| Phạm vi | File test chính | Kết quả lần đầu |
|---|---|---:|
| Component lõi, điều hướng, reading và translation modal | `src/components/*.test.tsx` | Đã chạy lần đầu |
| API học tập và learning hooks | `src/features/learn/learningApi.test.ts`, `src/hooks/learningHooks.test.tsx` | 9/9 pass |
| InstantTranslator và LessonShell | `src/components/translation/InstantTranslator.test.tsx`, `src/features/games/LessonShell.test.tsx` | Pass |
| Logic xây dựng game | `src/features/games/gameBuilders.test.ts`, `BambooPandaLogic.test.ts` | 5/5 pass |
| Kana và useLesson | `KanaLearningPath.test.tsx`, `useLesson.test.tsx` | Đã kiểm thử lần đầu |
| Memrise session và audio | `MemriseDbSession.test.tsx`, `useJapaneseAudio.test.tsx` | Đã kiểm thử lần đầu |
| AdminPage và VocabularyQuizGame | `AdminPage.test.tsx`, `VocabularyQuizGame.test.tsx` | Đã kiểm thử lần đầu |
| LearnScreen | `LearnScreen.test.tsx` | Đã kiểm thử lần đầu |
| E2E auth, Learn JLPT, profile/settings | `tests/*.spec.ts` | Đã có test E2E |

## Round 2 – Chỉ chạy lại các trường hợp có lỗi

| Phạm vi | Lỗi phát hiện ở Round 1 | Xử lý và kết quả Round 2 |
|---|---|---|
| Baseline unit/component suite | 9 pass, 15 fail do lệch contract UI/API và thiếu mock môi trường | Đồng bộ test/mock; 68/68 pass |
| KanaLearningPath và useLesson | Lỗi cô lập mock/query và chọn stage | Sửa isolation/scoping; 4/4 pass |
| MemriseDbSession | Mock `Audio` không hỗ trợ `new Audio()` | Sửa mock constructor; 5/5 pass |
| AdminPage | `/import/i` khớp nhiều phần tử | Dùng role/name chính xác; 5/5 pass cùng VocabularyQuizGame |
| LearnScreen | Thiếu `IntersectionObserver`, assertion sai và mock query trả `undefined` | Bổ sung polyfill, sửa assertion và mock API; 2/2 pass |
| E2E accessibility | 2 lỗi `aria-label` ở lần kiểm tra đầu | Sửa accessibility; 16/16 pass |

## Kết quả full suite hiện tại sau Round 2

- Test files: **43 passed**
- Tests: **129 passed**
- Failures: **0**
- Statements: **38.79%**
- Branches: **39.72%**
- Functions: **34.61%**
- Lines: **43.68%**

Các số coverage là số liệu toàn frontend từ lệnh `npx vitest run --coverage --reporter=dot --maxWorkers=1`. Coverage chưa đạt mục tiêu trên 70% cho statements/lines/functions và trên 60% cho branches.

## Danh sách đầy đủ file test hiện có

Tổng cộng có **46 file**: 43 file Vitest unit/integration và 3 file Playwright E2E.

### Vitest unit/integration – 43 file

```text
src/App.test.tsx
src/components/CoreComponents.test.tsx
src/components/FuriganaToggle.test.tsx
src/components/ProgressOverview.test.tsx
src/components/QuestionCard.test.tsx
src/components/QuestionNavigator.test.tsx
src/components/ReadingPanel.test.tsx
src/components/ReadingResultModal.test.tsx
src/components/RubricScore.test.tsx
src/components/translation/InstantTranslator.test.tsx
src/components/TranslationResultModal.test.tsx
src/components/VocabLookup/ClickToLookup.test.tsx
src/components/VocabLookup/ResultPanel.test.tsx
src/features/games/BambooPandaLogic.test.ts
src/features/games/gameBuilders.test.ts
src/features/games/LessonShell.test.tsx
src/features/games/VocabularyQuizGame.test.tsx
src/features/learn/curriculumApi.test.ts
src/features/learn/KanaArt.test.tsx
src/features/learn/KanaLearningPath.test.tsx
src/features/learn/learningApi.test.ts
src/features/learn/LearnScreen.test.tsx
src/features/learn/MemriseDbSession.test.tsx
src/features/learn/useJapaneseAudio.test.tsx
src/features/learn/useLesson.test.tsx
src/hooks/learningHooks.test.tsx
src/hooks/useEvaluateTranslation.test.tsx
src/hooks/useGenerateQuestions.test.tsx
src/lib/apiClient.test.ts
src/screens/AdminPage.test.tsx
src/screens/DailyDashboardScreen.test.tsx
src/screens/NotebookScreen.test.tsx
src/screens/PracticeScreen.test.tsx
src/screens/ProfileScreen.test.tsx
src/screens/ReadingExamScreen.test.tsx
src/screens/ReadingResultScreen.test.tsx
src/screens/ResetPasswordScreen.test.tsx
src/screens/SettingsScreen.test.tsx
src/screens/TranslationPracticeScreen.test.tsx
src/screens/VocabLookupScreen.test.tsx
src/services/readingApi.test.ts
src/shared/AudioButton.test.tsx
src/shared/progressStore.test.ts
```

### Playwright E2E – 3 file

```text
tests/auth-modal.spec.ts
tests/learn-jlpt.spec.ts
tests/profile-settings.spec.ts
```

Danh sách trên là inventory đầy đủ file test trong repository. Tuy nhiên “có file test” không đồng nghĩa mọi nhánh/chức năng bên trong file đã được bao phủ; mức độ bao phủ được xác nhận bằng số coverage ở trên.
