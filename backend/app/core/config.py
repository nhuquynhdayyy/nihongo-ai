"""
config.py — Cấu hình tập trung, CHỈ dành cho Ollama local. Đọc từ biến
môi trường (xem .env.example) để không phải sửa code khi đổi máy.

CODE CÓ THỂ CHẠY
"""

import os

from dotenv import load_dotenv

load_dotenv()  # đọc file .env ở thư mục chạy uvicorn (xem .env.example)

class Settings:
    OLLAMA_BASE_URL: str = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
    OLLAMA_MODEL: str = os.getenv("OLLAMA_MODEL", "nihongo-qwen")

    # Timeout: nếu giá trị rỗng hoặc sai kiểu thì fallback về giá trị mặc định 180.0s (3 phút)
    OLLAMA_TIMEOUT_SECONDS: float = float(os.getenv("OLLAMA_TIMEOUT_SECONDS") or 180.0)
    MAX_CONNECTION_RETRIES: int = int(os.getenv("OLLAMA_MAX_RETRIES") or 2)

    TEMPERATURE_GENERATION: float = float(os.getenv("TEMPERATURE_GENERATION") or 0.6)
    TEMPERATURE_EVALUATION: float = float(os.getenv("TEMPERATURE_EVALUATION") or 0.15)

settings = Settings()