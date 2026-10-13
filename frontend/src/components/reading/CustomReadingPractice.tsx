import React, { useState } from "react";
import {
  generateCustomQuiz,
  evaluateCustomQuiz,
  extractPassageFromFile,
  CustomReadingQuizResponse,
  CustomReadingEvaluateResponse,
} from "../../services/readingApi";

export const CustomReadingPractice: React.FC = () => {
  const [passageInput, setPassageInput] = useState<string>("" );
  const [jlptLevel, setJlptLevel] = useState<string>("N2");
  const [loading, setLoading] = useState<boolean>(false);
  const [evaluating, setEvaluating] = useState<boolean>(false);
  const [uploading, setUploading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [quiz, setQuiz] = useState<CustomReadingQuizResponse | null>(null);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [result, setResult] = useState<CustomReadingEvaluateResponse | null>(null);

  // Xử lý tải và trích xuất file (Ảnh / PDF / Word)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError(null);

    try {
      const extractedText = await extractPassageFromFile(file);
      setPassageInput(extractedText);
    } catch (err: any) {
      setError(err.message || "Không thể đọc văn bản từ tệp này.");
    } finally {
      setUploading(false);
      e.target.value = ""; // Reset input để có thể chọn lại cùng một file nếu cần
    }
  };

  // 1. Xử lý tạo câu hỏi trắc nghiệm
  const handleGenerate = async () => {
    if (!passageInput.trim()) {
      setError("Vui lòng dán một đoạn văn bản tiếng Nhật hoặc tải tệp lên trước.");
      return;
    }
    setError(null);
    setLoading(true);
    setQuiz(null);
    setSelectedOption(null);
    setResult(null);

    try {
      const data = await generateCustomQuiz(passageInput, jlptLevel);
      setQuiz(data);
    } catch (err: any) {
      setError(err.message || "Đã xảy ra lỗi khi tạo câu hỏi.");
    } finally {
      setLoading(false);
    }
  };

  // 2. Xử lý nộp bài & nhận dẫn chứng
  const handleSubmitAnswer = async () => {
    if (!quiz || !selectedOption) return;
    setError(null);
    setEvaluating(true);

    try {
      const evalData = await evaluateCustomQuiz({
        passage: quiz.passage,
        question_text: quiz.question_text,
        options: quiz.options,
        correct_option: quiz.correct_option,
        user_choice: selectedOption,
      });
      setResult(evalData);
    } catch (err: any) {
      setError(err.message || "Đã xảy ra lỗi trong quá trình chấm bài.");
    } finally {
      setEvaluating(false);
    }
  };

  // 3. Hàm tự động highlight câu dẫn chứng trong đoạn văn gốc
  const renderPassageWithHighlight = (passage: string, quote?: string) => {
    if (!quote || !passage.includes(quote)) {
      return <span>{passage}</span>;
    }
    const parts = passage.split(quote);
    return (
      <span>
        {parts.map((part, index) => (
          <React.Fragment key={index}>
            {part}
            {index < parts.length - 1 && (
              <mark
                style={{
                  backgroundColor: "#fef08a",
                  color: "#854d0e",
                  fontWeight: "bold",
                  padding: "2px 6px",
                  borderRadius: "4px",
                  borderBottom: "2px solid #eab308",
                }}
                title="Dẫn chứng AI trích xuất"
              >
                {quote}
              </mark>
            )}
          </React.Fragment>
        ))}
      </span>
    );
  };

  return (
    <div style={{ maxWidth: "1100px", margin: "20px auto", padding: "20px", fontFamily: "sans-serif" }}>
      <h2 style={{ borderBottom: "2px solid #2563eb", paddingBottom: "10px", color: "#1e293b" }}>
        Luyện Đọc Hiểu Tương Tác & Trích Xuất Dẫn Chứng AI
      </h2>

      {/* Khung dán bài đọc & Tải file */}
      <div style={{ marginBottom: "24px", background: "#f8fafc", padding: "16px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
          <label style={{ fontWeight: "bold", color: "#334155" }}>
            Dán đoạn văn tiếng Nhật hoặc tải tệp tài liệu:
          </label>
          <div>
            <label
              style={{
                display: "inline-block",
                padding: "6px 14px",
                backgroundColor: uploading ? "#e2e8f0" : "#ffffff",
                border: "1.5px dashed #3b82f6",
                borderRadius: "6px",
                cursor: uploading ? "not-allowed" : "pointer",
                fontSize: "13px",
                fontWeight: "bold",
                color: "#1d4ed8",
                transition: "all 0.2s",
              }}
            >
              {uploading ? "⏳ Đang trích xuất chữ..." : "📁 Tải ảnh / PDF / Word"}
              <input
                type="file"
                accept="image/*,.pdf,.docx"
                style={{ display: "none" }}
                disabled={uploading}
                onChange={handleFileUpload}
              />
            </label>
          </div>
        </div>

        <textarea
          rows={6}
          style={{
            width: "100%",
            padding: "12px",
            borderRadius: "6px",
            border: "1px solid #cbd5e1",
            fontSize: "15px",
            lineHeight: "1.6",
            boxSizing: "border-box",
          }}
          placeholder="Dán đoạn tin tức, email, bài đọc sách báo tiếng Nhật vào đây hoặc bấm 'Tải ảnh / PDF / Word'..."
          value={passageInput}
          onChange={(e) => setPassageInput(e.target.value)}
        />

        <div style={{ display: "flex", gap: "12px", marginTop: "12px", alignItems: "center" }}>
          <label style={{ fontWeight: "bold", color: "#475569" }}>Cấp độ mục tiêu:</label>
          <select
            value={jlptLevel}
            onChange={(e) => setJlptLevel(e.target.value)}
            style={{ padding: "8px 14px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "14px" }}
          >
            <option value="N1">JLPT N1</option>
            <option value="N2">JLPT N2</option>
            <option value="N3">JLPT N3</option>
          </select>

          <button
            onClick={handleGenerate}
            disabled={loading || uploading}
            style={{
              padding: "8px 24px",
              backgroundColor: "#2563eb",
              color: "#fff",
              border: "none",
              borderRadius: "6px",
              cursor: loading || uploading ? "not-allowed" : "pointer",
              fontWeight: "bold",
              fontSize: "14px",
            }}
          >
            {loading ? "AI đang tạo câu hỏi..." : "Tạo câu hỏi trắc nghiệm"}
          </button>
        </div>
      </div>

      {/* Hiển thị lỗi nếu có */}
      {error && (
        <div style={{ padding: "12px", backgroundColor: "#fee2e2", color: "#b91c1c", borderRadius: "6px", marginBottom: "20px" }}>
          {error}
        </div>
      )}

      {/* Khu vực làm bài trắc nghiệm (hiển thị khi đã có quiz) */}
      {quiz && (
        <div style={{ display: "grid", gridTemplateColumns: "1.1fr 1fr", gap: "24px" }}>
          
          {/* CỘT TRÁI: ĐOẠN VĂN GỐC & HIGHLIGHT */}
          <div style={{ padding: "20px", backgroundColor: "#ffffff", borderRadius: "8px", border: "1px solid #e2e8f0", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
            <h3 style={{ marginTop: 0, color: "#0f172a", fontSize: "17px" }}>Bài đọc tiếng Nhật</h3>
            <div style={{ lineHeight: "1.9", fontSize: "16px", color: "#1e293b", whiteSpace: "pre-wrap" }}>
              {renderPassageWithHighlight(quiz.passage, result?.evidence_quote)}
            </div>

            {quiz.hint && !result && (
              <div style={{ marginTop: "20px", padding: "12px", backgroundColor: "#ecfdf5", color: "#065f46", borderRadius: "6px", fontSize: "14px" }}>
                <strong>Gợi ý từ AI:</strong> {quiz.hint}
              </div>
            )}
          </div>

          {/* CỘT PHẢI: CÂU HỎI, CÁC LỰA CHỌN VÀ GIẢI THÍCH */}
          <div style={{ padding: "20px", backgroundColor: "#ffffff", borderRadius: "8px", border: "1px solid #e2e8f0", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
              <span style={{ fontSize: "13px", fontWeight: "bold", color: "#2563eb", background: "#dbeafe", padding: "2px 8px", borderRadius: "4px" }}>
                Đề bài cấp độ {quiz.jlpt_level}
              </span>
            </div>

            <p style={{ fontWeight: "bold", fontSize: "16px", color: "#0f172a", marginBottom: "16px" }}>
              {quiz.question_text}
            </p>

            {/* Danh sách 4 lựa chọn */}
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {quiz.options.map((opt) => {
                let btnBg = "#f8fafc";
                let btnBorder = "#cbd5e1";
                let textColor = "#1e293b";

                // Đã click chọn trước khi nộp
                if (selectedOption === opt.key) {
                  btnBg = "#eff6ff";
                  btnBorder = "#2563eb";
                  textColor = "#1d4ed8";
                }

                // Trạng thái sau khi có kết quả
                if (result) {
                  if (opt.key === result.correct_option) {
                    btnBg = "#dcfce7";
                    btnBorder = "#16a34a";
                    textColor = "#15803d";
                  } else if (selectedOption === opt.key && !result.is_correct) {
                    btnBg = "#fee2e2";
                    btnBorder = "#dc2626";
                    textColor = "#b91c1c";
                  }
                }

                return (
                  <button
                    key={opt.key}
                    disabled={!!result}
                    onClick={() => setSelectedOption(opt.key)}
                    style={{
                      textAlign: "left",
                      padding: "12px 16px",
                      borderRadius: "8px",
                      border: `2px solid ${btnBorder}`,
                      backgroundColor: btnBg,
                      color: textColor,
                      cursor: result ? "default" : "pointer",
                      fontSize: "15px",
                      lineHeight: "1.5",
                      transition: "all 0.2s",
                    }}
                  >
                    <strong>{opt.key}.</strong> {opt.content}
                  </button>
                );
              })}
            </div>

            {/* Nút nộp bài */}
            {!result ? (
              <button
                onClick={handleSubmitAnswer}
                disabled={!selectedOption || evaluating}
                style={{
                  marginTop: "20px",
                  width: "100%",
                  padding: "12px",
                  backgroundColor: selectedOption ? "#16a34a" : "#94a3b8",
                  color: "#fff",
                  border: "none",
                  borderRadius: "6px",
                  fontWeight: "bold",
                  fontSize: "15px",
                  cursor: selectedOption && !evaluating ? "pointer" : "not-allowed",
                }}
              >
                {evaluating ? "AI đang chấm và tìm dẫn chứng..." : "Nộp bài kiểm tra"}
              </button>
            ) : (
              /* Khối kết quả phân tích & Dẫn chứng */
              <div style={{ marginTop: "20px", padding: "16px", backgroundColor: "#f8fafc", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                <h4 style={{ margin: "0 0 12px 0", fontSize: "16px", color: result.is_correct ? "#16a34a" : "#dc2626" }}>
                  {result.is_correct ? "✓ Chính xác! Bạn đã chọn đúng đáp án." : `✗ Chưa chính xác. Đáp án đúng là ${result.correct_option}.`}
                </h4>

                <div style={{ marginBottom: "12px", fontSize: "14px" }}>
                  <strong style={{ color: "#334155" }}>Dẫn chứng trong bài:</strong>
                  <div style={{ padding: "10px", backgroundColor: "#fef9c3", borderRadius: "6px", marginTop: "6px", color: "#854d0e", fontWeight: 500 }}>
                    "{result.evidence_quote}"
                  </div>
                  <div style={{ color: "#64748b", marginTop: "6px", fontStyle: "italic" }}>
                    Dịch nghĩa: {result.evidence_vi}
                  </div>
                </div>

                <div style={{ fontSize: "14px", lineHeight: "1.6", color: "#334155" }}>
                  <strong>Phân tích chi tiết:</strong>
                  <p style={{ margin: "6px 0 0 0", whiteSpace: "pre-line" }}>{result.explanation}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};