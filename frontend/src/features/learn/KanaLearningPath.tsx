import { useMemo, useRef, useState } from 'react'
import type { AlphabetType, KanaItem } from './types'
import { useKanaAudio } from './useKanaAudio'
import { AudioButton } from '../../shared/AudioButton'
import { getProgress, setProgress } from '../../shared/progressStore'
import { KanaStoryGame } from '../games/KanaStoryGame'
import { KanaListeningGame } from '../games/KanaListeningGame'
import { KanaMatchGame } from '../games/KanaMatchGame'
import { KanaArt, KanaArtCredits, hasEmojiKanaArt, hasKanaArt } from './KanaArt'

type Lesson = { id: string; title: string; description?: string; items: KanaItem[]; rule?: { title: string; text: string; example: string } }
type Stage = 'intro' | 'games' | 'boss'
type GameTab = 'story' | 'listening' | 'match'

const basicRows = ['vowels', 'k', 's', 't', 'n', 'h', 'm', 'y', 'r', 'w']
const vowelRomaji = new Set(['a', 'i', 'u', 'e', 'o'])
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

function lessonsFor(items: KanaItem[], alphabetType: AlphabetType): Lesson[] {
  const group = (id: string, title: string, predicate: (item: KanaItem) => boolean, rule?: Lesson['rule']) => ({ id: `${alphabetType.toLowerCase()}:${id}`, title, items: items.filter(predicate), rule })
  const basic = items.filter((item) => normalize(item.category).includes('am co ban'))
  const result: Lesson[] = basicRows.map((row) => group(`basic-${row}`, `Âm cơ bản · ${row === 'vowels' ? 'nguyên âm' : `hàng ${row.toUpperCase()}`}`, (item) => basic.includes(item) && (row === 'vowels' ? vowelRomaji.has(item.romaji.toLowerCase()) : item.romaji.toLowerCase().startsWith(row)))).filter((lesson) => lesson.items.length)
  const voiced = items.filter((item) => normalize(item.category).includes('am duc'))
  const semi = items.filter((item) => normalize(item.category).includes('am ban duc'))
  const digraph = items.filter((item) => normalize(item.category).includes('am ghep'))
  const special = items.filter((item) => normalize(item.category).includes('bien am'))
  if (voiced.length) result.push(group('voiced', 'Âm đục', (item) => voiced.includes(item)))
  if (semi.length) result.push(group('semi-voiced', 'Âm bán đục', (item) => semi.includes(item)))
  if (digraph.length) result.push(group('digraph', 'Âm ghép', (item) => digraph.includes(item), { title: 'Âm ghép', text: 'Chữ nhỏ ゃ, ゅ, ょ (hoặc ャ, ュ, ョ) ghép với âm hàng i để tạo một âm mới.', example: 'きゃ = kya · しゅ = shu · ちょ = cho' }))
  const sokuon = special.filter((item) => normalize(item.subcategory).includes('am ngat'))
  const long = special.filter((item) => normalize(item.subcategory).includes('truong am'))
  const other = special.filter((item) => !sokuon.includes(item) && !long.includes(item))
  if (sokuon.length) result.push(group('sokuon', 'Âm ngắt っ', (item) => sokuon.includes(item), { title: 'Âm ngắt', text: 'っ (hoặc ッ) báo hiệu phụ âm sau được kéo dài và ngắt nhẹ trước khi đọc.', example: 'きって = kitte' }))
  if (long.length) result.push(group('long-vowel', 'Trường âm', (item) => long.includes(item), { title: 'Trường âm', text: 'Trường âm kéo dài nguyên âm; cách viết khác nhau giữa Hiragana và Katakana.', example: 'おばあさん = obaasan · ケーキ = kēki' }))
  if (other.length) result.push(group('special', 'Biến âm và quy tắc đặc biệt', (item) => other.includes(item), { title: 'Quy tắc đặc biệt', text: 'Một số chữ nhỏ và âm ngoại lai dùng để ghi âm đặc biệt trong tiếng Nhật hiện đại.', example: 'ファ = fa · しゃ = sha' }))
  return result
}

