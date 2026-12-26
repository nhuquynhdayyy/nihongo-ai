# Báo cáo đọc mã nguồn và kiểm thử Nihongo AI

Phạm vi: đọc mã nguồn/cấu hình và chạy test tại repo `C:\nihongo-ai\nihongo-ai`. Không đọc hoặc in giá trị trong `.env`; các thông tin nhạy cảm trong cấu hình Docker được lược bỏ.

## 1. Lặp lại ngắt quãng

- Hệ thống dùng Leitner, không phải SM-2. Bằng chứng: hằng `LEITNER_INTERVALS_DAYS`, `MAX_LEITNER_BOX` và hàm `leitner_review()` trong `backend/app/services/learning_service.py`.
- Có 6 mức chỉ số hộp từ `0` đến `5`; khoảng cách ôn tương ứng của hộp kế tiếp là `0, 1, 3, 7, 14, 30` ngày. Hộp được giới hạn trong `[0, 5]`. File/hàm: `backend/app/services/learning_service.py: LEITNER_INTERVALS_DAYS, leitner_review()`; ràng buộc CSDL: `backend/alembic/versions/d1e2f3a4b5c6_add_memrise_learning_sessions.py`.
- Khi đúng: tăng hộp tối đa đến 5, đặt `next_review_at = now + interval`; trạng thái là `known` khi hộp mới từ 2 trở lên, nếu chưa thì `learning`. Khi sai: giảm hộp tối thiểu về 0 và đặt khoảng cách ôn bằng 0 ngày. File/hàm: `backend/app/services/learning_service.py: leitner_review()`.
- Bản ghi tiến độ từ vựng gồm `user_id`, `word_id`, `level`, `lesson_id`, `state`, `leitner_box`, `correct_count`, `wrong_count`, `last_reviewed_at`, `next_review_at`, `mnemonic`, `created_at`, `updated_at`. File/lớp: `backend/app/models/database.py: UserVocabProgress`.
- Có thêm trạng thái phiên học kiểu Memrise, không phải một thuật toán SRS khác: phiên mặc định 8 từ, chia 2 batch x 4 từ; các phase gồm `intro`, `mcq`, `listen`, `type`; câu sai được chèn lại sau 4 vị trí. File/hàm: `backend/app/services/learning_service.py: SESSION_WORDS, BATCH_WORDS, build_session_plan(), retry_after_four()`; xử lý đáp án: `backend/app/api/learning.py: _answer_impl()`.
- Dữ liệu phiên và hàng đợi gồm `learning_sessions.steps`, `wrong_word_ids`, `total_steps`, `completed_steps`, `chunk_index`, `chunk_session_index`; `learning_session_items` có `stage`, `status`, `queue_position`, `wrong_count`; `learning_attempts` có `stage`, `answer`, `is_correct`, `xp_awarded`, `combo_after`. File/lớp: `backend/app/models/database.py: LearningSession, LearningSessionItem, LearningAttempt`; migration: `backend/alembic/versions/d1e2f3a4b5c6_add_memrise_learning_sessions.py`, `backend/alembic/versions/d2f3a4b5c6_add_memrise_step_queue_and_chunks.py`.
- Mở bài kế tiếp yêu cầu bài trước đạt ít nhất 80% từ đã biết. File/hàm: `backend/app/services/learning_service.py: lesson_is_unlocked()`; dùng tại `backend/app/api/learning.py: _ensure_unlocked()`.

## 2. Công nghệ

### Backend

