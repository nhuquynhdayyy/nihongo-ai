import { useState, useEffect } from 'react'

import TranslationResultModal from '../components/TranslationResultModal'
import Toast from '../components/Toast'
import Badge from '../components/Badge'
import Button from '../components/Button'
import { apiClient } from '../lib/apiClient'
import { useEvaluateTranslation } from '../hooks/useEvaluateTranslation'
import type { TranslationDirection, TranslationGradeRequest } from '../types/translation'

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

  const mutation = useEvaluateTranslation()
  const canSubmit = Boolean(sourceText.trim() && text.trim()) && !mutation.isPending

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

        {/* Khung nhập bài dịch */}
        <label className="mt-5 grid gap-2 text-sm font-bold text-bauhaus-foreground">
          Bài dịch của bạn:
          <textarea
            aria-label="Bài dịch của bạn"
            placeholder={
              direction === 'vi_to_ja'
                ? 'Nhập bản dịch tiếng Nhật của bạn vào đây...'
                : 'Nhập bản dịch tiếng Việt của bạn vào đây...'
            }
            className="font-jp min-h-36 border-2 border-bauhaus-foreground p-3 text-base text-bauhaus-foreground outline-none focus:border-bauhaus-blue focus:ring-2 focus:ring-blue-100"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <span className="text-right text-xs font-medium text-gray-500">{text.length} ký tự</span>
        </label>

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