function Intro({ lesson, onDone }: { lesson: Lesson; onDone: () => void }) {
  return <section className="kana-intro">{lesson.rule && <aside className="kana-rule-card"><h3>{lesson.rule.title}</h3><p>{lesson.rule.text}</p><p className="learn-japanese">{lesson.rule.example}</p></aside>}<div className="kana-intro-grid">{lesson.items.map((item) => <KanaIntroCard item={item} key={item.id} />)}</div><button type="button" className="learn-action-button" onClick={onDone}>Bắt đầu trò chơi</button></section>
}

function KanaIntroCard({ item }: { item: KanaItem }) {
  const audio = useKanaAudio(item)
  const showArt = hasKanaArt(item.character, item.category, item.subcategory)
  return <article className="kana-intro-card"><span className="kana-story-character">{item.character}</span><strong>{item.romaji}</strong>{showArt && <span className="kana-illustration-slot"><KanaArt character={item.character} category={item.category} subcategory={item.subcategory} size="lg" /></span>}{item.mnemonic_tip && <p>{item.mnemonic_tip}</p>}{audio.canPlay && <AudioButton id={item.id} text={item.character} kind="kana" audioUrl={item.audio_url} />}</article>
}

export function KanaLearningPath({ items, alphabetType }: { items: KanaItem[]; alphabetType: AlphabetType }) {
  const lessons = useMemo(() => lessonsFor(items, alphabetType), [items, alphabetType])
  const [lessonId, setLessonId] = useState('')
  const [stage, setStage] = useState<Stage>('intro')
  const [gameTab, setGameTab] = useState<GameTab>('story')
  const lessonSectionRef = useRef<HTMLElement>(null)
  const lesson = lessons.find((entry) => entry.id === lessonId) ?? lessons[0]
  const progressKey = lesson ? `kana:${lesson.id}` : ''
  const saved = progressKey ? getProgress<{ stars?: number; passedBoss?: boolean }>(progressKey, {}) : {}
  const finishGame = (name: string, result: { stars: number; wrongItemIds: string[] }) => setProgress(progressKey, { ...getProgress(progressKey, {}), [`${name}Stars`]: result.stars, [`${name}WrongItemIds`]: result.wrongItemIds })
  const selectLesson = (id: string) => {
    setLessonId(id)
    setStage('intro')
    setGameTab('story')
    requestAnimationFrame(() => {
      lessonSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      lessonSectionRef.current?.classList.remove('kana-lesson-jump')
      void lessonSectionRef.current?.offsetWidth
      lessonSectionRef.current?.classList.add('kana-lesson-jump')
    })
  }
  if (!lesson) return <div className="learn-empty-state">Chưa có dữ liệu kana.</div>
  const showCredits = lesson.items.some((item) => hasEmojiKanaArt(item.character, item.category, item.subcategory))
  return <div className="kana-path">
    <section className="kana-roadmap"><div className="learn-section-heading"><h2>{alphabetType}</h2><span>{lessons.length} bài</span></div><div className="kana-roadmap-grid">{lessons.map((entry, index) => { const done = Boolean(getProgress<{ passedBoss?: boolean }>(`kana:${entry.id}`, {}).passedBoss); return <button type="button" className={`kana-roadmap-item ${entry.id === lesson.id ? 'is-active' : ''} ${done ? 'is-done' : ''}`} key={entry.id} onClick={() => selectLesson(entry.id)}><span>{index + 1}</span><strong>{entry.title}</strong><small>{entry.items.length} chữ · {done ? 'Đã qua' : 'Mở'}</small></button> })}</div></section>
    <section ref={lessonSectionRef} className="kana-lesson"><header className="learn-content-title"><div><p className="learn-eyebrow">BÀI {lessons.indexOf(lesson) + 1} · {alphabetType}</p><h2>{lesson.title}</h2>{lesson.description && <p>{lesson.description}</p>}</div><span className="learn-source-pill">{'★'.repeat(saved.stars ?? 0)}{'☆'.repeat(3 - (saved.stars ?? 0))}</span></header><nav className="kana-stage-tabs" aria-label="Các trạm học">{([['intro', 'Làm quen'], ['games', 'Trò chơi'], ['boss', 'Kiểm tra']] as [Stage, string][]).map(([id, label]) => <button type="button" className={`learn-activity-option ${stage === id ? 'is-active' : ''}`} key={id} onClick={() => setStage(id)}>{label}</button>)}</nav>{stage === 'intro' && <Intro lesson={lesson} onDone={() => setStage('games')} />}{stage === 'games' && <KanaGames gameTab={gameTab} setGameTab={setGameTab} items={lesson.items} onFinish={finishGame} />}{stage === 'boss' && <BossKana items={lesson.items} progressKey={progressKey} onPassed={(stars) => setProgress(progressKey, { ...getProgress(progressKey, {}), stars, passedBoss: true })} />}</section>
    {showCredits && <footer className="kana-art-credits-footer"><KanaArtCredits /></footer>}
  </div>
}