| Công nghệ | Phiên bản khai báo | Mục đích | Dẫn chứng |
|---|---:|---|---|
| Python | `3.10` trong image | Ngôn ngữ runtime | `backend/Dockerfile` |
| FastAPI | `0.115.0` | REST API | `backend/requirements.txt`, `backend/app/main.py` |
| Uvicorn | `>=0.32` | Chạy ASGI server | `backend/requirements.txt`, `backend/entrypoint.sh` |
| SQLAlchemy | `2.0.35` | ORM/CSDL | `backend/requirements.txt`, `backend/app/models/database.py` |
| PostgreSQL driver | `psycopg2-binary==2.9.9` | Kết nối PostgreSQL | `backend/requirements.txt`, `backend/app/core/database.py` |
| Pydantic | `2.9.2` | Schema/validation request-response | `backend/requirements.txt`, `backend/app/schemas/` |
| Alembic | `1.13.3` | Migration CSDL | `backend/requirements.txt`, `backend/alembic/` |
| google-genai | `2.0.1` | Phụ thuộc Gemini | `backend/requirements.txt` |
| fugashi/unidic-lite | `1.4.0`/`1.0.8` | Tách từ tiếng Nhật | `backend/requirements.txt`, `backend/app/services/nlp_tokenizer.py` |
| requests/httpx | `2.32.3`/`>=0.27` | HTTP tới dịch vụ ngoài và test API | `backend/requirements.txt`, `backend/app/core/ai.py` |
| pytest | `8.3.3` | Test backend | `backend/requirements.txt`, `backend/pytest.ini` |
| torch/transformers | Không khóa phiên bản | Mô hình/ranker NLP | `backend/requirements.txt`, `backend/app/ml/` |

### Frontend

| Công nghệ | Phiên bản khai báo | Mục đích | Dẫn chứng |
|---|---:|---|---|
| React/react-dom | `^19.2.8` | UI | `frontend/package.json` |
| Vite | `^8.2.2` | Dev server/build | `frontend/package.json`, `frontend/vite.config.ts` |
| TypeScript | `^5.9.3` | Kiểu tĩnh | `frontend/package.json`, `frontend/tsconfig.json` |
| React Router DOM | `^7.18.4` | Routing SPA | `frontend/package.json`, `frontend/src/App.tsx` |
| TanStack React Query | `^5.90.12` | Fetch/cache API | `frontend/package.json`, `frontend/src/` |
| Axios | `^1.13.2` | HTTP client | `frontend/package.json`, `frontend/src/lib/apiClient.ts` |
| Tailwind CSS | `^3.4.18` | Styling | `frontend/package.json`, `frontend/tailwind.config.js` |
| Vitest | `^4.1.11` | Unit/component test | `frontend/package.json`, `frontend/vite.config.ts` |
| Testing Library | React `^16.3.3`, jest-dom `^6.9.1`, user-event `^14.6.7` | Test UI | `frontend/package.json`, `frontend/src/**/*.test.*` |
| Playwright | `^1.64.1` | E2E browser test | `frontend/package.json`, `frontend/playwright.config.ts`, `frontend/tests/` |
| MSW | `^2.15.0` | Mock API trong test | `frontend/package.json`, `frontend/src/mocks/` |
| DOMPurify | `^3.3.1` | Làm sạch HTML hiển thị | `frontend/package.json`, `frontend/src/components/ReadingPanel.tsx`, `frontend/src/components/QuestionCard.tsx` |

## 3. Tổ chức Frontend, Backend, Docker

