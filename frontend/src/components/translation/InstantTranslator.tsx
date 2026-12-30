import React, { useState, useEffect, useCallback, useRef } from "react";

interface InstantTranslateResponse {
  original_text: string;
  translated_text: string;
  source_lang: string;
  target_lang: string;
}

export const InstantTranslator: React.FC = () => {
  const [sourceText, setSourceText] = useState<string>("");
  const [translatedText, setTranslatedText] = useState<string>("");
  const [sourceLang, setSourceLang] = useState<"ja" | "vi">("ja");
  const [targetLang, setTargetLang] = useState<"ja" | "vi">("vi");
  const [loading, setLoading] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  const [isListening, setIsListening] = useState<boolean>(false);
  const [micError, setMicError] = useState<string>("");
  const recognitionRef = useRef<any>(null);

  // Tắt mic và bỏ luôn kết quả đến muộn
  const stopMic = useCallback(() => {
    const recognition = recognitionRef.current;
    if (recognition) {
      recognition.onresult = recognition.onend = recognition.onerror = null;
      recognition.abort();
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  useEffect(() => stopMic, [stopMic]); // rời trang thì tắt mic

  // Nhận giọng nói bằng Web Speech API của trình duyệt, theo ngôn ngữ của ô nguồn
  const handleMicClick = () => {
    if (isListening) {
      stopMic();
      return;
    }
    const Recognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!Recognition) {
      setMicError("Trình duyệt không hỗ trợ giọng nói. Vui lòng dùng Chrome hoặc Edge.");
      return;
    }
    const recognition = new Recognition();
    recognition.lang = sourceLang === "ja" ? "ja-JP" : "vi-VN";
    recognition.continuous = true;
    recognition.interimResults = true; // chữ hiện ngay khi đang nói

    const before = sourceText ? sourceText.trimEnd() + " " : "";
    recognition.onresult = (event: any) => {
      const spoken = Array.from(event.results as ArrayLike<any>, (r) => r[0].transcript).join("");
      setSourceText(before + spoken);
    };
    recognition.onend = () => setIsListening(false);
    recognition.onerror = (event: any) => {
      setIsListening(false);
      setMicError(
        event.error === "not-allowed"
          ? "Bạn chưa cho phép trang dùng micro."
          : "Không nhận diện được giọng nói, hãy thử lại."
      );
    };

    setMicError("");
    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  // Hàm gọi API dịch tức thời
  const handleTranslate = useCallback(async (text: string, src: string, tgt: string) => {
    if (!text.trim()) {
      setTranslatedText("");
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/instant-translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          source_lang: src,
          target_lang: tgt,
        }),
      });

      if (response.ok) {
        const data: InstantTranslateResponse = await response.json();
        setTranslatedText(data.translated_text);
      } else {
        setTranslatedText("Có lỗi xảy ra khi dịch văn bản.");
      }
    } catch (error) {
      setTranslatedText("Không thể kết nối đến máy chủ dịch.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Kỹ thuật Debounce: Tự động dịch sau khi dừng gõ 400ms
  useEffect(() => {
    const timer = setTimeout(() => {
      handleTranslate(sourceText, sourceLang, targetLang);
    }, 600);

    return () => clearTimeout(timer);
  }, [sourceText, sourceLang, targetLang, handleTranslate]);

  // Đổi chiều ngôn ngữ (Nhật -> Việt sang Việt -> Nhật)
  const handleSwapLanguage = () => {
    stopMic();
    const newSrc = targetLang;
    const newTgt = sourceLang;
    setSourceLang(newSrc);
    setTargetLang(newTgt);
    
    // Đổi văn bản giữa 2 ô nếu đã có kết quả
    if (translatedText && !loading) {
      setSourceText(translatedText);
      setTranslatedText(sourceText);
    }
  };

  // Copy kết quả dịch
  const handleCopy = () => {
    if (!translatedText) return;
    navigator.clipboard.writeText(translatedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 font-sans">
      {/* Tiêu đề trang */}
      <div className="mb-6 flex items-center justify-between border-b-4 border-bauhaus-foreground pb-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-black text-bauhaus-foreground uppercase tracking-tight">
            Dịch Nhanh Song Ngữ 💬
          </h1>
          <p className="text-sm font-bold text-gray-600 mt-1">
            Tự động dịch tức thì khi gõ • Không giới hạn token
          </p>
        </div>
      </div>

      {/* Thanh công cụ chuyển đổi ngôn ngữ */}
      <div className="flex items-center justify-center gap-3 mb-4">
        <div className="px-4 py-2 border-2 border-bauhaus-foreground font-black bg-bauhaus-yellow shadow-hard text-sm uppercase">
          {sourceLang === "ja" ? "Tiếng Nhật 🇯🇵" : "Tiếng Việt 🇻🇳"}
        </div>

        <button
          onClick={handleSwapLanguage}
          title="Đổi chiều dịch"
          className="p-2 border-2 border-bauhaus-foreground bg-white shadow-hard font-black hover:bg-gray-100 active:translate-y-0.5 transition"
        >
          ⇄
        </button>

        <div className="px-4 py-2 border-2 border-bauhaus-foreground font-black bg-bauhaus-blue text-white shadow-hard text-sm uppercase">
          {targetLang === "vi" ? "Tiếng Việt 🇻🇳" : "Tiếng Nhật 🇯🇵"}
        </div>
      </div>

      {/* Khung Dịch 2 Cột chuẩn Google Dịch */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
        
        {/* CỘT TRÁI: Ô Nhập Liệu */}
        <div className="border-4 border-bauhaus-foreground bg-white shadow-hard p-4 flex flex-col justify-between min-h-[260px]">
          <div className="relative w-full">
            <textarea
              rows={8}
              className="w-full p-2 border-none focus:outline-none resize-none text-lg text-gray-800 placeholder-gray-400 font-medium"
              placeholder={
                sourceLang === "ja"
                  ? "Nhập văn bản, câu hoặc đoạn văn tiếng Nhật..."
                  : "Nhập văn bản tiếng Việt cần dịch..."
              }
              value={sourceText}
              onChange={(e) => {
                stopMic(); // gõ tay thì tắt mic để chữ không bị ghi đè
                setSourceText(e.target.value);
              }}
            />
            {sourceText && (
              <button
                onClick={() => {
                  stopMic();
                  setSourceText("");
                }}
                className="absolute top-0 right-0 font-bold text-gray-400 hover:text-red-500 text-sm px-2 py-1"
                title="Xóa nhanh"
              >
                ✕ Xóa
              </button>
            )}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs font-bold text-gray-400">
            <span>{sourceText.length} ký tự</span>
            {loading && <span className="text-bauhaus-blue animate-pulse">⚡ Đang dịch...</span>}
            <button
              type="button"
              onClick={handleMicClick}
              aria-pressed={isListening}
              className={`border-2 border-bauhaus-foreground px-3 py-2 text-sm font-black text-bauhaus-foreground shadow-hard ${
                isListening ? "bg-bauhaus-red animate-pulse" : "bg-bauhaus-yellow"
              }`}
            >
              {isListening ? "⏹ Dừng" : sourceLang === "ja" ? "🎤 Nói tiếng Nhật" : "🎤 Nói tiếng Việt"}
            </button>
          </div>
        </div>

        {micError && <p role="alert" className="text-sm font-bold text-red-600 md:col-span-2 md:order-last">{micError}</p>}

        {/* CỘT PHẢI: Kết Quả Dịch */}
        <div className="border-4 border-bauhaus-foreground bg-gray-50 shadow-hard p-4 flex flex-col justify-between min-h-[260px] relative">
          <div>
            {loading ? (
              <div className="text-gray-400 font-bold animate-pulse text-lg p-2">
                Đang dịch văn bản...
              </div>
            ) : translatedText ? (
              <div className="text-lg font-bold text-bauhaus-foreground whitespace-pre-wrap p-2 leading-relaxed">
                {translatedText}
              </div>
            ) : (
              <div className="text-gray-400 font-medium text-base p-2">
                Bản dịch sẽ xuất hiện ở đây...
              </div>
            )}
          </div>

          {/* Thanh công cụ thao tác kết quả */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-200">
            {translatedText && (
              <button
                onClick={handleCopy}
                className="px-3 py-1.5 border-2 border-bauhaus-foreground bg-white shadow-hard text-xs font-black hover:bg-gray-100 transition active:translate-y-0.5"
              >
                {copied ? "✓ Đã chép" : "📋 Sao chép"}
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};