function KanaGames({ gameTab, setGameTab, items, onFinish }: { gameTab: GameTab; setGameTab: (tab: GameTab) => void; items: KanaItem[]; onFinish: (name: string, result: { stars: number; wrongItemIds: string[] }) => void }) {
  const tabs: [GameTab, string][] = [['story', 'Thẻ chuyện nhớ chữ'], ['listening', 'Nghe và chọn'], ['match', 'Nối kana ↔ romaji']]
  return <div className="kana-games"><nav className="kana-game-tabs" aria-label="Các trò chơi kana">{tabs.map(([id, label]) => <button type="button" className={`learn-activity-option ${gameTab === id ? 'is-active' : ''}`} key={id} onClick={() => setGameTab(id)}>{label}</button>)}</nav>{gameTab === 'story' && <div><h3>Thẻ chuyện nhớ chữ</h3><KanaStoryGame items={items} onFinish={(result) => onFinish('story', result)} /></div>}{gameTab === 'listening' && <div><h3>Nghe và chọn</h3><KanaListeningGame items={items} onFinish={(result) => onFinish('listening', result)} /></div>}{gameTab === 'match' && <div><h3>Nối kana ↔ romaji</h3><KanaMatchGame items={items} onFinish={(result) => onFinish('match', result)} /></div>}</div>
}

function BossKana({ items, progressKey, onPassed }: { items: KanaItem[]; progressKey: string; onPassed: (stars: 1 | 2 | 3) => void }) {
  const questions = useMemo(() => [...items].sort(() => Math.random() - 0.5).slice(0, 6), [items])
  const [index, setIndex] = useState(0); const [correct, setCorrect] = useState(0); const [wrong, setWrong] = useState<string[]>([]); const [done, setDone] = useState(false)
  const question = questions[index]; const options = useMemo(() => question ? [question, ...items.filter((item) => item.id !== question.id).sort(() => Math.random() - .5).slice(0, 3)].sort(() => Math.random() - .5) : [], [items, question])
  if (!question) return null
  if (done) { const stars: 1 | 2 | 3 = correct === questions.length ? 3 : correct >= 4 ? 2 : 1; return <section className="lesson-result"><h2>Kiểm tra kana · {'★'.repeat(stars)}{'☆'.repeat(3 - stars)}</h2><p>{correct}/{questions.length} câu đúng</p><button type="button" className="learn-action-button" onClick={() => window.location.reload()}>Chơi lại</button></section> }
  return <section className="kana-boss"><p className="learn-game-instruction">Kiểm tra gồm 6 câu nhận mặt chữ. Chọn kana đúng với romaji: <strong>{question.romaji}</strong>.</p><div className="kana-options">{options.map((option) => <button type="button" className="kana-option" key={option.id} onClick={() => { const isCorrect = option.id === question.id; setCorrect((value) => value + Number(isCorrect)); if (!isCorrect) setWrong((value) => [...value, question.id]); if (index === questions.length - 1) { const finalCorrect = correct + Number(isCorrect); onPassed(finalCorrect === questions.length ? 3 : finalCorrect >= 4 ? 2 : 1); setDone(true) } else setIndex((value) => value + 1) }}>{option.character}</button>)}</div><p className="kana-game-progress">{index + 1}/{questions.length} · Sai: {wrong.length}</p></section>
}