- Frontend chính nằm ở `frontend/src/`; entry là `frontend/src/main.tsx`, ứng dụng/routing là `frontend/src/App.tsx`, màn hình ở `frontend/src/screens/`, tính năng học ở `frontend/src/features/learn/`, component dùng chung ở `frontend/src/components/`.
- Backend chính nằm ở `backend/app/`; `backend/app/main.py` tạo FastAPI app và include các router; `backend/app/api/` chứa endpoint, `backend/app/services/` chứa nghiệp vụ, `backend/app/models/database.py` chứa ORM model, `backend/app/schemas/` chứa schema, `backend/app/core/` chứa cấu hình/bảo mật/AI.
- Docker development trong `docker-compose.yml` chỉ khai báo container CSDL `db`, image `bitnami/postgresql:latest`, map cổng host `5433` vào container `5432`, volume `pgdata:/var/lib/postgresql/data`. Giá trị credential trong file không được lặp lại trong báo cáo.
- Docker production trong `docker-compose.prod.yml` có 3 service: `db` (`postgres:16`), `backend` build từ `backend/Dockerfile`, `frontend` build từ `frontend/Dockerfile`; mạng là `nihongo-network`; volume CSDL là `pgdata_prod:/var/lib/postgresql/data`; frontend map `80:80`.
- Backend image dùng `python:3.10-slim`, expose `8000`, chạy `backend/entrypoint.sh`. Frontend build dùng `node:20-alpine`, sau đó chạy `nginx:alpine`, expose `80`. File: `backend/Dockerfile`, `frontend/Dockerfile`.
- Thứ tự khai báo khởi động production: `backend` `depends_on: db`; `frontend` `depends_on: backend`. Đây là thứ tự phụ thuộc Compose, không thấy healthcheck chờ CSDL sẵn sàng. File: `docker-compose.prod.yml`.
- Nginx listen cổng 80; `/api/` proxy tới `http://backend:8000`, `/docs` và `/openapi.json` cũng proxy backend; các đường dẫn còn lại phục vụ SPA và fallback về `/index.html`. File: `frontend/nginx.conf`.

## 4. LLM

- Model Gemini thực tế theo giá trị mặc định trong cấu hình là `gemini-2.5-flash`; model có thể bị ghi đè bằng biến môi trường `GEMINI_MODEL`. Model Ollama mặc định là `qwen2.5:7b`; có thể ghi đè bằng `OLLAMA_MODEL`. File: `backend/app/core/config.py`.
- Client thống nhất là `AIUnifiedClient.chat_json()`. Với `AI_PROVIDER=gemini` và có API key, hệ thống thử Gemini OpenAI-compatible; nếu lỗi thì log và fallback sang Ollama. File/hàm: `backend/app/core/ai.py: AIUnifiedClient.chat_json()`.
- Luồng `gemini_only=True` không fallback Ollama và lỗi ngay nếu thiếu key. Luồng gọi rõ cờ này là Sensei chat line. File/hàm: `backend/app/services/chat_line.py: ... ai_client.chat_json(..., gemini_only=True)`; kiểm thử: `backend/tests/test_chat_line.py`.
- Các luồng gọi chung gồm từ vựng, ngữ pháp, dịch, phân tích kỹ năng, đọc hiểu, đọc tùy chỉnh và API AI. Dẫn chứng: `backend/app/services/vocab_service.py`, `backend/app/services/vocab_ai.py`, `backend/app/services/grammar_ai.py`, `backend/app/services/translation_service.py`, `backend/app/services/skill_analysis_service.py`, `backend/app/services/reading_service.py`, `backend/app/services/reading_custom_service.py`, `backend/app/api/ai.py`.
- Timeout mặc định: Gemini 90 giây, Ollama 60 giây. Số lần retry tối đa lấy từ `OLLAMA_MAX_RETRIES`, mặc định 2; vòng lặp thực tế thử `MAX_CONNECTION_RETRIES + 1` lần, backoff Gemini theo `attempt` giây và Ollama theo `attempt` giây. File: `backend/app/core/config.py`, `backend/app/core/ai.py: _call_gemini_openai_compatible(), _call_gemini_with_schema(), _call_ollama()`.
- Làm sạch đầu ra: loại bỏ phần bao JSON/code fence trước `json.loads`; Gemini native dùng `responseMimeType=application/json` và `responseJsonSchema`; Gemini/Ollama đều ném `AIInvalidResponseError` nếu JSON không hợp lệ. File/hàm: `backend/app/core/ai.py: _clean_json_string(), _prepare_gemini_json_schema(), _call_gemini_with_schema(), _call_ollama()`.
- Kiểm định đầu ra sau khi nhận còn nằm ở các service/schema cụ thể, ví dụ Pydantic schema, kiểm tra đáp án và validator. Dẫn chứng: `backend/app/core/validators.py`, `backend/app/schemas/`, `backend/app/services/grammar_ai.py`, `backend/app/services/translation_service.py`.
- Không thống nhất phiên bản model: `backend/test_gemini.py` chứa chuỗi `gemini-3.6-flash`, khác với mặc định `gemini-2.5-flash` trong `backend/app/core/config.py`. Đây là file test/thử trực tiếp, không phải cấu hình runtime được `config.py` sử dụng. Ngoài điểm này, không tìm thấy chuỗi model Gemini/Ollama runtime nào khác ngoài các giá trị trên. Dẫn chứng: `backend/test_gemini.py`, `backend/app/core/config.py`.

