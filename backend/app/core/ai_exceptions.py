"""
ai_exceptions.py — dùng chung cho mọi provider (Ollama, Gemini, sau này
thêm provider nào khác cũng chỉ cần raise đúng 2 exception này).

CODE CÓ THỂ CHẠY
"""


class AIConnectionError(Exception):
    """Không kết nối được / timeout / lỗi HTTP từ provider."""


class AIInvalidResponseError(Exception):
    """Provider trả về nhưng content không parse được thành JSON hợp lệ."""