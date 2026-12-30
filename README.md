# NihonGo AI

Ứng dụng web học tiếng Nhật và luyện thi JLPT (N5–N1) có hỗ trợ AI.

## Tính năng

- **Học:** nhập môn (kana) và bài học theo cấp độ N5–N1.
- **Tra cứu và sổ tay:** tra từ, Hán Việt, lưu từ vào sổ tay; tra nhanh ngay trong bài đọc.
- **Luyện tập và thi thử:** từ vựng, ngữ pháp, đọc hiểu.
- **Đọc hiểu với tài liệu riêng:** dán chữ hoặc tải ảnh/PDF/Word, hệ thống tách bài, ước tính cấp độ, dùng câu hỏi có sẵn hoặc tạo câu mới, chấm và chỉ dẫn chứng.
- **Dịch:** luyện dịch câu và dịch nhanh.
- **Ôn tập, tiến độ** và **trang quản trị** (bài đọc, từ vựng, ngữ pháp, người dùng, nhập dữ liệu).

## Công nghệ

| Phần | Công nghệ |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS |
| Backend | FastAPI, SQLAlchemy, Alembic |
| Cơ sở dữ liệu | PostgreSQL |
| AI | Gemini, dự phòng Ollama |

## Chạy trên máy

Yêu cầu: Python 3.10, Node.js 20.19 trở lên, Docker.

### 1. Cơ sở dữ liệu

```bash
docker compose up -d
```

PostgreSQL chạy ở cổng `5433`.

### 2. Backend

Tạo file `backend/.env`:

```env
SECRET_KEY=chuoi_ngau_nhien_dai
GEMINI_API_KEY=khoa_gemini_cua_ban
GEMINI_MODEL=gemini-2.5-flash
# Tùy chọn
# DATABASE_URL=postgresql://nihongo_user:nihongo_pass@127.0.0.1:5433/nihongo_ai
# OLLAMA_BASE_URL=http://localhost:11434
# OLLAMA_MODEL=qwen2.5:7b
# Gửi mail: MAIL_SERVER, MAIL_PORT, MAIL_USERNAME, MAIL_PASSWORD, MAIL_FROM, FRONTEND_URL
```

Tạo `SECRET_KEY`: `python -c "import secrets; print(secrets.token_hex(32))"`

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
pip install googletrans deep-translator python-docx
alembic upgrade head
uvicorn app.main:app --reload
```

API chạy tại http://localhost:8000, tài liệu API tại http://localhost:8000/docs.

### 3. Dữ liệu mẫu và tài khoản admin

Chạy trong thư mục `backend`:

```bash
python -m scripts.seed_passages
python -m scripts.seed_grammars
python -m scripts.import_exam_questions
python -m scripts.create_admin
```

### 4. Frontend

```bash
cd frontend
npm install
npm run dev
```

Mở http://localhost:5173. Các yêu cầu `/api` được chuyển tới cổng 8000.

## Kiểm thử

```bash
# backend
pytest -p no:warnings

# frontend
npm test
npm run test:e2e
npm run lint
```

## Triển khai bằng Docker

1. Sao chép `.env.production.example` thành `.env`, điền giá trị thật và thêm dòng `SECRET_KEY=...`.
2. Chạy:

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

Không commit file `.env` lên Git.

## Thành viên

- Nguyễn Như Quỳnh
- Nguyễn Thị Thanh Phúc
- Hồ Nguyễn Thảo Nguyên