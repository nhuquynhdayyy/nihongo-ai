import React, { useState } from "react";
import ClickToLookup from "../VocabLookup/ClickToLookup";
import {
  analyzeReading,
  generateQuestionSet,
  evaluateCustomQuiz,
  extractPassageFromFile,
  AnalyzedPassage,
  SetQuestion,
  CustomReadingEvaluateResponse,
} from "../../services/readingApi";

const LEVELS = ["N5", "N4", "N3", "N2", "N1"];
const BOX = "border-4 border-bauhaus-foreground bg-white p-5 shadow-hard";
const BTN = "border-4 border-bauhaus-foreground px-4 py-3 text-left font-black shadow-hard disabled:cursor-default disabled:opacity-60";

// Tô vàng các câu dẫn chứng ngay trên bài đọc (nhiều câu được BE nối bằng " ／ ")
const highlight = (passage: string, evidence = "") => {
  const ranges = evidence
    .split(" ／ ")
    .map((q) => q.trim())
    .filter(Boolean)
    .map((q) => [passage.indexOf(q), q.length])
    .filter(([start]) => start >= 0)
    .sort((a, b) => a[0] - b[0]);
  const parts: React.ReactNode[] = [];
  let end = 0;
  ranges.forEach(([start, length]) => {
    if (start < end) return;
    parts.push(passage.slice(end, start));
    end = start + length;
    parts.push(<mark key={start} className="bg-bauhaus-yellow">{passage.slice(start, end)}</mark>);
  });
  parts.push(passage.slice(end));
  return parts;
};