## 5. Kiểm thử Backend

- Lệnh đã chạy: `python -m pytest`, thư mục làm việc `backend/`; cấu hình: `backend/pytest.ini` (`testpaths=tests`, `asyncio_mode=auto`, `addopts=-v`).
- Kết quả thật: pytest thu thập `30` test, trong đó `16` module lỗi ở bước collection/import; không có test case nào được chạy đến kết quả pass/fail. Exit code `1`.
- Nguyên nhân nhóm chính: môi trường Python hiện tại thiếu package `sqlalchemy` (`ModuleNotFoundError: No module named 'sqlalchemy'`). Lỗi xuất hiện khi các test import API/model/service, tiêu biểu `backend/tests/test_dashboard_logic.py`, `test_exam_composer.py`, `test_learning_api.py`, `test_nlp_tokenizer.py`, `test_translation.py`, `test_vocab.py`; dependency được khai báo cần có trong `backend/requirements.txt`.
- Không ghi nhận skip và không đo được coverage trong lần chạy này: **KHÔNG TÌM THẤY** lệnh coverage được chạy trong phạm vi kiểm tra này; không suy ra phần trăm bao phủ.
- Không thể kết luận 16 nhóm này là lỗi chức năng của mã; chúng dừng trước khi test chạy do môi trường thiếu dependency. Hướng xử lý tương ứng: cài đúng `backend/requirements.txt` trong môi trường test rồi chạy lại `python -m pytest`.

## 6. Kiểm thử Frontend

- Lệnh test chuẩn đã chạy: `npm test -- --run`, thư mục `frontend/`. Lần chạy trong sandbox bị `spawn EPERM` lúc Vite nạp `vite.config.ts`; đây là lỗi quyền môi trường.
- Lệnh xác minh lại ngoài sandbox: `npx vitest run --reporter=verbose --pool=threads --maxWorkers=1`. Kết quả thật: `43` test files, `129` tests, `129 passed`, `0 failed`, exit code `0`; thời lượng khoảng `136s`.
- Có cảnh báo trong test nhưng không làm fail: `TranslationPracticeScreen.test.tsx` phát cảnh báo React update chưa bọc `act(...)`; `NotebookScreen.test.tsx` in stack trace lỗi mạng được test chủ động mô phỏng. Dẫn chứng: các file test tương ứng.
- Lệnh build: `npm run build`. Kết quả thật: build đạt, `630 modules transformed`, exit code `0`; bundle JS sau minify khoảng `880.56 kB`, có cảnh báo chunk lớn hơn `500 kB`. File cấu hình: `frontend/vite.config.ts`; script: `frontend/package.json`.
- Coverage: **KHÔNG TÌM THẤY** kết quả coverage từ lần chạy này; script test hiện chỉ là `vitest run`, dù package có `@vitest/coverage-v8`. Dẫn chứng: `frontend/package.json`.
- Playwright E2E có cấu hình và 3 file test trong `frontend/tests/`, nhưng không chạy trong lần kiểm tra này vì yêu cầu chỉ chạy bộ test frontend/build hiện có; kết quả E2E: **KHÔNG TÌM THẤY**.

## 7. Màn hình chính

