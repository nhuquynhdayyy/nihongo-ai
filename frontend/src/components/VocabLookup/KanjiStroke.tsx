import { useEffect, useMemo, useRef, useState } from 'react'
import DOMPurify from 'dompurify'

interface KanjiStrokeProps {
  kanji: string[]
}

interface KanjiSvgState {
  status: 'loading' | 'ready' | 'error'
  svg: string | null
  message?: string
}

const RAW_KANJIVG_BASE_URL = 'https://raw.githubusercontent.com/KanjiVG/kanjivg/master/kanji'
const LOCAL_KANJIVG_BASE_URLS = ['/kanjivg-20250816-main/kanji']

function getKanjiSvgNames(char: string) {
  const codePoint = char.codePointAt(0)
  if (!codePoint) return []

  const hex = codePoint.toString(16)
  return [hex.padStart(5, '0'), hex]
}

async function fetchSvg(char: string) {
  const names = getKanjiSvgNames(char)

  for (const baseUrl of LOCAL_KANJIVG_BASE_URLS) {
    for (const name of names) {
      const localResponse = await fetch(`${baseUrl}/${name}.svg`)
      if (localResponse.ok) {
        const svg = await localResponse.text()
        if (svg.includes('<svg')) return svg
      }
    }
  }

  for (const name of names) {
    const remoteResponse = await fetch(`${RAW_KANJIVG_BASE_URL}/${name}.svg`)
    if (remoteResponse.ok) {
      const svg = await remoteResponse.text()
      if (svg.includes('<svg')) return svg
    }
  }

  throw new Error(`KanjiVG SVG not found for ${char}`)
}

function cleanSvgSource(svg: string) {
  return svg
    .replace(/<\?xml[\s\S]*?\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<!DOCTYPE[\s\S]*?\]>/g, '')
    .replace(/<!DOCTYPE[^>]*>/g, '')
    .trim()
}

const STROKE_DURATION_MS = 1100   // thời gian vẽ mỗi nét
const STROKE_DELAY_MS = 160    // khoảng cách giữa các nét

/**
 * Gán stroke-dasharray/dashoffset ban đầu (độ dài path khác nhau tùy ký
 * tự, bắt buộc phải đo bằng JS), rồi giao phần "chạy" animation cho CSS
 * @keyframes (định nghĩa trong <style> bên dưới) thay vì transition thủ
 * công. Vì component được remount hoàn toàn mỗi lần replay (nhờ React
 * key), animation CSS luôn tự chạy lại từ đầu — không cần kỹ thuật ép
 * reflow (getComputedStyle) vốn không đáng tin cậy.
 */
function prepareStrokeAnimation(paths: NodeListOf<SVGPathElement>) {
  paths.forEach((path, index) => {
    try {
      const length = path.getTotalLength()
      path.style.strokeDasharray = `${length}`
      path.style.strokeDashoffset = `${length}`
      path.style.animation = `kanji-draw ${STROKE_DURATION_MS}ms ease ${index * STROKE_DELAY_MS}ms forwards`
    } catch {
      path.style.strokeDasharray = 'none'
      path.style.strokeDashoffset = '0'
    }
  })
}

function KanjiStrokeCard({ char }: { char: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [svgState, setSvgState] = useState<KanjiSvgState>({ status: 'loading', svg: null })
  const [showReplay, setShowReplay] = useState(false)
  // Đổi key này ép React unmount + remount lại toàn bộ node SVG, khiến
  // animation CSS tự động chạy lại từ đầu — thay thế hoàn toàn cho cơ chế
  // reset bằng tay (transition:none -> reflow -> transition) trước đây.
  const [animationKey, setAnimationKey] = useState(0)

  useEffect(() => {
    let isMounted = true

    setSvgState({ status: 'loading', svg: null })
    setShowReplay(false)
    setAnimationKey(0)
    fetchSvg(char)
      .then((svg) => {
        if (!isMounted) return

        setSvgState({
          status: 'ready',
          svg: DOMPurify.sanitize(cleanSvgSource(svg), {
            USE_PROFILES: { svg: true, svgFilters: true },
          }),
        })
      })
      .catch(() => {
        if (!isMounted) return
        setSvgState({ status: 'error', svg: null, message: 'KanjiVG chưa có dữ liệu nét cho chữ này.' })
      })

    return () => {
      isMounted = false
    }
  }, [char])

  // Chạy animation mỗi khi SVG ready HOẶC animationKey đổi (remount),
  // sau đó hiện nút Replay khi toàn bộ nét đã vẽ xong.
  useEffect(() => {
    if (svgState.status !== 'ready') return

    const paths = containerRef.current?.querySelectorAll<SVGPathElement>('path')
    if (!paths || paths.length === 0) return

    setShowReplay(false)
    prepareStrokeAnimation(paths)

    const totalDuration = paths.length * STROKE_DELAY_MS + STROKE_DURATION_MS + 200
    const timeoutId = window.setTimeout(() => {
      setShowReplay(true)
    }, totalDuration)

    return () => window.clearTimeout(timeoutId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [svgState.status, svgState.svg, animationKey])

  const handleReplay = () => {
    setShowReplay(false)
    setAnimationKey((prev) => prev + 1)
  }

  return (
    <div className="rounded-md border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-2xl font-semibold text-slate-900">{char}</span>
        {showReplay && (
          <button
            type="button"
            onClick={handleReplay}
            className="flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-700"
            title="Xem lại thứ tự nét"
          >
            ▶ Replay
          </button>
        )}
      </div>

      <div
        ref={containerRef}
        className="kanji-stroke-svg flex aspect-square items-center justify-center rounded-md bg-slate-50 p-3"
      >
        {svgState.status === 'loading' && <span className="text-sm text-slate-500">Đang tải...</span>}
        {svgState.status === 'error' && (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-center">
            <span className="text-7xl font-semibold text-slate-900">{char}</span>
            <span className="text-sm text-slate-500">{svgState.message ?? 'Chưa có SVG.'}</span>
          </div>
        )}
        {svgState.svg && (
          // key={animationKey}: buộc React tháo hẳn node cũ và dựng lại
          // từ đầu mỗi lần replay -> animation CSS chắc chắn chạy lại,
          // không phụ thuộc kỹ thuật ép reflow mong manh như trước.
          <div
            key={animationKey}
            className="h-full w-full"
            dangerouslySetInnerHTML={{ __html: svgState.svg }}
          />
        )}
      </div>
    </div>
  )
}

export default function KanjiStroke({ kanji }: KanjiStrokeProps) {
  const uniqueKanji = useMemo(() => Array.from(new Set(kanji.filter(Boolean))), [kanji])

  if (uniqueKanji.length === 0) {
    return null
  }

  return (
    <section className="sm:col-span-3">
      <style>
        {`
          @keyframes kanji-draw {
            to {
              stroke-dashoffset: 0;
            }
          }

          .kanji-stroke-svg svg {
            height: 100%;
            width: 100%;
            overflow: visible;
          }

          .kanji-stroke-svg path {
            fill: none !important;
            stroke: #0f172a !important;
            stroke-linecap: round;
            stroke-linejoin: round;
            stroke-width: 3;
          }

          .kanji-stroke-svg text {
            fill: #64748b !important;
            font-size: 8px;
          }
        `}
      </style>
      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Thứ tự nét</h3>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {uniqueKanji.map((char) => (
          <KanjiStrokeCard key={char} char={char} />
        ))}
      </div>
    </section>
  )
}