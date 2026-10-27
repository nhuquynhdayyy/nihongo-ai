"""
config.py — Cấu hình tập trung cho AI (Gemini & Ollama fallback).
"""

import os
from dotenv import load_dotenv

load_dotenv()

class Settings:
    # Cấu hình AI Provider ("gemini" hoặc "ollama")
    AI_PROVIDER: str = os.getenv("AI_PROVIDER", "gemini")

    # Cấu hình Gemini
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    GEMINI_TIMEOUT_SECONDS: float = float(os.getenv("GEMINI_TIMEOUT_SECONDS") or 90.0)
    GEMINI_BASE_URL: str = os.getenv(
        "GEMINI_BASE_URL",
        "https://generativelanguage.googleapis.com/v1beta/openai"
    )
    GEMINI_NATIVE_BASE_URL: str = os.getenv(
        "GEMINI_NATIVE_BASE_URL",
        "https://generativelanguage.googleapis.com/v1beta"
    )

    # Cấu hình Ollama local
    OLLAMA_BASE_URL: str = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
    OLLAMA_MODEL: str = os.getenv("OLLAMA_MODEL", "qwen2.5:7b")

    # Timeout & Retry
    OLLAMA_TIMEOUT_SECONDS: float = float(os.getenv("OLLAMA_TIMEOUT_SECONDS") or 60.0)
    MAX_CONNECTION_RETRIES: int = int(os.getenv("OLLAMA_MAX_RETRIES") or 2)

    TEMPERATURE_GENERATION: float = float(os.getenv("TEMPERATURE_GENERATION") or 0.6)
    TEMPERATURE_EVALUATION: float = float(os.getenv("TEMPERATURE_EVALUATION") or 0.15)


settings = Settings()