- Shell điều hướng và route nằm tại `frontend/src/App.tsx: App(), AppContent(), getTabFromPath(), navigateTo()`; màn hình được gắn vào `activeTab` trong phần render chính.
- `/today`: `DailyDashboardScreen`; người học xem nhiệm vụ hằng ngày, tiến độ/streak và chọn nhiệm vụ chưa hoàn tất; hệ thống tải dashboard và điều hướng tới màn hình tương ứng. Dẫn chứng: `frontend/src/App.tsx`, `frontend/src/screens/DailyDashboardScreen.tsx`.
- `/learn/beginner`: `LearnScreen(section="beginner")`; người học học Kana, đổi bảng chữ, xem lộ trình/bài; hệ thống trả nội dung Kana và trạng thái bài. Dẫn chứng: `frontend/src/App.tsx`, `frontend/src/features/learn/LearnScreen.tsx`, `frontend/src/features/learn/KanaLearningPath.tsx`.
- `/learn/jlpt`: `LearnScreen(section="jlpt")`; người học chọn N5–N1, nhóm từ vựng/ngữ pháp, mở bài và học/ôn; hệ thống trả catalog, item và phiên học. Dẫn chứng: `frontend/src/App.tsx`, `frontend/src/features/learn/LearnScreen.tsx`, `frontend/src/features/learn/curriculumApi.ts`, `backend/app/api/curriculum.py`, `backend/app/api/learning.py`.
- `/lookup`: `VocabLookupScreen`; người học tìm từ Nhật/đọc/kanji; hệ thống trả nghĩa, cách đọc, ví dụ, chi tiết kanji và có luồng Sensei nếu gọi AI. Dẫn chứng: `frontend/src/screens/VocabLookupScreen.tsx`, `frontend/src/components/VocabLookup/ResultPanel.tsx`, `backend/app/api/lookup.py`, `backend/app/api/vocab.py`.
- `/notebook`: `NotebookScreen`; người học xem/lọc sổ tay, mở chi tiết, đánh dấu đã nhớ/khó; hệ thống trả các mục notebook và trạng thái cập nhật. Dẫn chứng: `frontend/src/screens/NotebookScreen.tsx`, `backend/app/api/notebook.py`.
- `/practice`: `PracticeScreen`; người học chọn loại luyện, chế độ luyện/thi, timer và trả lời câu hỏi; hệ thống sinh câu hỏi, chấm đáp án, hiển thị giải thích/tiến độ. Dẫn chứng: `frontend/src/screens/PracticeScreen.tsx`, `frontend/src/components/QuestionCard.tsx`, `backend/app/api/grammar.py`, `backend/app/api/vocab.py`, `backend/app/api/exams.py`.
- `/reading`: `CustomReadingPractice`; người học dán/tải bài đọc, tạo quiz, làm bài; hệ thống trả passage/câu hỏi, điểm và review. Dẫn chứng: `frontend/src/components/reading/CustomReadingPractice.tsx`, `frontend/src/screens/ReadingExamScreen.tsx`, `frontend/src/screens/ReadingResultScreen.tsx`, `backend/app/api/reading_custom.py`, `backend/app/api/reading.py`.
- `/translation`: `TranslationPracticeScreen`; người học nhập câu dịch, gửi chấm; hệ thống trả điểm rubric, feedback và câu gợi ý. Dẫn chứng: `frontend/src/screens/TranslationPracticeScreen.tsx`, `frontend/src/components/TranslationResultModal.tsx`, `backend/app/api/translation.py`, `backend/app/services/translation_service.py`.
- `/instant-translate`: `InstantTranslator`; người học nhập văn bản và đổi chiều dịch/copy; hệ thống trả bản dịch nhanh hoặc lỗi API/network. Dẫn chứng: `frontend/src/components/translation/InstantTranslator.tsx`, `backend/app/api/instant_translate.py`.
- `/profile`, `/settings`: `ProfileScreen`, `SettingsScreen`; người học xem tiến độ/lịch sử và thay đổi mục tiêu/tài khoản. Dẫn chứng: `frontend/src/App.tsx`, `frontend/src/screens/ProfileScreen.tsx`, `frontend/src/screens/SettingsScreen.tsx`, `backend/app/api/user.py`, `backend/app/api/auth.py`.
- `/admin` và các nhánh `/admin/passages`, `/admin/vocab`, `/admin/grammar`, `/admin/users`, `/admin/import`: chỉ admin qua `AdminRouteGuard`; hệ thống trả CMS passages, câu hỏi, người dùng, import JSON và thống kê. Dẫn chứng: `frontend/src/App.tsx: AdminRouteGuard()`, `frontend/src/screens/AdminPage.tsx`, `backend/app/api/admin.py`.
- Màn hình tô sáng dẫn chứng là màn hình đọc hiểu: `ReadingPanel` tô sáng evidence trong passage bằng dữ liệu `evidence_start/evidence_end` hoặc `evidence_text`; test xác nhận hành vi tại `frontend/src/components/ReadingPanel.test.tsx` (`highlights the evidence in the clean passage`). Cách mở: từ sidebar chọn `Đọc hiểu`, tương ứng route `/reading`; `App.tsx` render `CustomReadingPractice`, sau đó luồng mở `ReadingExamScreen`/`ReadingPanel`. Dẫn chứng: `frontend/src/App.tsx`, `frontend/src/components/ReadingPanel.tsx`, `frontend/src/components/ReadingPanel.test.tsx`.

