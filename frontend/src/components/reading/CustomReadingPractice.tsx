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
                className="mx-0.5 border-b-4 border-bauhaus-foreground bg-bauhaus-yellow px-1.5 py-0.5 font-black text-bauhaus-foreground"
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
    <div className="mx-auto max-w-7xl font-sans text-bauhaus-foreground">
      <h2 className="hidden" aria-hidden="true">
        Luyện Đọc Hiểu Tương Tác & Trích Xuất Dẫn Chứng AI
      </h2>

      <div className="mb-4 flex items-center gap-3 text-xl font-black">
        <span className="grid h-9 w-9 place-items-center rounded-full border-2 border-bauhaus-foreground bg-bauhaus-yellow text-base">1</span>
        <span>Bạn có bài đọc nào?</span>
      </div>

      {/* Khung dán bài đọc & Tải file */}
      {!quiz && (
        <>
      <div className="mb-6 grid gap-5 rounded-[22px] border-4 border-bauhaus-foreground bg-white p-4 shadow-hard lg:grid-cols-[minmax(0,1fr)_380px] lg:p-5">
        <div className="rounded-[20px] border-4 border-dashed border-bauhaus-foreground p-4">
        <div className="mb-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <label className="font-black uppercase">
            Dán đoạn văn tiếng Nhật hoặc tải tệp tài liệu:
          </label>
          <div>
            <label
              className={`inline-block rounded-2xl border-4 border-dashed border-bauhaus-foreground px-4 py-2 text-sm font-black transition ${uploading ? "cursor-not-allowed bg-gray-200" : "cursor-pointer bg-bauhaus-yellow hover:-translate-y-0.5 active:translate-y-0"}`}
            >
              {uploading ? "⏳ Đang trích xuất chữ..." : "📁 Tải ảnh / PDF / Word"}
              <input
                type="file"
                accept="image/*,.pdf,.docx"
                className="hidden"
                disabled={uploading}
                onChange={handleFileUpload}
              />
            </label>
          </div>
        </div>

        <textarea
          rows={6}
          className="w-full resize-y border-4 border-bauhaus-foreground p-3 text-[15px] leading-relaxed focus:ring-2 focus:ring-bauhaus-blue"
          placeholder="Dán đoạn tin tức, email, bài đọc sách báo tiếng Nhật vào đây hoặc bấm 'Tải ảnh / PDF / Word'..."
          value={passageInput}
          onChange={(e) => setPassageInput(e.target.value)}
        />
        <div className="mt-1 text-right text-sm font-bold text-gray-500">{passageInput.length} ký tự</div>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label className="font-black">Cấp độ mục tiêu:</label>
          <select
            value={jlptLevel}
            onChange={(e) => setJlptLevel(e.target.value)}
            className="border-4 border-bauhaus-foreground bg-white px-3 py-2 text-sm font-bold focus:ring-2 focus:ring-bauhaus-blue"
          >
            <option value="N1">JLPT N1</option>
            <option value="N2">JLPT N2</option>
            <option value="N3">JLPT N3</option>
          </select>

          <button
            onClick={handleGenerate}
            disabled={loading || uploading}
            className="hidden"
          >
            {loading ? "AI đang tạo câu hỏi..." : "Tạo câu hỏi trắc nghiệm"}
          </button>
        </div>
        </div>

        <aside className="border-4 border-bauhaus-foreground bg-[#f4f1e9] p-5 shadow-hard">
          <h3 className="mb-4 text-xl font-black">Phiếu đọc hiểu</h3>
          <div className="border-t-2 border-dashed border-gray-400">
            <div className="flex justify-between border-b-2 border-dashed border-gray-300 py-3 font-bold"><span>Độ dài</span><strong>{passageInput.length} ký tự</strong></div>
            <div className="flex justify-between border-b-2 border-dashed border-gray-300 py-3 font-bold"><span>Đọc khoảng</span><strong>~{Math.max(1, Math.ceil(passageInput.length / 180))} phút</strong></div>
            <div className="flex justify-between border-b-2 border-dashed border-gray-300 py-3 font-bold"><span>Cấp độ</span><strong>JLPT {jlptLevel}</strong></div>
            <div className="flex justify-between border-b-2 border-dashed border-gray-300 py-3 font-bold"><span>Kiểu câu hỏi</span><strong>Ý chính</strong></div>
            <div className="flex justify-between border-b-2 border-dashed border-gray-300 py-3 font-bold"><span>Số câu</span><strong>1 câu</strong></div>
          </div>
          <button onClick={handleGenerate} disabled={loading || uploading || !passageInput.trim()} className="mt-5 w-full border-4 border-bauhaus-foreground bg-bauhaus-blue px-4 py-4 text-base font-black text-bauhaus-foreground shadow-hard disabled:cursor-not-allowed disabled:opacity-50">
            {loading ? "AI đang tạo câu hỏi..." : "Tạo câu hỏi trắc nghiệm"}
          </button>
          <p className="mt-3 text-sm text-gray-600">Cần có bài đọc (dán chữ hoặc tải tệp) thì nút mới bật.</p>
        </aside>
      </div>
        </>
      )}

      {/* Hiển thị lỗi nếu có */}
      {error && (
        <div className="mb-5 border-4 border-bauhaus-foreground bg-bauhaus-red p-3 font-bold text-white shadow-hard">
          {error}
        </div>
      )}

      {/* Khu vực làm bài trắc nghiệm (hiển thị khi đã có quiz) */}
      {quiz && (
        <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          
          {/* CỘT TRÁI: ĐOẠN VĂN GỐC & HIGHLIGHT */}
          <div className="border-4 border-bauhaus-foreground bg-white p-5 shadow-hard">
            <h3 className="mb-4 text-lg font-black uppercase">Bài đọc tiếng Nhật</h3>
            <div className="whitespace-pre-wrap text-base leading-loose">
              {renderPassageWithHighlight(quiz.passage, result?.evidence_quote)}
            </div>

            {quiz.hint && !result && (
              <div className="mt-5 border-4 border-bauhaus-foreground bg-bauhaus-yellow p-3 text-sm font-medium">
                <strong>Gợi ý từ AI:</strong> {quiz.hint}
              </div>
            )}
          </div>

          {/* CỘT PHẢI: CÂU HỎI, CÁC LỰA CHỌN VÀ GIẢI THÍCH */}
          <div className="border-4 border-bauhaus-foreground bg-white p-5 shadow-hard">
            <div className="mb-3 flex items-center justify-between">
              <span className="border-2 border-bauhaus-foreground bg-bauhaus-blue px-2 py-1 text-sm font-black text-white">
                Đề bài cấp độ {quiz.jlpt_level}
              </span>
            </div>

            <p className="mb-4 text-base font-black">
              {quiz.question_text}
            </p>

            {/* Danh sách 4 lựa chọn */}
            <div className="flex flex-col gap-3">
              {quiz.options.map((opt) => {
                let optionClass = "border-bauhaus-foreground bg-white text-bauhaus-foreground hover:bg-bauhaus-yellow";

                // Đã click chọn trước khi nộp
                if (selectedOption === opt.key) {
                  optionClass = "border-bauhaus-foreground bg-bauhaus-blue text-white";
                }

                // Trạng thái sau khi có kết quả
                if (result) {
                  if (opt.key === result.correct_option) {
                    optionClass = "border-bauhaus-foreground bg-bauhaus-yellow text-bauhaus-foreground";
                  } else if (selectedOption === opt.key && !result.is_correct) {
                    optionClass = "border-bauhaus-foreground bg-bauhaus-red text-white";
                  }
                }

                return (
                  <button
                    key={opt.key}
                    disabled={!!result}
                    onClick={() => setSelectedOption(opt.key)}
                    className={`border-4 px-4 py-3 text-left text-[15px] font-black leading-normal shadow-hard transition hover:-translate-y-0.5 active:translate-y-0 disabled:cursor-default disabled:shadow-none ${optionClass}`}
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
                className="mt-5 w-full border-4 border-bauhaus-foreground bg-bauhaus-red p-3 text-[15px] font-black text-white shadow-hard transition hover:-translate-y-0.5 active:translate-y-0 disabled:cursor-not-allowed disabled:bg-gray-400 disabled:shadow-none"
              >
                {evaluating ? "AI đang chấm và tìm dẫn chứng..." : "Nộp bài kiểm tra"}
              </button>
            ) : (
              /* Khối kết quả phân tích & Dẫn chứng */
              <div className="mt-5 border-4 border-bauhaus-foreground bg-white p-4 shadow-hard">
                <h4 className={`mb-3 text-base font-black ${result.is_correct ? "text-green-700" : "text-red-700"}`}>
                  {result.is_correct ? "✓ Chính xác! Bạn đã chọn đúng đáp án." : `✗ Chưa chính xác. Đáp án đúng là ${result.correct_option}.`}
                </h4>

                <div className="mb-3 text-sm">
                  <strong>Dẫn chứng trong bài:</strong>
                  <div className="mt-2 border-4 border-bauhaus-foreground bg-bauhaus-yellow p-3 font-bold text-bauhaus-foreground">
                    "{result.evidence_quote}"
                  </div>
                  <div className="mt-2 italic text-gray-600">
                    Dịch nghĩa: {result.evidence_vi}
                  </div>
                </div>

                <div className="text-sm leading-relaxed">
                  <strong>Phân tích chi tiết:</strong>
                  <p className="mt-2 whitespace-pre-line">{result.explanation}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
