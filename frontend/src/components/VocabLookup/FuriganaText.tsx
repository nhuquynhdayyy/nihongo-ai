import { useQuery } from '@tanstack/react-query'

import { apiClient } from '../../lib/apiClient'

interface FuriganaSegment {
  text: string
  ruby: string | null
}

interface FuriganaTextProps {
  /** Câu tiếng Nhật cần hiển thị furigana */
  text: string
  className?: string
}

/**
 * Render câu tiếng Nhật với furigana (Hiragana trên Kanji).
 *
 * - Gọi GET /api/vocab/furigana?text=... để lấy segments.
 * - Trong khi loading hoặc lỗi: hiển thị plain text (graceful degradation).
 * - Mỗi segment có Kanji được bọc <ruby>...<rt>reading</rt></ruby>.
 * - Okurigana (phần Hiragana đuôi sau Kanji, vd べます) KHÔNG có ruby.
 * - staleTime=Infinity: furigana cố định, không cần re-fetch.
 */
export default function FuriganaText({ text, className }: FuriganaTextProps) {
  const { data: segments } = useQuery({
    queryKey: ['furigana', text],
    queryFn: async () => {
      const { data } = await apiClient.get<FuriganaSegment[]>('/api/vocab/furigana', {
        params: { text },
      })
      return data
    },
    staleTime: Infinity,
    enabled: text.length > 0,
  })

  // Chưa có data → hiển thị plain text để không bị trống
  if (!segments) {
    return <span className={className}>{text}</span>
  }

  return (
    <span className={className}>
      {segments.map((segment, index) =>
        segment.ruby ? (
          <ruby key={index}>
            {segment.text}
            <rt className="text-[0.6em] font-normal text-slate-400 not-italic">
              {segment.ruby}
            </rt>
          </ruby>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </span>
  )
}