## 8. Kết luận và hướng phát triển

- Chức năng có bằng chứng chạy được: toàn bộ unit/component test Frontend đã đạt `129/129`; production build đạt; các luồng route, học JLPT/Kana, tra cứu, notebook, luyện tập, đọc hiểu, dịch, dịch nhanh, hồ sơ/cài đặt và admin đều có component/route/API tương ứng. Dẫn chứng tổng hợp: `frontend/src/App.tsx`, `frontend/src/screens/`, `frontend/src/features/`, `backend/app/api/`, kết quả test mục 6.
- Hạn chế 1 — Backend chưa xác nhận được chức năng bằng test do môi trường thiếu `sqlalchemy`; hướng phát triển: chuẩn hóa môi trường CI/Docker theo `backend/requirements.txt`, chạy pytest sau khi cài dependency và xuất coverage. Dẫn chứng: `backend/requirements.txt`, `backend/pytest.ini`, kết quả mục 5.
- Hạn chế 2 — Frontend test có cảnh báo `act(...)` ở `TranslationPracticeScreen.test.tsx`; hướng phát triển: bọc các thao tác gây state update bất đồng bộ bằng `await act(...)`/helper phù hợp và giữ cảnh báo bằng 0. Dẫn chứng: `frontend/src/screens/TranslationPracticeScreen.test.tsx`.
- Hạn chế 3 — Build cảnh báo bundle JS lớn hơn 500 kB; hướng phát triển: lazy-load route/màn hình bằng dynamic import và tách chunk. Dẫn chứng: kết quả `npm run build`, `frontend/src/App.tsx`, `frontend/vite.config.ts`.
- Hạn chế 4 — Cấu hình model không thống nhất giữa `gemini-2.5-flash` runtime và `gemini-3.6-flash` trong file thử; hướng phát triển: dùng một hằng/cấu hình duy nhất, sửa file thử theo model runtime và thêm test kiểm tra cấu hình. Dẫn chứng: `backend/app/core/config.py`, `backend/test_gemini.py`.
- Hạn chế 5 — Compose production chỉ dùng `depends_on`, chưa có healthcheck/điều kiện chờ PostgreSQL sẵn sàng; hướng phát triển: thêm healthcheck cho DB và cơ chế retry/migration rõ ràng khi backend khởi động. Dẫn chứng: `docker-compose.prod.yml`, `backend/entrypoint.sh`.
- Hạn chế 6 — Retry mặc định dùng tên biến `OLLAMA_MAX_RETRIES` nhưng áp dụng cho cả Gemini và Ollama; hướng phát triển: tách cấu hình retry theo provider hoặc đổi tên thành cấu hình chung để tránh hiểu nhầm. Dẫn chứng: `backend/app/core/config.py`, `backend/app/core/ai.py`.
- Hạn chế 7 — Chưa có số liệu coverage từ lần chạy thực tế và E2E chưa được chạy trong phạm vi này; hướng phát triển: bổ sung script CI chạy `vitest --coverage`, pytest-cov nếu được khai báo, và Playwright với backend/frontend đang chạy. Dẫn chứng: `frontend/package.json`, `frontend/playwright.config.ts`, `backend/pytest.ini`.

