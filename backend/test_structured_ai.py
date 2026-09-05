from pydantic import BaseModel
from app.core.ai import generate_structured_ai

# Schema mẫu cho 1 câu trắc nghiệm JLPT
class JLPTQuestionSample(BaseModel):
    question: str
    options: list[str]
    correct_option: str
    explanation: str

test_prompt = "Hãy tạo 1 câu hỏi trắc nghiệm kiểm tra cách dùng trợ từ cấp độ N3."

print("Đang gọi AI sinh dữ liệu có cấu trúc...")
result = generate_structured_ai(
    prompt=test_prompt,
    response_schema=JLPTQuestionSample
)

print("\n--- KẾT QUẢ ĐÃ ĐƯỢC PARSE THÀNH PYDANTIC OBJECT ---")
print("Câu hỏi:", result.question)
print("Các lựa chọn:", result.options)
print("Đáp án đúng:", result.correct_option)
print("Giải thích:", result.explanation)