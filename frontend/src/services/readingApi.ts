export interface ReadingOption {
  key: string;
  content: string;
}

export interface CustomReadingQuizResponse {
  passage: string;
  jlpt_level: string;
  question_text: string;
  options: ReadingOption[];
  correct_option: string;
  hint?: string;
}

export interface CustomReadingEvaluateResponse {
  is_correct: boolean;
  user_choice: string;
  correct_option: string;
  evidence_quote: string;
  evidence_vi: string;
  explanation: string;
}

// Gọi API sinh câu hỏi trắc nghiệm từ đoạn văn
export async function generateCustomQuiz(
  passage: string,
  jlptLevel: string = "N2"
): Promise<CustomReadingQuizResponse> {
  const response = await fetch("/api/reading/custom/generate-quiz", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ passage, jlpt_level: jlptLevel }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || "Không thể tạo câu hỏi từ đoạn văn.");
  }
  return response.json();
}

// Gọi API nộp bài và trích xuất dẫn chứng
export async function evaluateCustomQuiz(payload: {
  passage: string;
  question_text: string;
  options: ReadingOption[];
  correct_option: string;
  user_choice: string;
}): Promise<CustomReadingEvaluateResponse> {
  const response = await fetch("/api/reading/custom/evaluate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || "Lỗi khi nộp bài và trích xuất dẫn chứng.");
  }
  return response.json();
}

// Gọi API upload file để trích xuất văn bản tiếng Nhật
export async function extractPassageFromFile(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch("/api/reading/custom/extract-file", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || "Không thể trích xuất văn bản từ tệp tin.");
  }

  const data = await response.json();
  return data.passage;
}