## Cập nhật kết quả Backend sau khi có database test

- Đã dùng `backend/venv` (Python 3.10.11), cài `backend/requirements.txt`, cài thêm `pytest-cov` chỉ trong virtualenv, tạo database riêng `nihongo_test` trên cổng 5433 và chạy `alembic upgrade head` thành công đến revision `f8a9b0c1d2e3`. Không dùng database ứng dụng; credential không được ghi trong báo cáo.
- Lệnh chạy: `DATABASE_URL=<nihongo_test> .\venv\Scripts\python.exe -m pytest --cov=app --cov-report=term-missing` từ thư mục `backend`.
- Kết quả toàn bộ: `122` test; `93 đạt`, `20 failed`, `9 error`, `0 skipped`; coverage tổng `64%` (`4199` statements, `1519` missed). Có `8 warnings`, chủ yếu deprecation từ pytest-asyncio, Starlette/Pydantic và `app/main.py` dùng `on_event`.
- Nhóm `9 error` và `3 failed` ở `backend/tests/test_exam_submission.py`, `backend/tests/test_learning_api.py`, `backend/tests/test_profile.py`: database sau migration thiếu cột `users.full_name`, trong khi ORM `User` và test insert trường này. Dẫn chứng: `backend/app/models/database.py: User`, `backend/alembic/versions/`, các test nêu trên; lỗi thực tế là `psycopg2.errors.UndefinedColumn`.
- Nhóm grammar có `10 failed`: `backend/tests/test_grammar.py`, `backend/tests/test_grammar_ai_service.py`, `backend/tests/test_grammar_api.py`. Nguyên nhân quan sát được: `GRAMMAR_SAMPLES` có 340 phần tử trong khi test yêu cầu 30–50; validation trả 500/200 thay vì 422 ở một số request; `GrammarQuestionRaw` yêu cầu `complete_sentence` và `target_answer` nhưng fixture không cung cấp; số lần retry AI và số lượng batch trả về không khớp kỳ vọng. Dẫn chứng mã: `backend/app/schemas/question.py`, `backend/app/api/grammar.py`, `backend/app/services/grammar_ai.py`, `backend/app/data/seed_data/`.
- Nhóm exam có `3 failed` trong `backend/tests/test_exam_composer.py` và `backend/tests/test_exams.py`: kết quả generate/compose trả 0 câu thay vì 3 hoặc status/validation không khớp test. Dẫn chứng: `backend/app/services/exam_composer.py`, `backend/app/api/exams.py`.
- Nhóm vocab/AI có `4 failed` trong `backend/tests/test_vocab.py` và `backend/tests/test_vocab_lookup.py`: `options_map` thiếu key `D` gây `KeyError`; output KANJI_IDENTIFY còn marker `【ほん】`; question type không hợp lệ trả 200 thay vì 422; test patch `generate_structured_ai` nhưng hàm này không tồn tại trong `backend/app/services/vocab_service.py`. Dẫn chứng: `backend/app/services/vocab_ai.py`, `backend/app/api/vocab.py`, `backend/app/services/vocab_service.py`.
- Bản chạy này thay thế kết luận trước đó rằng backend chỉ lỗi do thiếu `sqlalchemy`: sau khi cài dependency và migration, test đã chạy thực sự; các lỗi còn lại là lỗi schema/dữ liệu/behavior được nêu theo từng nhóm ở trên.

## Cập nhật nhánh test/improve-coverage

- Nhánh: `test/improve-coverage`; commit: `eac1bcd5be5eb757af8a3bb62fae1f36da1ccc8b`.

