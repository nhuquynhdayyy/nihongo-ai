import { useState, useEffect, useRef } from 'react'

import TranslationResultModal from '../components/TranslationResultModal'
import Toast from '../components/Toast'
import Badge from '../components/Badge'
import Button from '../components/Button'
import { apiClient } from '../lib/apiClient'
import { useEvaluateTranslation } from '../hooks/useEvaluateTranslation'
import type { TranslationDirection, TranslationGradeRequest } from '../types/translation'

// Khai báo Web Speech API
const SpeechRecognition =
  typeof window !== 'undefined'
    ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    : null

type Level = 'N5' | 'N4' | 'N3' | 'N2' | 'N1'

interface ChallengeData {
  original_sentence: string
  target_grammar_point: string | null
  hint: string | null
  jlpt_level: string
  direction: TranslationDirection
}

export default function TranslationPracticeScreen() {
  const [level, setLevel] = useState<Level>('N3')
  const [direction, setDirection] = useState<TranslationDirection>('vi_to_ja')
  const [sourceText, setSourceText] = useState('')
  const [targetGrammar, setTargetGrammar] = useState<string | null>(null)
  const [hint, setHint] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [genError, setGenError] = useState('')
  const [isListening, setIsListening] = useState(false)

  const mutation = useEvaluateTranslation()
  const canSubmit = Boolean(sourceText.trim() && text.trim()) && !mutation.isPending

  const recognitionRef = useRef<any>(null)

  const handleGenerateChallenge = async (customLevel = level, customDirection = direction) => {
    setIsGenerating(true)
    setGenError('')
    setText('')
    mutation.reset()
    try {
      const res = await apiClient.post<ChallengeData>('/api/translation/challenge', {
        jlpt_level: customLevel,
        direction: customDirection,
      })
      setSourceText(res.data.original_sentence)
      setTargetGrammar(res.data.target_grammar_point)
      setHint(res.data.hint)
    } catch {
      setGenError('Không thể tạo câu thử thách. Vui lòng bấm thử lại.')
    } finally {
      setIsGenerating(false)
    }
  }

  useEffect(() => {
    handleGenerateChallenge('N3', 'vi_to_ja')
  }, [])

  const handleLevelChange = (nextLevel: Level) => {
    setLevel(nextLevel)
    handleGenerateChallenge(nextLevel, direction)
  }

  const handleDirectionChange = (nextDirection: TranslationDirection) => {
    setDirection(nextDirection)
    handleGenerateChallenge(level, nextDirection)
  }

  // Khai báo 1 state lưu đoạn văn bản đã chốt cố định trước đó
  const [baseText, setBaseText] = useState('')

  const handleMicClick = () => {
    if (!SpeechRecognition) {
      alert('Trình duyệt của bạn không hỗ trợ nhận diện giọng nói. Vui lòng dùng Chrome hoặc Edge!')
      return
    }

    // Nếu Mic ĐANG BẬT -> Bấm nút để TẮT MIC
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop()
      setIsListening(false)
      return
    }

    // Nếu Mic ĐANG TẮT -> BẤM NÚT ĐỂ BẬT MIC
    const recognition = new SpeechRecognition()
    recognitionRef.current = recognition

    recognition.lang = direction === 'vi_to_ja' ? 'ja-JP' : 'vi-VN'
    recognition.continuous = true // Giữ Mic luôn bật
    
    // 🌟 QUAN TRỌNG: Bật kết quả tạm thời để chữ nhảy theo real-time!
    recognition.interimResults = true

    // Lưu lại đoạn text hiện tại làm "gốc" trước khi nói đợt mới
    const currentBaseText = text ? text + ' ' : ''
    setBaseText(currentBaseText)

    recognition.onstart = () => setIsListening(true)
    recognition.onend = () => setIsListening(false)
    recognition.onerror = () => setIsListening(false)

    recognition.onresult = (event: any) => {
      let interimTranscript = ''
      let finalTranscript = ''

      // Duyệt qua tất cả các đoạn nhận diện trong lượt nói
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript
        } else {
          interimTranscript += event.results[i][0].transcript
        }
      }

      // Nếu có đoạn đã chốt (final), cập nhật luôn vào baseText
      if (finalTranscript) {
        setBaseText((prev) => prev + finalTranscript + ' ')
      }

      // Hiển thị ngay lập tức = Text gốc + Đoạn đã chốt + Đoạn đang nói dở (real-time)
      const fullText = (currentBaseText + finalTranscript + interimTranscript).trim()
      setText(fullText)
    }

    recognition.start()
  }

  const handleSubmit = () => {
    if (!canSubmit) return
    const payload: TranslationGradeRequest = {
      original_sentence: sourceText.trim(),
      user_translation: text.trim(),
      direction,
      jlpt_level: level,
      target_grammar_point: targetGrammar ?? undefined,
    }
    mutation.mutate(payload, { onSuccess: () => setIsModalOpen(true) })
  }

  return (
    <section className="space-y-6">
      {/* Control Bar: Bộ điều khiển Level & Chiều dịch */}
      <div className="border-4 border-bauhaus-foreground bg-white p-5 shadow-hard-lg">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-xl font-bold uppercase text-bauhaus-foreground">
              Luyện Dịch Câu Chuẩn JLPT
            </h2>
            <p className="mt-1 text-xs text-gray-600">
              Hệ thống tự động tạo câu thử thách tương ứng cấp độ từ vựng & ngữ pháp được chọn.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Chọn Cấp độ */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase text-bauhaus-foreground">Cấp độ:</span>
              <select
                aria-label="Cấp độ"
                value={level}
                onChange={(e) => handleLevelChange(e.target.value as Level)}
                className="h-10 border-2 border-bauhaus-foreground bg-white px-3 font-bold text-bauhaus-foreground focus:outline-none"
              >
                {(['N5', 'N4', 'N3', 'N2', 'N1'] as Level[]).map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            {/* Chọn Chiều dịch */}
            <div className="flex border-2 border-bauhaus-foreground bg-bauhaus-muted p-1">
              <button
                type="button"
                className={`px-3 py-1.5 text-xs font-bold transition duration-200 ${
                  direction === 'vi_to_ja'
                    ? 'border-2 border-bauhaus-foreground bg-bauhaus-blue text-white shadow-hard'
                    : 'text-bauhaus-foreground hover:bg-white'
                }`}
                onClick={() => handleDirectionChange('vi_to_ja')}
              >
                Việt → Nhật
              </button>
              <button
                type="button"
                className={`px-3 py-1.5 text-xs font-bold transition duration-200 ${
                  direction === 'ja_to_vi'
                    ? 'border-2 border-bauhaus-foreground bg-amber-500 text-white shadow-hard'
                    : 'text-bauhaus-foreground hover:bg-white'
                }`}
                onClick={() => handleDirectionChange('ja_to_vi')}
              >
                Nhật → Việt
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Practice Workspace */}
      <div className="border-4 border-bauhaus-foreground bg-white p-6 shadow-hard-lg">
        {/* Hộp hiển thị Câu gốc tạo bởi máy */}
        <div className="border-2 border-bauhaus-foreground bg-gray-50 p-4">
          <div className="flex items-center justify-between border-b border-gray-300 pb-2">
            <div className="flex items-center gap-2">
              <Badge>{level}</Badge>
              <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
                {direction === 'vi_to_ja' ? 'Câu tiếng Việt cần dịch' : 'Câu tiếng Nhật cần dịch'}
              </span>
              {targetGrammar && (
                <span className="hidden border border-bauhaus-foreground bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900 md:inline-block">
                  Ngữ pháp: {targetGrammar}
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={isGenerating}
              onClick={() => handleGenerateChallenge()}
              className="border-2 border-bauhaus-foreground bg-white px-3 py-1 text-xs font-bold text-bauhaus-foreground shadow-hard hover:bg-gray-100 disabled:opacity-50"
            >
              {isGenerating ? 'Đang tạo...' : 'Đổi câu khác ↻'}
            </button>
          </div>

          <div className="mt-3">
            {isGenerating ? (
              <div className="flex items-center gap-2 py-4 text-sm font-bold text-gray-500">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-bauhaus-blue border-t-transparent" />
                AI đang biên soạn câu thử thách theo cấp độ {level}...
              </div>
            ) : (
              <p className="font-jp text-lg font-bold leading-relaxed text-bauhaus-foreground">
                {sourceText || 'Bấm "Đổi câu khác" để tạo đề bài.'}
              </p>
            )}
          </div>

          {hint && !isGenerating && (
            <div className="mt-2 text-xs italic text-gray-600">
              💡 <strong>Gợi ý:</strong> {hint}
            </div>
          )}
        </div>

        {/* Khung nhập bài dịch có thêm Nút Mic */}
        <div className="mt-5 space-y-2 text-sm font-bold text-bauhaus-foreground">
          <div className="flex items-center justify-between">
            <span>Bài dịch của bạn:</span>
            <span className="text-xs font-normal text-gray-500">
              {direction === 'vi_to_ja' ? '🎙️ Nhận diện tiếng Nhật' : '🎙️ Nhận diện tiếng Việt'}
            </span>
          </div>

          <div className="relative">
            <textarea
              aria-label="Bài dịch của bạn"
              placeholder={
                direction === 'vi_to_ja'
                  ? 'Nhập bản dịch tiếng Nhật của bạn vào đây hoặc bấm mic để nói...'
                  : 'Nhập bản dịch tiếng Việt của bạn vào đây hoặc bấm mic để nói...'
              }
              className="font-jp min-h-36 w-full border-2 border-bauhaus-foreground p-3 pr-14 text-base text-bauhaus-foreground outline-none focus:border-bauhaus-blue focus:ring-2 focus:ring-blue-100"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />

            <button
              type="button"
              onClick={handleMicClick}
              title={isListening ? 'Đang lắng nghe...' : 'Bấm để thu âm giọng nói'}
              className={`absolute bottom-4 right-3 flex h-9 w-9 items-center justify-center border-2 border-bauhaus-foreground transition-all shadow-hard ${
                isListening
                  ? 'animate-pulse bg-red-500 text-white'
                  : 'bg-amber-300 text-bauhaus-foreground hover:bg-amber-400'
              }`}
            >
              {isListening ? (
                <span className="h-3 w-3 rounded-full bg-white" />
              ) : (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="h-5 w-5"
                >
                  <path d="M8.25 4.5a3.75 3.75 0 1 1 7.5 0v8.25a3.75 3.75 0 1 1-7.5 0V4.5Z" />
                  <path d="M6 10.5a.75.75 0 0 1 .75.75v1.5a5.25 5.25 0 1 0 10.5 0v-1.5a.75.75 0 0 1 1.5 0v1.5a6.751 6.751 0 0 1-6 6.709v2.291h3a.75.75 0 0 1 0 1.5h-7.5a.75.75 0 0 1 0-1.5h3v-2.291a6.751 6.751 0 0 1-6-6.709v-1.5A.75.75 0 0 1 6 10.5Z" />
                </svg>
              )}
            </button>
          </div>

          <div className="flex justify-end">
            <span className="text-xs font-medium text-gray-500">{text.length} ký tự</span>
          </div>
        </div>

        {genError && <Toast message={genError} onClose={() => setGenError('')} />}
        {mutation.isError && <Toast message="Không thể chấm điểm bản dịch. Vui lòng thử lại." />}

        <div className="mt-4 flex justify-end">
          <Button
            type="button"
            variant="primary"
            className="h-11 w-full md:w-auto md:min-w-44"
            disabled={!canSubmit || isGenerating}
            onClick={handleSubmit}
          >
            {mutation.isPending ? 'Đang chấm bài...' : 'Nộp bài dịch'}
          </Button>
        </div>
      </div>

      <TranslationResultModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        result={mutation.data ?? null}
      />
    </section>
  )
}