export const CustomReadingPractice: React.FC<{ targetLevel?: string }> = ({ targetLevel }) => {
  const [text, setText] = useState("");
  const [passages, setPassages] = useState<AnalyzedPassage[]>([]);
  const [picked, setPicked] = useState(0);
  const [questions, setQuestions] = useState<SetQuestion[]>([]);
  const [choices, setChoices] = useState<Record<number, string>>({});
  const [results, setResults] = useState<CustomReadingEvaluateResponse[]>([]);
  const [focused, setFocused] = useState(0); // câu đang được tô dẫn chứng
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const current = passages[picked];
  const harder = current && targetLevel && LEVELS.indexOf(current.jlpt_level) > LEVELS.indexOf(targetLevel);

  const run = async (label: string, task: () => Promise<void>) => {
    setBusy(label);
    setError("");
    try {
      await task();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đã xảy ra lỗi.");
    } finally {
      setBusy("");
    }
  };

  const upload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) run("Đang trích xuất chữ...", async () => setText(await extractPassageFromFile(file)));
  };

  const analyze = () => run("Đang phân tích bài đọc...", async () => {
    const { passages: found } = await analyzeReading(text);
    setPassages(found);
    setPicked(0);
  });

  const generate = () => run("Đang chuẩn bị câu hỏi...", async () => {
    setQuestions((await generateQuestionSet(current)).questions);
  });

  const submit = () => run("Đang chấm và tìm dẫn chứng...", async () => {
    setFocused(0);
    setResults(await Promise.all(questions.map((q, i) => evaluateCustomQuiz({
      passage: current.passage,
      question_text: q.question_text,
      options: q.options,
      correct_option: q.correct_option,
      user_choice: choices[i],
    }))));
  });

  const reset = () => {
    setPassages([]);
    setQuestions([]);
    setChoices({});
    setResults([]);
    setError("");
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5 font-sans text-bauhaus-foreground">
      {passages.length === 0 && (
        <div className={BOX}>
          <h2 className="mb-3 text-xl font-black">Đọc hiểu: bạn có bài đọc nào?</h2>
          <label className={`${BTN} mb-3 inline-block cursor-pointer bg-bauhaus-yellow`}>
            📁 Tải ảnh / PDF / Word
            <input type="file" className="hidden" accept="image/*,.pdf,.docx" disabled={!!busy} onChange={upload} />
          </label>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={10}
            placeholder="Dán bài đọc tiếng Nhật vào đây..." className="w-full border-4 border-bauhaus-foreground p-4" />
          <button onClick={analyze} disabled={!!busy || text.trim().length < 20} className={`${BTN} mt-3 bg-bauhaus-blue`}>
            Phân tích bài đọc
          </button>
        </div>
      )}

      {current && questions.length === 0 && (
        <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr]">
          <div className="flex flex-col gap-3">
            <h3 className="font-black">Tìm thấy {passages.length} bài đọc, chọn một bài:</h3>
            {passages.map((p, i) => (
              <button key={i} onClick={() => setPicked(i)} disabled={!!busy} className={`${BTN} ${i === picked ? "bg-bauhaus-yellow" : "bg-white"}`}>
                {p.title}
                <span className="block text-sm font-bold">
                  Ước tính {p.jlpt_level} · {p.passage.length} ký tự · {p.questions.length ? `${p.questions.length} câu có sẵn` : "AI sẽ tạo câu hỏi"}
                </span>
              </button>
            ))}
            <button onClick={reset} disabled={!!busy} className={`${BTN} bg-white`}>Đổi tài liệu</button>
          </div>
          <div className={BOX}>
            {harder && <p className="mb-3 font-bold">Bài này khó hơn mục tiêu {targetLevel} của bạn.</p>}
            <p className="mb-2 text-sm">Sửa lại nếu chữ trích xuất bị sai:</p>
            <textarea value={current.passage} rows={12} disabled={!!busy}
              onChange={(e) => setPassages(passages.map((p, i) => (i === picked ? { ...p, passage: e.target.value } : p)))}
              className="w-full border-2 border-bauhaus-foreground p-3" />
            <button onClick={generate} disabled={!!busy} className={`${BTN} mt-3 bg-bauhaus-blue`}>Làm bài</button>
          </div>
        </div>
      )}

      {questions.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className={`${BOX} lg:sticky lg:top-4 lg:max-h-[80vh] lg:self-start lg:overflow-y-auto`}>
            <p className="mb-3 text-sm font-bold">Bôi đen hoặc nhấp đúp vào từ trong bài để tra nghĩa.</p>
            {results.length > 1 && <p className="mb-3 text-sm">Đang tô dẫn chứng của câu {focused + 1}. Bấm vào câu khác để đổi.</p>}
            <ClickToLookup className="whitespace-pre-wrap leading-loose">
              {highlight(current.passage, results[focused]?.evidence_quote)}
            </ClickToLookup>
          </div>
          <div className="space-y-5">
            {questions.map((q, i) => (
              <div key={i} className={BOX} onClick={() => setFocused(i)}>
                <p className="text-sm font-bold">Câu {i + 1} · {q.question_type}{q.answer_source === "ai" && " · Đáp án do AI xác định"}</p>
                <p className="my-3 font-black">{q.question_text}</p>
                <div className="flex flex-col gap-2">
                  {q.options.map((o) => {
                    const done = results[i];
                    const color = done
                      ? o.key === done.correct_option ? "bg-bauhaus-matcha" : o.key === choices[i] ? "bg-bauhaus-red" : "bg-white"
                      : o.key === choices[i] ? "bg-bauhaus-yellow" : "bg-white";
                    return (
                      <button key={o.key} disabled={!!done || !!busy} onClick={() => setChoices({ ...choices, [i]: o.key })} className={`${BTN} ${color}`}>
                        {o.key}. {o.content}
                      </button>
                    );
                  })}
                </div>
                {results[i] && (
                  <div className="mt-3 space-y-2 text-sm">
                    <p className="font-black">{results[i].is_correct ? "✓ Chính xác" : `✗ Đáp án đúng: ${results[i].correct_option}`}</p>
                    <p className="bg-bauhaus-yellow p-2 font-bold">{results[i].evidence_quote}</p>
                    <p className="italic">{results[i].evidence_vi}</p>
                    <p className="whitespace-pre-line">{results[i].explanation}</p>
                  </div>
                )}
              </div>
            ))}
            {results.length === 0 ? (
              <button onClick={submit} disabled={!!busy || Object.keys(choices).length < questions.length} className={`${BTN} w-full bg-bauhaus-blue`}>
                Nộp bài
              </button>
            ) : (
              <button onClick={reset} className={`${BTN} w-full bg-white`}>Làm bài khác</button>
            )}
          </div>
        </div>
      )}

      {busy && <p className="font-black">{busy}</p>}
      {error && <div className="border-4 border-bauhaus-foreground bg-bauhaus-red p-3 font-bold">{error}</div>}
    </div>
  );
};