### Phương án grammar đã chọn

- Giữ nguyên toàn bộ 340 mẫu trong `backend/scripts/seed_grammars.py: GRAMMAR_SAMPLES`, không xóa/cắt dữ liệu.
- Test tại `backend/tests/test_grammar.py:test_seed_catalog_keeps_all_samples_and_has_valid_unique_records` kiểm tra tối thiểu 30 mẫu, đủ `jlpt_level`, `pattern`, `meaning_vi`, `usage_notes`, cấp độ N3/N4/N5 và khóa `(jlpt_level, pattern)` không trùng.
- `backend/tests/test_seed_grammars.py:test_seed_second_run_is_idempotent` chạy seed hai lần và kiểm tra số bản ghi không đổi.
- `backend/app/api/grammar.py:GrammarQuestionRequest` có `count <= 50`; đây là giới hạn số câu mỗi request, không phải giới hạn catalog 340 mẫu, nên giữ nguyên.

### Bảng trước/sau

| Giai đoạn | Tổng | Đạt | Fail | Error | Skip | Backend coverage | Frontend Statements | Frontend Lines |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Mốc ban đầu | 122 | 93 | 20 | 9 | 0 | 64% (4199 statements) | 38.79% | 43.68% |
| Sau cải thiện | 124 | 124 | 0 | 0 | 0 | 70% (4215 statements, 1258 missed) | 38.79% | 43.68% |

- Migration: `backend/alembic/versions/f9b0c1d2e3f4_add_user_full_name.py` thêm `users.full_name` nullable, có downgrade; đã chạy `alembic upgrade head` trên database test `nihongo_test` cổng 5433 trống thành công.
- Backend cuối: `pytest tests --cov=app --cov-report=term-missing` trong `backend/`; 124 đạt, không fail/error/skip, 10 warning deprecation.
- Frontend baseline: `npx vitest run --coverage`; 43 file, 129/129 đạt, Statements 38.79%, Lines 43.68%. Lần chạy lại bị treo sau Vite khởi tạo trong môi trường hiện tại nên không thay số liệu.
- Build: `npm run build` đạt, 630 modules transformed; cảnh báo bundle JS khoảng 880.56 kB, lớn hơn 500 kB.
- E2E: `npm run test:e2e` đạt 16/16; có cảnh báo proxy `ECONNREFUSED` tới backend dev nhưng test hoàn tất.

### File đã sửa

- Code: `backend/app/api/grammar.py`, `backend/app/schemas/vocab.py`, `backend/app/services/grammar_ai.py`, `backend/app/services/vocab_ai.py`, migration `backend/alembic/versions/f9b0c1d2e3f4_add_user_full_name.py`.
- Test: `backend/tests/test_grammar.py`, `test_grammar_ai_service.py`, `test_grammar_api.py`, `test_vocab.py`, `test_vocab_lookup.py`, `test_exam_composer.py`, `test_exams.py`, `test_learning_api.py`, `test_learning_service.py`, `test_auth_flow_additional.py`.

### Kết luận và hạn chế

- Có bằng chứng chạy được: backend 124/124; frontend baseline 129/129; build đạt; Playwright 16/16; seed grammar 340 mẫu và idempotent.
- Coverage frontend còn thấp (Statements 38.79%, Lines 43.68%), còn nhiều nhánh admin/notebook/reading custom/LLM chưa được test; hướng phát triển là bổ sung test theo file coverage thấp.
- Bundle frontend lớn hơn 500 kB; hướng phát triển là lazy-load route/code splitting tại `frontend/src/App.tsx` và Vite.
- Production Compose chưa có healthcheck DB; hướng phát triển là thêm healthcheck và retry migration tại `docker-compose.prod.yml`/`backend/entrypoint.sh`.
- `OLLAMA_MAX_RETRIES` dùng chung cho Gemini/Ollama; hướng phát triển là tách retry theo provider tại `backend/app/core/config.py` và `backend/app/core/ai.py`.
