import { useEffect, useMemo, useRef, useState } from 'react'

import {
  fetchKana,
  fetchCurriculumItems,
} from './curriculumApi'
import { useQuery } from '@tanstack/react-query'
import { getProgress, useLearnedWords } from '../../shared/progressStore'
import { LessonShell } from '../games/LessonShell'
import { FlashcardGame, hasFlashcardData } from '../games/FlashcardGame'
import { hasVocabularyQuizData, VocabularyQuizGame } from '../games/VocabularyQuizGame'
import { hasVocabBlankData, VocabBlankGame } from '../games/VocabBlankGame'
import { hasVocabMemoryData, VocabMemoryMatchGame } from '../games/VocabMemoryMatchGame'
import { GrammarDetectiveGame, buildGrammarDetectiveQuestions } from '../games/GrammarDetectiveGame'
import { GrammarSentenceOrderGame, buildSentenceOrderQuestions } from '../games/GrammarSentenceOrderGame'
import { GrammarTranslationGame, buildGrammarTranslationQuestions } from '../games/GrammarTranslationGame'
import { fetchCurriculumGames } from './curriculumApi'
import { setProgress } from '../../shared/progressStore'
import { useLesson } from './useLesson'
import { useKanaAudio } from './useKanaAudio'
import { AudioButton } from '../../shared/AudioButton'
import Toast from '../../components/Toast'
import { BambooPandaEntry } from '../games/BambooPandaEntry'
import { hasBambooData } from '../games/BambooPandaGame'
import { ChatLineGame } from '../games/ChatLineGame'
import { KanaLearningPath } from './KanaLearningPath'
import { apiClient } from '../../lib/apiClient'
import { MemriseDbSession } from './MemriseDbSession'
import { fetchLearningProgress } from './learningApi'
import { Effect } from '@animate-ui/react/primitives/effects/effect'
import { motion } from 'motion/react'
import { scale, spring, transition as motionTransition, useTempoTransition } from '@animate-ui/react/utils/motion'
import type {
  AlphabetType,
  CurriculumGroup,
  CurriculumItem,
  CurriculumKind,
  CurriculumLevel,
  KanaItem,
} from './types'

const levels: CurriculumLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1']
const kinds: { id: CurriculumKind; label: string }[] = [
  { id: 'vocab', label: 'Từ vựng' },
  { id: 'grammar', label: 'Ngữ pháp' },
]
const scripts: AlphabetType[] = ['Hiragana', 'Katakana']

export type LearnSection = 'beginner' | 'jlpt'

interface NotebookListResponse {
  items: Array<{ vocab_word: string }>
}

function sourceLabel(level: CurriculumLevel, kind: CurriculumKind) {
  if (kind === 'grammar' && Number(level.slice(1)) < 4) return ''
  if (kind === 'grammar') return 'Minna no Nihongo'
  return Number(level.slice(1)) >= 4 ? 'Minna no Nihongo' : 'Mimikara Oboeru'
}

function LoadState({ label = 'Đang tải dữ liệu...' }: { label?: string }) {
  return <p className="learn-status" role="status">{label}</p>
}

function ErrorState({ onRetry, isRetrying = false, message = 'Chưa tải được dữ liệu giáo trình.' }: { onRetry: () => void; isRetrying?: boolean; message?: string }) {
  return (
    <div className="learn-empty-state" role="alert">
      <p>{message}</p>
      <p className="learn-error-help">Kiểm tra kết nối rồi thử lại. Nếu lỗi tiếp tục, hãy đăng nhập lại hoặc liên hệ hỗ trợ.</p>
      <button className="learn-action-button bauhaus-focus" type="button" onClick={onRetry} disabled={isRetrying} aria-busy={isRetrying}>
        {isRetrying ? 'Đang thử lại...' : 'Thử lại'}
      </button>
    </div>
  )
}

function Examples({ examples }: { examples?: CurriculumItem['examples'] }) {
  if (!examples?.length) return null
  return (
    <div className="learn-examples">
      <h4>Ví dụ</h4>
      {examples.map((example, index) => (
        <div className="learn-example" key={`${example.jp ?? 'example'}-${index}`}>
          {example.jp && <p className="learn-japanese">{example.jp}</p>}
          {example.furigana && <p className="learn-furigana">{example.furigana}</p>}
          {example.vi && <p className="learn-translation">{example.vi}</p>}
        </div>
      ))}
    </div>
  )
}

function VocabCard({ item, learned, toggleLearned, selectMode, selected, toggleSelected, accordionName, notebookAdded, notebookBusy, addToNotebook, entranceDelay = 0 }: {
  item: CurriculumItem; learned: boolean; toggleLearned: () => void; selectMode: boolean
  selected: boolean; toggleSelected: () => void; accordionName: string; notebookAdded: boolean; notebookBusy: boolean; addToNotebook: () => void; entranceDelay?: number
}) {
  const entranceTransition = useTempoTransition(motionTransition.reveal)
  const pressTransition = useTempoTransition(spring.press)

  return (
    <Effect asChild delay={entranceDelay} fade={{ initialOpacity: 0 }} slide={{ direction: 'up', offset: 12 }} blur={{ initialBlur: 4 }} transition={entranceTransition}>
      <motion.details
        name={accordionName}
        className={`learn-item-card learn-vocab-card learn-vocab-row ${learned ? 'is-learned' : ''}`}
        data-item-id={item.id}
        whileHover={{ y: -3, transition: entranceTransition }}
        whileTap={{ scale: scale.choice, transition: pressTransition }}
      >
      <summary onClick={(event) => {
        const target = event.target as HTMLElement
        if (target.closest('button,input,label')) event.preventDefault()
      }}>
      <span className="vocab-row-check-wrap" onClick={(event) => event.stopPropagation()}>
        <input className="vocab-row-check" aria-label={`${learned ? 'Bỏ đánh dấu' : 'Đánh dấu'} ${item.word} đã thuộc`} type="checkbox" checked={learned} onChange={toggleLearned} />
      </span>
      {selectMode && <span className="vocab-row-check-wrap vocab-select-check-wrap" onClick={(event) => event.stopPropagation()}><input className="vocab-row-check" aria-label={`Chọn ${item.word}`} type="checkbox" checked={selected} onChange={toggleSelected} /></span>}
      <div className="learn-item-heading">
        <div>
          <h3 className="learn-japanese learn-word">{item.word}</h3>
          <p className="learn-vocab-meta">{item.furigana}{item.romaji && <> · {item.romaji}</>}</p>
          {item.meaning_vi && <p className="learn-meaning learn-row-meaning">{item.meaning_vi}</p>}
        </div>
      </div>
      <button type="button" className="vocab-row-notebook" aria-pressed={notebookAdded} disabled={notebookAdded || notebookBusy} onClick={(event) => { event.stopPropagation(); addToNotebook() }}>{notebookBusy ? 'Đang lưu...' : notebookAdded ? '✓ Đã thêm' : '＋ Sổ tay'}</button>
      {item.furigana && <span className="vocab-row-audio" onClick={(event) => event.stopPropagation()}><AudioButton id={item.id} text={item.furigana} kind="vocab" audioUrl={item.audio_url} compact /></span>}
      </summary>
      <Examples examples={item.examples} />
      {item.tips && <p className="learn-tip"><strong>Mẹo:</strong> {item.tips}</p>}
      <div className="learn-row-actions">
        <a className="learn-action-button bauhaus-focus" href={`/lookup?q=${encodeURIComponent(item.word ?? '')}`}>Tra cứu</a>
        <button type="button" className="learn-action-button bauhaus-focus" aria-pressed={notebookAdded} disabled={notebookAdded || notebookBusy} onClick={addToNotebook}>{notebookBusy ? 'Đang lưu...' : notebookAdded ? '✓ Đã thêm vào sổ tay' : '＋ Thêm vào sổ tay'}</button>
        <button type="button" className="learn-action-button bauhaus-focus" aria-pressed={learned} onClick={toggleLearned}>{learned ? '✓ Đã thuộc' : 'Đã thuộc'}</button>
        {selectMode && <button type="button" className="learn-action-button bauhaus-focus" aria-pressed={selected} onClick={toggleSelected}>{selected ? 'Đã chọn' : 'Chọn từ'}</button>}
      </div>
      </motion.details>
    </Effect>
  )
}

function VocabularyLearnSession({ items, level, groupId, onClose }: {
  items: CurriculumItem[]
  level: CurriculumLevel
  groupId: string
  onClose: () => void
}) {
  const cards = useMemo(() => items.filter((item): item is CurriculumItem & { word: string; meaning_vi: string } => Boolean(item.word?.trim() && item.meaning_vi?.trim())), [items])
  const learned = useLearnedWords(level, groupId, items.length)
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [remembered, setRemembered] = useState<string[]>([])
  const [forgotten, setForgotten] = useState<string[]>([])
  const [finished, setFinished] = useState(false)
  const card = cards[index]

  const restart = () => {
    setIndex(0)
    setRevealed(false)
    setRemembered([])
    setForgotten([])
    setFinished(false)
  }

  const rate = (didRemember: boolean) => {
    if (!card) return
    learned.setMany([card.id], didRemember)
    const nextRemembered = didRemember ? [...remembered, card.id] : remembered
    const nextForgotten = didRemember ? forgotten : [...forgotten, card.id]
    if (index === cards.length - 1) {
      setRemembered(nextRemembered)
      setForgotten(nextForgotten)
      setFinished(true)
      return
    }
    setRemembered(nextRemembered)
    setForgotten(nextForgotten)
    setIndex((value) => value + 1)
    setRevealed(false)
  }

  if (!cards.length) return <div className="learn-empty-state">Bài này chưa có đủ dữ liệu từ vựng để học.</div>

  if (finished) return (
    <section className="learn-vocabulary-session learn-vocabulary-result" aria-label="Kết quả học từ vựng">
      <p className="learn-eyebrow">HOÀN THÀNH PHIÊN HỌC</p>
      <h3>Bạn vừa học xong {cards.length} từ</h3>
      <p>Nhớ rồi: <strong>{remembered.length}</strong> · Cần ôn lại: <strong>{forgotten.length}</strong></p>
      <div className="learn-session-actions">
        <button type="button" className="learn-action-button bauhaus-focus" onClick={restart}>Học lại</button>
        <button type="button" className="learn-action-button bauhaus-focus" onClick={onClose}>Về danh sách</button>
      </div>
    </section>
  )

  return (
    <section className="learn-vocabulary-session" aria-label="Học từ vựng">
      <div className="learn-session-heading">
        <div>
          <p className="learn-eyebrow">HỌC TỪNG TỪ · {level}</p>
          <h3>Nhớ nghĩa rồi hãy lật thẻ</h3>
          <p>Hãy tự nhớ trước, sau đó kiểm tra đáp án và đánh giá mức độ ghi nhớ.</p>
        </div>
        <span className="learn-source-pill">{index + 1}/{cards.length}</span>
      </div>
      <div className="learn-session-progress" role="progressbar" aria-label="Tiến độ phiên học" aria-valuemin={0} aria-valuemax={cards.length} aria-valuenow={index + 1}>
        <span style={{ width: `${((index + 1) / cards.length) * 100}%` }} />
      </div>
      <button type="button" className={`learn-vocabulary-card ${revealed ? 'is-revealed' : ''}`} onClick={() => setRevealed((value) => !value)} aria-expanded={revealed}>
        <span className="learn-eyebrow">{revealed ? 'ĐÁP ÁN' : 'TỪ VỰNG'}</span>
        <strong className="learn-japanese learn-session-word">{card.word}</strong>
        {card.furigana && <span className="learn-session-reading">{card.furigana}{card.romaji ? ` · ${card.romaji}` : ''}</span>}
        {revealed ? <>
          <span className="learn-session-meaning">{card.meaning_vi}</span>
          {card.examples?.[0]?.jp && <span className="learn-session-example">{card.examples[0].jp}</span>}
          {card.examples?.[0]?.vi && <span className="learn-session-example-translation">{card.examples[0].vi}</span>}
        </> : <span className="learn-session-hint">Chạm để xem nghĩa</span>}
      </button>
      {revealed && <div className="learn-session-rating" aria-label="Đánh giá mức độ ghi nhớ">
        <button type="button" className="learn-session-rate is-no bauhaus-focus" onClick={() => rate(false)}>Chưa nhớ</button>
        <button type="button" className="learn-session-rate is-yes bauhaus-focus" onClick={() => rate(true)}>Nhớ rồi</button>
      </div>}
      <div className="learn-session-tools">
        <a className="learn-action-button bauhaus-focus" href={`/lookup?q=${encodeURIComponent(card.word)}`}>Tra cứu</a>
        {card.furigana && <AudioButton id={card.id} text={card.furigana} kind="vocab" audioUrl={card.audio_url} compact />}
        <button type="button" className="learn-action-button bauhaus-focus" onClick={onClose}>Đóng</button>
      </div>
    </section>
  )
}

type LearnableVocabularyItem = CurriculumItem & { word: string; meaning_vi: string }

function MemriseVocabularySession({ items, level, groupId, onClose }: {
  items: CurriculumItem[]
  level: CurriculumLevel
  groupId: string
  onClose: () => void
}) {
  const cards = useMemo(() => items.filter((item): item is LearnableVocabularyItem => Boolean(item.word?.trim() && item.meaning_vi?.trim())), [items])
  const learned = useLearnedWords(level, groupId, items.length)
  const chooseSession = () => {
    const fresh = cards.filter((item) => !learned.learnedIds.includes(item.id))
    return (fresh.length ? fresh : cards).slice(0, Math.min(8, cards.length))
  }
  const [queue, setQueue] = useState<LearnableVocabularyItem[]>(chooseSession)
  const [total, setTotal] = useState(() => queue.length)
  const [batchTarget, setBatchTarget] = useState(() => Math.min(4, queue.length))
  const [batchProgress, setBatchProgress] = useState(0)
  const [introBatch, setIntroBatch] = useState(true)
  const [introIndex, setIntroIndex] = useState(0)
  const [stage, setStage] = useState<'intro' | 'meaning' | 'audio' | 'typing' | 'feedback'>('intro')
  const [questionKind, setQuestionKind] = useState<'meaning' | 'audio' | 'typing'>('meaning')
  const [typedAnswer, setTypedAnswer] = useState('')
  const [selectedMeaning, setSelectedMeaning] = useState<string | null>(null)
  const [answerCorrect, setAnswerCorrect] = useState<boolean | null>(null)
  const [retryCounts, setRetryCounts] = useState<Record<string, number>>({})
  const [completed, setCompleted] = useState(0)
  const [correctIds, setCorrectIds] = useState<string[]>([])
  const [wrongIds, setWrongIds] = useState<string[]>([])
  const [finished, setFinished] = useState(false)
  const card = introBatch ? queue[introIndex] : queue[0]
  const options = useMemo(() => {
    if (!card) return []
    if (questionKind === 'audio') {
      const words = cards.map((item) => item.word)
      const distractors = words.filter((word) => word !== card.word).sort(() => Math.random() - .5).slice(0, 3)
      return [card.word, ...distractors].sort(() => Math.random() - .5)
    }
    const meanings = [...new Set(cards.map((item) => item.meaning_vi))]
    const distractors = meanings.filter((meaning) => meaning !== card.meaning_vi).sort(() => Math.random() - .5).slice(0, 3)
    return [card.meaning_vi, ...distractors].sort(() => Math.random() - .5)
  }, [card, cards, questionKind])

  const restart = () => {
    const next = chooseSession()
    setQueue(next)
    setTotal(next.length)
    setBatchTarget(Math.min(4, next.length))
    setBatchProgress(0)
    setIntroBatch(true)
    setIntroIndex(0)
    setStage('intro')
    setSelectedMeaning(null)
    setAnswerCorrect(null)
    setQuestionKind('meaning')
    setTypedAnswer('')
    setRetryCounts({})
    setCompleted(0)
    setCorrectIds([])
    setWrongIds([])
    setFinished(false)
  }

  const answer = (meaning: string) => {
    if (!card || (stage !== 'meaning' && stage !== 'audio' && stage !== 'typing')) return
    const normalize = (value: string) => value.trim().toLocaleLowerCase().replace(/[\s。、．，,.!?！？]/g, '')
    const correct = questionKind === 'audio'
      ? meaning === card.word
      : questionKind === 'typing'
        ? normalize(meaning) === normalize(card.furigana || card.word)
        : meaning === card.meaning_vi
    setSelectedMeaning(meaning)
    setAnswerCorrect(correct)
    setWrongIds((current) => correct ? current : [...new Set([...current, card.id])])
    if (correct && (questionKind === 'audio' || !card.furigana)) {
      learned.setMany([card.id], true)
      setCorrectIds((current) => [...new Set([...current, card.id])])
    } else if (!correct) {
      learned.setMany([card.id], false)
    }
    setStage('feedback')
  }

  const next = () => {
    if (!card || answerCorrect === null) return
    if (questionKind === 'meaning' && answerCorrect && card.furigana) {
      setQuestionKind('audio')
      setSelectedMeaning(null)
      setAnswerCorrect(null)
      setStage('audio')
      return
    }
    if (questionKind === 'audio' && answerCorrect && card.furigana) {
      setQuestionKind('typing')
      setSelectedMeaning(null)
      setAnswerCorrect(null)
      setTypedAnswer('')
      setStage('typing')
      return
    }
    const retries = retryCounts[card.id] ?? 0
    const shouldRetry = !answerCorrect && retries < 1
    const remaining = queue.slice(1)
    if (shouldRetry) {
      setRetryCounts((current) => ({ ...current, [card.id]: retries + 1 }))
      remaining.push(card)
    } else {
      setCompleted((current) => current + 1)
    }
    setQueue(remaining)
    if (!remaining.length) {
      setFinished(true)
      return
    }
    if (!shouldRetry && batchProgress + 1 >= batchTarget) {
      setBatchProgress(0)
      setBatchTarget(Math.min(4, remaining.length))
      setIntroBatch(true)
      setIntroIndex(0)
    } else {
      setBatchProgress((current) => shouldRetry ? current : current + 1)
      setIntroBatch(false)
    }
    setSelectedMeaning(null)
    setAnswerCorrect(null)
    setQuestionKind('meaning')
    setTypedAnswer('')
    setStage(!shouldRetry && batchProgress + 1 >= batchTarget ? 'intro' : 'meaning')
  }

  const markBatchKnown = () => {
    const batch = queue.slice(0, batchTarget)
    if (!batch.length) return
    learned.setMany(batch.map((item) => item.id), true)
    setCorrectIds((current) => [...new Set([...current, ...batch.map((item) => item.id)])])
    const remaining = queue.slice(batch.length)
    setCompleted((current) => current + batch.length)
    setQueue(remaining)
    if (!remaining.length) {
      setFinished(true)
      return
    }
    setBatchTarget(Math.min(4, remaining.length))
    setBatchProgress(0)
    setIntroBatch(true)
  }

  const continueIntro = () => {
    if (introIndex + 1 < batchTarget) {
      setIntroIndex((current) => current + 1)
      return
    }
    setIntroIndex(0)
    setIntroBatch(false)
    setStage('meaning')
  }

  const markKnown = () => {
    if (!card) return
    learned.setMany([card.id], true)
    setCorrectIds((current) => [...new Set([...current, card.id])])
    continueIntro()
  }

  if (!cards.length) return <div className="learn-empty-state">Bài này chưa có đủ dữ liệu từ vựng để học.</div>
  if (finished) return (
    <section className="learn-vocabulary-session learn-vocabulary-result" aria-label="Kết quả học từ vựng">
      <p className="learn-eyebrow">HOÀN THÀNH PHIÊN HỌC</p>
      <h3>Phiên học đã hoàn thành</h3>
      <p>Đúng ngay lần đầu: <strong>{correctIds.length}</strong> · Cần ôn lại: <strong>{wrongIds.length}</strong></p>
      <div className="learn-session-actions">
        <button type="button" className="learn-action-button bauhaus-focus" onClick={restart}>Học tiếp 4 từ</button>
        <button type="button" className="learn-action-button bauhaus-focus" onClick={onClose}>Về danh sách</button>
      </div>
    </section>
  )

  if (!card) return null
  const sessionSeen = completed + (introBatch ? introIndex : 0)
  const progress = total ? Math.round(sessionSeen / total * 100) : 0
  return (
    <section className="learn-vocabulary-session learn-memrise-session" aria-label="Học từ vựng">
      <div className="learn-session-heading">
        <div>
          <p className="learn-eyebrow">HỌC TỪNG TỪ · {level}</p>
          <h3>{stage === 'intro' ? 'Làm quen với từ mới' : stage === 'meaning' ? 'Chọn câu trả lời phù hợp' : stage === 'audio' ? 'Chọn đáp án bạn nghe thấy' : stage === 'typing' ? 'Gõ cách đọc chính xác' : answerCorrect ? 'Chính xác!' : 'Chưa đúng, ôn lại nhé'}</h3>
          <p>{stage === 'intro' ? 'Xem từ, cách đọc và nghĩa. Khi sẵn sàng, hãy kiểm tra trí nhớ.' : stage === 'meaning' ? 'Chọn nghĩa đúng của từ đang học.' : stage === 'audio' ? 'Bấm nghe rồi chọn từ bạn nghe được.' : stage === 'typing' ? 'Gõ lại cách đọc bằng hiragana để kiểm tra trí nhớ.' : answerCorrect ? 'Từ này đã được ghi nhận là đã thuộc.' : 'Từ này sẽ quay lại cuối phiên để bạn thử lại.'}</p>
        </div>
        <span className="learn-source-pill">{Math.min(completed + (introBatch ? introIndex + 1 : 1), total)}/{total}</span>
      </div>
      <div className="learn-session-progress" role="progressbar" aria-label={`Tiến độ phiên học: ${progress}%`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span style={{ width: `${progress}%` }} /></div>
      <div className={`learn-memrise-card is-${stage}`}>
        <span className="learn-eyebrow">{stage === 'intro' ? 'TỪ MỚI' : stage === 'audio' ? 'ÂM THANH' : stage === 'typing' ? 'TỰ GÕ' : 'KIỂM TRA'}</span>
        {stage === 'intro' && introBatch && <>
          <strong className="learn-japanese learn-session-word">{card.word}</strong>
          {card.furigana && <span className="learn-session-reading">{card.furigana}{card.romaji ? ` · ${card.romaji}` : ''}</span>}
          <span className="learn-session-meaning">{card.meaning_vi}</span>
          {card.examples?.[0]?.jp && <span className="learn-session-example">{card.examples[0].jp}</span>}
          {card.examples?.[0]?.vi && <span className="learn-session-example-translation">{card.examples[0].vi}</span>}
        </>}
        {stage !== 'intro' && <>
          <strong className="learn-japanese learn-session-word">{card.word}</strong>
          {card.furigana && <span className="learn-session-reading">{card.furigana}{card.romaji ? ` · ${card.romaji}` : ''}</span>}
        </>}
        {stage === 'meaning' && <div className="learn-session-options">{options.map((option) => <button type="button" key={option} className="learn-session-option bauhaus-focus" onClick={() => answer(option)}>{option}</button>)}</div>}
        {stage === 'audio' && <>
          {card.furigana && <AudioButton id={card.id} text={card.furigana} kind="vocab" audioUrl={card.audio_url} />}
          <div className="learn-session-options">{options.map((option) => <button type="button" key={option} className="learn-session-option bauhaus-focus" onClick={() => answer(option)}>{option}</button>)}</div>
        </>}
        {stage === 'typing' && <div className="learn-session-typing">
          <span className="learn-session-typing-prompt">{card.meaning_vi}</span>
          <input autoFocus value={typedAnswer} onChange={(event) => setTypedAnswer(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && typedAnswer.trim()) answer(typedAnswer) }} placeholder="Nhập hiragana..." aria-label="Gõ cách đọc" />
          <button type="button" className="learn-action-button bauhaus-focus" disabled={!typedAnswer.trim()} onClick={() => answer(typedAnswer)}>Kiểm tra</button>
        </div>}
        {stage === 'feedback' && <>
          {selectedMeaning && <span className="learn-session-selected-answer">Câu trả lời của bạn: <strong>{selectedMeaning}</strong></span>}
          <span className={`learn-session-feedback ${answerCorrect ? 'is-correct' : 'is-wrong'}`}>{answerCorrect ? '✓ Bạn chọn đúng' : `Đáp án: ${card.meaning_vi}`}</span>
          {card.examples?.[0]?.jp && <span className="learn-session-example">{card.examples[0].jp}</span>}
        </>}
      </div>
      <div className="learn-session-tools">
        <a className="learn-action-button bauhaus-focus" href={`/lookup?q=${encodeURIComponent(card.word)}`}>Tra cứu</a>
        {card.furigana && <AudioButton id={card.id} text={card.furigana} kind="vocab" audioUrl={card.audio_url} compact />}
        {stage !== 'intro' && stage !== 'feedback' && <button type="button" className="learn-session-unknown bauhaus-focus" onClick={() => answer('')}>? Tôi không biết</button>}
        {stage === 'intro' && <>
          <button type="button" className="learn-session-known bauhaus-focus" onClick={markKnown}>✓ Tôi đã biết từ này</button>
          <button type="button" className="learn-action-button bauhaus-focus" onClick={continueIntro}>Tiếp tục</button>
        </>}
        {stage === 'feedback' && <button type="button" className="learn-action-button bauhaus-focus" onClick={next}>Tiếp tục</button>}
        <button type="button" className="learn-action-button bauhaus-focus" onClick={onClose}>Đóng</button>
      </div>
    </section>
  )
}

function VocabList({ items, level, groupId, onReview }: { items: CurriculumItem[]; level: CurriculumLevel; groupId: string; onReview: (ids: string[]) => void }) {
  const learned = useLearnedWords(level, groupId, items.length)
  const filterKey = `${level.toLowerCase()}:vocab:${groupId}:filter`
  const [filter, setFilter] = useState<'all' | 'unlearned' | 'learned'>(() => getProgress(filterKey, 'all'))
  const [selectMode, setSelectMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [notebookWords, setNotebookWords] = useState<Set<string>>(new Set())
  const [notebookBusyWord, setNotebookBusyWord] = useState<string | null>(null)
  const [notebookNotice, setNotebookNotice] = useState<string | null>(null)
  const [notebookLoadError, setNotebookLoadError] = useState(false)
  const [notebookRetry, setNotebookRetry] = useState(0)
  const counts = { all: items.length, learned: items.filter((item) => learned.isLearned(item.id)).length }
  const shown = items.filter((item) => filter === 'all' || learned.isLearned(item.id) === (filter === 'learned'))
  const setFilterValue = (value: 'all' | 'unlearned' | 'learned') => { setFilter(value); setProgress(filterKey, value) }
  const shownIds = shown.map((item) => item.id)
  const updateSelected = (id: string) => setSelectedIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id])
  const bulkSetLearned = (value: boolean) => { learned.setMany(selectedIds, value); setSelectedIds([]) }
  useEffect(() => {
    const token = localStorage.getItem('access_token')
    if (!token) {
      setNotebookWords(new Set())
      setNotebookLoadError(false)
      return
    }
    let cancelled = false
    setNotebookLoadError(false)
    void apiClient.get<NotebookListResponse>('/api/notebook', { params: { page: 1, page_size: 100 } })
      .then((response) => {
        if (!cancelled) {
          setNotebookWords(new Set(response.data.items.map((entry) => entry.vocab_word)))
          setNotebookLoadError(false)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setNotebookLoadError(true)
          setNotebookNotice('Chưa tải được trạng thái sổ tay.')
        }
      })
    return () => { cancelled = true }
  }, [groupId, level, notebookRetry])
  const addToNotebook = async (item: CurriculumItem) => {
    const word = item.word?.trim()
    if (!word) return
    if (!localStorage.getItem('access_token')) {
      setNotebookNotice('Bạn cần đăng nhập để lưu từ vào sổ tay.')
      return
    }
    if (notebookWords.has(word)) return
    setNotebookBusyWord(word)
    setNotebookNotice(null)
    try {
      await apiClient.post('/api/notebook/add', {
        vocab_word: word,
        vocab_reading: item.furigana || '',
        vocab_meaning: item.meaning_vi || '',
        jlpt_level: level,
      })
      setNotebookWords((current) => new Set(current).add(word))
      setNotebookNotice(`✓ Đã lưu “${word}” vào sổ tay.`)
    } catch (error) {
      console.error(error)
      setNotebookNotice('Không thể lưu từ vào sổ tay. Vui lòng thử lại.')
    } finally {
      setNotebookBusyWord(null)
    }
  }
  return <>
    <div className="vocab-list-toolbar">
      <div className="vocab-filter-tabs" role="group" aria-label="Lọc từ vựng">
        <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilterValue('all')}>Tất cả ({counts.all})</button>
        <button type="button" aria-pressed={filter === 'unlearned'} onClick={() => setFilterValue('unlearned')}>Chưa thuộc ({counts.all - counts.learned})</button>
        <button type="button" aria-pressed={filter === 'learned'} onClick={() => setFilterValue('learned')}>Đã thuộc ({counts.learned})</button>
      </div>
      <button className="learn-action-button bauhaus-focus" type="button" aria-pressed={selectMode} onClick={() => { setSelectMode(!selectMode); setSelectedIds([]) }}>{selectMode ? 'Xong' : 'Chọn'}</button>
      {selectMode && <div className="vocab-bulk-tools">
        <button type="button" onClick={() => setSelectedIds((current) => [...new Set([...current, ...shownIds])])}>Chọn tất cả (theo bộ lọc hiện tại)</button>
        <button type="button" onClick={() => setSelectedIds([])}>Bỏ chọn</button>
      </div>}
    </div>
    {notebookNotice && <div className="learn-notebook-notice" role={notebookLoadError ? 'alert' : 'status'}>
      <span>{notebookNotice}</span>
      {notebookLoadError && <button type="button" className="learn-action-button bauhaus-focus" onClick={() => setNotebookRetry((value) => value + 1)}>Thử lại</button>}
    </div>}
    {selectMode && selectedIds.length > 0 && <div className="vocab-selection-bar" role="region" aria-label="Thao tác với từ đã chọn">
      <span>Đã chọn {selectedIds.length} từ</span>
      <button type="button" onClick={() => bulkSetLearned(true)}>Đánh dấu đã thuộc</button>
      <button type="button" onClick={() => bulkSetLearned(false)}>Bỏ đánh dấu</button>
      <button type="button" onClick={() => onReview(selectedIds)}>Ôn các từ đã chọn</button>
    </div>}
    {shown.length === 0 ? <div className="learn-empty-state">{filter === 'learned' ? 'Chưa có từ nào được đánh dấu đã thuộc.' : 'Bạn đã thuộc hết từ trong bài này.'} <button className="learn-action-button bauhaus-focus" type="button" onClick={() => setFilterValue('all')}>Xem tất cả</button></div> :
      <div className="learn-item-grid vocab-compact-list">{shown.map((item, index) => <VocabCard key={item.id} item={item} learned={learned.isLearned(item.id)} toggleLearned={() => learned.toggle(item.id)} selectMode={selectMode} selected={selectedIds.includes(item.id)} toggleSelected={() => updateSelected(item.id)} accordionName={`vocab-${level}-${groupId}`} notebookAdded={notebookWords.has(item.word ?? '')} notebookBusy={notebookBusyWord === item.word} addToNotebook={() => { void addToNotebook(item) }} entranceDelay={Math.min(index, 8) * 35} />)}</div>}
  </>
}

function GrammarCard({ item, accordionName, learned, toggleLearned }: { item: CurriculumItem; accordionName: string; learned: boolean; toggleLearned: () => void }) {
  return (
    <details name={accordionName} className={`learn-item-card learn-grammar-card learn-grammar-row ${learned ? 'is-learned' : ''}`} data-item-id={item.id}>
      <summary>
        <div className="learn-grammar-summary-copy">
          <div className="learn-item-heading">
            <div>
              <h3 className="learn-japanese learn-grammar-point">{item.grammar_point}</h3>
            </div>
          </div>
          {item.meaning_vi && <p className="learn-meaning learn-grammar-summary-meaning">{item.meaning_vi}</p>}
        </div>
        <span className="learn-grammar-chevron" aria-hidden="true">⌄</span>
      </summary>
      <div className="learn-grammar-expanded">
        {item.structure && <p className="learn-structure"><strong>Cấu trúc:</strong> <span className="learn-japanese">{item.structure}</span></p>}
        <Examples examples={item.examples} />
        {item.tips && <p className="learn-tip"><strong>Giải thích:</strong> {item.tips}</p>}
        <div className="learn-row-actions learn-grammar-progress-action">
          <button type="button" className="learn-action-button bauhaus-focus" aria-pressed={learned} onClick={toggleLearned}>{learned ? '✓ Đã học' : 'Đã học'}</button>
        </div>
      </div>
    </details>
  )
}

function GrammarList({ items, level, groupId }: { items: CurriculumItem[]; level: CurriculumLevel; groupId: string }) {
  const learned = useLearnedWords(level, groupId, items.length, 'grammar')
  return <div className="learn-item-grid learn-grammar-list">{items.map((item) => <GrammarCard key={item.id} item={item} accordionName={`grammar-${level}-${groupId}`} learned={learned.isLearned(item.id)} toggleLearned={() => learned.toggle(item.id)} />)}</div>
}

function KanaCard({ item }: { item: KanaItem }) {
  const audio = useKanaAudio(item)
  return <article className="learn-kana-card" key={item.id}>
    <span className="learn-kana-character">{item.character}</span>
    <span className="learn-kana-romaji">{item.romaji}</span>
    {item.subcategory && <span className="learn-kana-subcategory">{item.subcategory}</span>}
    {item.mnemonic_tip && <p>{item.mnemonic_tip}</p>}
    {audio.canPlay && <AudioButton id={item.id} text={item.character} kind="kana" audioUrl={item.audio_url} className="mt-2" />}
  </article>
}

function KanaGrid({ items }: { items: KanaItem[] }) {
  const byCategory = useMemo(() => {
    const grouped = new Map<string, KanaItem[]>()
    for (const item of items) {
      const current = grouped.get(item.category) ?? []
      current.push(item)
      grouped.set(item.category, current)
    }
    return [...grouped.entries()]
  }, [items])

  if (!items.length) return <div className="learn-empty-state">Không có chữ trong nhóm này.</div>
  return (
    <div className="learn-kana-sections">
      {byCategory.map(([category, categoryItems]) => (
        <section className="learn-kana-section" key={category}>
          <div className="learn-section-heading">
            <h2>{category}</h2>
            <span>{categoryItems.length} chữ</span>
          </div>
          <div className="learn-kana-grid">
            {categoryItems.map((item) => (
              <KanaCard item={item} key={item.id} />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

interface LearnScreenProps {
  section?: LearnSection
  isLoggedIn?: boolean
  onOpenAuthModal?: () => void
}

export default function LearnScreen({
  section = 'beginner',
  isLoggedIn = false,
  onOpenAuthModal = () => undefined,
}: LearnScreenProps) {
  const [level, setLevel] = useState<CurriculumLevel>('N5')
  const [kind, setKind] = useState<CurriculumKind | 'kana'>(section === 'beginner' ? 'kana' : 'vocab')
  const [alphabetType, setAlphabetType] = useState<AlphabetType>('Hiragana')
  const [selectedGroupId, setSelectedGroupId] = useState('')
  const [groupSearch, setGroupSearch] = useState('')
  const [learnOpen, setLearnOpen] = useState(false)
  const [flashcardsOpen, setFlashcardsOpen] = useState(false)
  const [quizOpen, setQuizOpen] = useState(false)
  const [blankOpen, setBlankOpen] = useState(false)
  const [memoryOpen, setMemoryOpen] = useState(false)
  const [bambooOpen, setBambooOpen] = useState(false)
  const [chatLineOpen, setChatLineOpen] = useState(false)
  const [activeGrammarGame, setActiveGrammarGame] = useState<6 | 8 | 9 | null>(null)
  const grammarGameStageRef = useRef<HTMLDivElement>(null)
  const [reviewIds, setReviewIds] = useState<string[] | null>(null)
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  useEffect(() => {
    const nextKind: CurriculumKind | 'kana' = section === 'beginner' ? 'kana' : 'vocab'
    setKind(nextKind)
    setSelectedGroupId('')
    setGroupSearch('')
    setLearnOpen(false)
    setFlashcardsOpen(false)
    setQuizOpen(false)
    setBlankOpen(false)
    setMemoryOpen(false)
    setBambooOpen(false)
    setChatLineOpen(false)
    setActiveGrammarGame(null)
    setReviewIds(null)
  }, [section])

  const groupId = selectedGroupId
  const { groups: groupsQuery, items: itemsQuery } = useLesson(level, kind === 'kana' ? 'vocab' : kind, groupId, kind !== 'kana')
  const groups = groupsQuery.data ?? []
  const selectedGroup = groups.find((group) => group.id === selectedGroupId) ?? groups[0]
  const learningProgressQuery = useQuery({
    queryKey: ['learning-progress', level],
    queryFn: () => fetchLearningProgress(level),
    enabled: kind === 'vocab' && isLoggedIn,
    retry: 1,
  })
  const dbProgressByLesson = new Map((learningProgressQuery.data ?? []).map((progress) => [progress.lesson_id, progress]))
  const learnedProgress = useLearnedWords(level, selectedGroup?.id ?? '', selectedGroup?.count ?? 0, kind)
  const nextProgressCount = kind === 'vocab'
    ? (dbProgressByLesson.get(selectedGroup?.id ?? '')?.known_items ?? learnedProgress.count)
    : learnedProgress.count
  const nextProgressPercent = selectedGroup?.count ? Math.min(100, Math.round(nextProgressCount / selectedGroup.count * 100)) : 0
  const selectedLearningProgress = kind === 'vocab' ? dbProgressByLesson.get(selectedGroup?.id ?? '') : undefined
  useEffect(() => {
    if (kind !== 'kana' && groups.length && !groups.some((group) => group.id === selectedGroupId)) {
      setSelectedGroupId(groups[0].id)
    }
  }, [groups, kind, selectedGroupId])
  useEffect(() => {
    const refresh = () => { void learningProgressQuery.refetch() }
    window.addEventListener('learning-progress-updated', refresh)
    return () => window.removeEventListener('learning-progress-updated', refresh)
  }, [learningProgressQuery.refetch])
  const kanaQuery = useQuery({
    queryKey: ['curriculum-alphabet', alphabetType],
    queryFn: () => fetchKana(alphabetType),
    enabled: kind === 'kana',
    retry: 1,
  })
  const gamesQuery = useQuery({
    queryKey: ['curriculum-games', level, kind, selectedGroupId],
    queryFn: () => fetchCurriculumGames(level, kind === 'kana' ? 'vocab' : kind, selectedGroupId),
    enabled: kind !== 'kana' && Boolean(selectedGroupId),
    retry: 1,
  })
  const grammarLevelItemsQuery = useQuery({
    queryKey: ['curriculum-grammar-level-items', level],
    queryFn: () => fetchCurriculumItems(level, 'grammar', ''),
    enabled: kind === 'grammar' && Boolean(selectedGroupId),
    retry: 1,
  })
  const flashcardsAvailable = gamesQuery.data?.some((game) => game.id === 1 && game.available) ?? false
  const flashcardsHaveData = kind === 'vocab' && itemsQuery.isSuccess && hasFlashcardData(itemsQuery.data)
  const quizAvailable = gamesQuery.data?.some((game) => game.id === 2 && game.available) ?? false
  const quizHasData = kind === 'vocab' && itemsQuery.isSuccess && hasVocabularyQuizData(itemsQuery.data)
  const blankAvailable = gamesQuery.data?.some((game) => game.id === 3 && game.available) ?? false
  const blankHasData = kind === 'vocab' && itemsQuery.isSuccess && hasVocabBlankData(itemsQuery.data)
  const memoryAvailable = gamesQuery.data?.some((game) => game.id === 4 && game.available) ?? false
  const memoryHasData = kind === 'vocab' && itemsQuery.isSuccess && hasVocabMemoryData(itemsQuery.data)
  const bambooAvailable = gamesQuery.data?.some((game) => game.id === 11 && game.available) ?? false
  const bambooHasData = kind === 'vocab' && itemsQuery.isSuccess && hasBambooData(itemsQuery.data)
  const raceAvailable = gamesQuery.data?.some((game) => game.id === 5 && game.available) ?? false
  const raceHasData = kind === 'vocab' && itemsQuery.isSuccess && hasVocabularyQuizData(itemsQuery.data)
  const detectiveAvailable = gamesQuery.data?.some((game) => game.id === 6 && game.available) ?? false
  const detectiveHasData = kind === 'grammar' && itemsQuery.isSuccess && grammarLevelItemsQuery.isSuccess
    && buildGrammarDetectiveQuestions(itemsQuery.data, grammarLevelItemsQuery.data).length >= 3
  const orderAvailable = gamesQuery.data?.some((game) => game.id === 8 && game.available) ?? false
  const orderHasData = kind === 'grammar' && itemsQuery.isSuccess && buildSentenceOrderQuestions(itemsQuery.data).length >= 3
  const translationAvailable = gamesQuery.data?.some((game) => game.id === 9 && game.available) ?? false
  const chatLineAvailable = gamesQuery.data?.some((game) => game.id === 12 && game.available) ?? false
  const translationHasData = kind === 'grammar' && itemsQuery.isSuccess && grammarLevelItemsQuery.isSuccess
    && buildGrammarTranslationQuestions(itemsQuery.data, grammarLevelItemsQuery.data).length >= 3
  useEffect(() => {
    if (activeGrammarGame === null) return
    const frame = window.requestAnimationFrame(() => {
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      grammarGameStageRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [activeGrammarGame])
  const visibleGroups = groups.filter((group) =>
    `${group.title}`.toLocaleLowerCase().includes(groupSearch.toLocaleLowerCase()),
  )
  const isGroupComplete = (group: CurriculumGroup) => {
    const serverProgress = kind === 'vocab' ? dbProgressByLesson.get(group.id) : undefined
    if (serverProgress) return serverProgress.is_completed
    const progressKey = `${level.toLowerCase()}:${kind}:${group.id}`
    const passedBoss = getProgress<{ passedBoss?: boolean }>(progressKey, {}).passedBoss
    const learnedCount = getProgress<string[]>(`${progressKey}:learned`, []).length
    return Boolean(passedBoss) || (group.count > 0 && learnedCount >= group.count)
  }
  const completedCount = groups.filter(isGroupComplete).length

  const getGroupProgress = (group: CurriculumGroup) => {
    const serverProgress = kind === 'vocab' ? dbProgressByLesson.get(group.id) : undefined
    const progressKey = `${level.toLowerCase()}:${kind}:${group.id}`
    const status = getProgress<{ passedBoss?: boolean }>(progressKey, {})
    const localLearnedCount = getProgress<string[]>(`${progressKey}:learned`, []).length
    // A backend "unlocked" flag is not proof of completion. The previous
    // lesson must reach 80%, unless its boss has been passed.
    const learnedCount = Math.max(serverProgress?.known_items ?? 0, localLearnedCount)
    const passedBoss = Boolean(status.passedBoss)
    return {
      passedBoss,
      learnedCount: Math.min(group.count, learnedCount),
      hasReachedThreshold: passedBoss
        || (group.count > 0 && learnedCount / group.count >= 0.8),
    }
  }

  // A lesson can only be reached through an already-unlocked preceding lesson.
  // This makes the 80% rule apply sequentially, rather than allowing a later
  // lesson to be opened from progress that was recorded out of order.
  const isLessonLocked = (index: number): boolean => {
    if (index === 0) return false
    if (!isLoggedIn) return true
    const previousGroup = groups[index - 1]
    return !previousGroup || isLessonLocked(index - 1) || !getGroupProgress(previousGroup).hasReachedThreshold
  }

  const selectLesson = (group: CurriculumGroup, index: number) => {
    if (isLessonLocked(index)) {
      if (!isLoggedIn) {
        setToastMessage('Vui lòng đăng nhập để tiếp tục mở khóa các bài tiếp theo.')
        onOpenAuthModal()
      } else {
        const previousGroup = groups[index - 1]
        setToastMessage(`Bạn cần hoàn thành ít nhất 80% ${previousGroup?.title ?? `Bài ${index}`} để mở khóa bài này.`)
      }
      return
    }
    setSelectedGroupId(group.id)
    setFlashcardsOpen(false)
    setQuizOpen(false)
    setBlankOpen(false)
    setMemoryOpen(false)
    setBambooOpen(false)
    setChatLineOpen(false)
    setActiveGrammarGame(null)
  }

  const chooseKind = (nextKind: CurriculumKind | 'kana') => {
    setKind(nextKind)
    setSelectedGroupId('')
    setGroupSearch('')
    setLearnOpen(false)
    setFlashcardsOpen(false)
    setQuizOpen(false)
    setBlankOpen(false)
    setMemoryOpen(false)
    setBambooOpen(false)
    setChatLineOpen(false)
    setActiveGrammarGame(null)
  }
  const toggleGrammarGame = (gameId: 6 | 8 | 9) => {
    setChatLineOpen(false)
    setActiveGrammarGame((current) => current === gameId ? null : gameId)
  }
  const toggleChatLine = () => {
    setActiveGrammarGame(null)
    setChatLineOpen((open) => !open)
  }

  return (
    <div className="learn-page">
      {toastMessage && <Toast message={toastMessage} onClose={() => setToastMessage(null)} />}
      <header className="learn-hero">
        <div>
          <p className="learn-eyebrow">LỘ TRÌNH GIÁO TRÌNH</p>
          <h1>Học từng bước, nhớ lâu hơn</h1>
          <p>Chọn cấp độ, mở bài đang học và xem từ vựng hoặc ngữ pháp theo giáo trình.</p>
        </div>
        <div className="learn-hero-mark" aria-hidden="true">学</div>
      </header>

      {section === 'beginner' && <section className="learn-controls" aria-label="Chọn nội dung học">
        {section === 'beginner' ? (
          <div className="learn-segmented-control learn-script-switch" role="group" aria-label="Bảng chữ cái">
            {scripts.map((item) => (
              <button className={`learn-choice bauhaus-focus ${alphabetType === item ? 'is-active' : ''}`} key={item} type="button" aria-pressed={alphabetType === item} onClick={() => setAlphabetType(item)}>{item}</button>
            ))}
          </div>
        ) : <>
              <div className="learn-choice-row learn-level-switch" role="group" aria-label="Cấp độ JLPT">
            {levels.map((item) => (
                  <button className={`learn-choice bauhaus-focus ${level === item ? 'is-active' : ''}`} key={item} type="button" aria-pressed={level === item} onClick={() => { setLevel(item); setSelectedGroupId(''); setLearnOpen(false); setChatLineOpen(false); setActiveGrammarGame(null) }}>{item}</button>
            ))}
          </div>
          <div className="learn-segmented-control learn-content-switch" role="group" aria-label="Loại nội dung">
            {kinds.map((item) => (
              <button className={`learn-choice bauhaus-focus ${kind === item.id ? 'is-active' : ''}`} key={item.id} type="button" aria-pressed={kind === item.id} onClick={() => chooseKind(item.id)}>{item.label}</button>
            ))}
          </div>
        </>}
        {kind !== 'kana' && groups.length > 0 && (
          <label className="learn-search-label learn-search-top">
            <span className="sr-only">Tìm bài hoặc mẫu</span>
            <input value={groupSearch} onChange={(event) => setGroupSearch(event.target.value)} placeholder="Tìm bài / unit / chặng..." />
          </label>
        )}
      </section>}

      {kind === 'kana' ? (
        <section className="learn-kana-content" aria-label={alphabetType}>
          <div className="learn-content-title">
            <div>
              <p className="learn-eyebrow">BẢNG CHỮ CÁI</p>
              <h2>{alphabetType}</h2>
            </div>
            <span className="learn-source-pill">{kanaQuery.data?.length ?? 0} mục</span>
          </div>
          {kanaQuery.isPending && <LoadState label="Đang tải bảng chữ cái..." />}
          {kanaQuery.isError && <ErrorState onRetry={() => void kanaQuery.refetch()} isRetrying={kanaQuery.isFetching} message="Chưa tải được bảng chữ cái." />}
          {kanaQuery.isSuccess && <KanaLearningPath items={kanaQuery.data} alphabetType={alphabetType} />}
        </section>
      ) : (
        <div className="learn-journey">
          <section className={`learn-next-lesson ${!groupsQuery.isSuccess || !selectedGroup ? 'is-unavailable' : ''}`} aria-label="Bài học tiếp theo">
            <div>
              <p className="learn-eyebrow">HỌC TIẾP TỪ CHỖ BẠN ĐANG DỞ</p>
              <h2>{selectedGroup?.title ?? `Bắt đầu ${level}`} · {kind === 'vocab' ? 'Từ vựng' : 'Ngữ pháp'} {level}</h2>
              {groupsQuery.isSuccess && selectedGroup && kind === 'vocab' && <p className="learn-next-progress-label">Đã thuộc {nextProgressCount}/{selectedGroup.count} từ</p>}
              {groupsQuery.isSuccess && selectedGroup && kind === 'grammar' && <p className="learn-next-progress-label">Đã học {Math.min(nextProgressCount, selectedGroup.count)}/{selectedGroup.count} mẫu</p>}
              {groupsQuery.isSuccess && selectedGroup && <div className="learn-next-progress" role="progressbar" aria-label={kind === 'vocab' ? 'Tiến độ từ đã thuộc' : 'Tiến độ bài học'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={nextProgressPercent}><span style={{ width: `${nextProgressPercent}%` }} /></div>}
            </div>
            <div className="learn-next-lesson-actions">
              <div className="learn-next-levels" role="group" aria-label="Cấp độ JLPT">
                {levels.map((item) => (
                  <button className={`learn-next-level bauhaus-focus ${level === item ? 'is-active' : ''}`} key={item} type="button" aria-pressed={level === item} onClick={() => { setLevel(item); setSelectedGroupId(''); setLearnOpen(false); setChatLineOpen(false); setActiveGrammarGame(null) }}>{item}</button>
                ))}
              </div>
              {groupsQuery.isSuccess && selectedGroup && <button type="button" className="learn-next-button bauhaus-focus" onClick={() => document.getElementById('learn-lesson-content')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>Tiếp tục học <span aria-hidden="true">→</span></button>}
            </div>
          </section>
          <section className="learn-catalog" aria-label="Lưới bài học">
            <div className="learn-catalog-heading">
              <div>{sourceLabel(level, kind) && <p className="learn-eyebrow">{sourceLabel(level, kind)}</p>}<h2>Đang học {level}</h2>{groupsQuery.isSuccess && <p>{completedCount}/{groups.length} hoàn thành</p>}</div>
              {groupsQuery.data && <span className="learn-count-badge">{groups.length} bài</span>}
            </div>
            {groups.length > 8 && <label className="learn-search-label"><span className="sr-only">Tìm bài hoặc mẫu</span><input value={groupSearch} onChange={(event) => setGroupSearch(event.target.value)} placeholder="Tìm bài / unit / chặng..." /></label>}
            {groupsQuery.isPending && <LoadState label="Đang tải danh sách bài..." />}
            {groupsQuery.isError && <ErrorState onRetry={() => void groupsQuery.refetch()} isRetrying={groupsQuery.isFetching} />}
            {groupsQuery.isSuccess && groups.length === 0 && (
              <div className="learn-empty-state">Chưa có nhóm bài cho lựa chọn này.</div>
            )}
            {groupsQuery.isSuccess && groups.length > 0 && visibleGroups.length === 0 && (
              <div className="learn-empty-state">Không tìm thấy bài phù hợp.</div>
            )}
            {groupsQuery.isSuccess && visibleGroups.length > 0 && (
              <nav className="learn-group-grid">
                {visibleGroups.map((group: CurriculumGroup) => {
                  const selected = (selectedGroup?.id ?? '') === group.id
                  const index = groups.findIndex((candidate) => candidate.id === group.id)
                  const savedStatus = getProgress<{ stars?: number; passedBoss?: boolean }>(`${level.toLowerCase()}:${kind}:${group.id}`, {})
                  const groupProgress = getGroupProgress(group)
                  const groupLearnedCount = groupProgress.learnedCount
                  const stars = savedStatus.stars ?? 0
                  const complete = Boolean(savedStatus.passedBoss) || (group.count > 0 && groupLearnedCount >= group.count)
                  const locked = isLessonLocked(index)
                  return (
                    <button
                      className={`learn-group-button learn-group-tile bauhaus-focus ${selected ? 'is-active' : ''} ${locked ? 'is-locked' : ''}`}
                      key={group.id}
                      type="button"
                      aria-pressed={selected}
                      aria-disabled={locked}
                      onClick={() => selectLesson(group, index)}

                    >
                      <span className="learn-group-title">{group.title}</span>
                      <span className="learn-group-count">{group.count}</span>
                      <small>{complete ? `Hoàn thành${savedStatus.passedBoss ? ` ${'★'.repeat(stars || 1)}` : ''} · ${kind === 'vocab' ? 'Đã thuộc' : 'Đã học'} ${groupLearnedCount}/${group.count}` : locked ? (isLoggedIn ? '🔒 Cần 80% bài trước' : '🔒 Đăng nhập để mở') : kind === 'vocab' ? `Đã thuộc ${groupLearnedCount}/${group.count}` : `Đã học ${groupLearnedCount}/${group.count}`}</small>
                    </button>
                  )
                })}
              </nav>
            )}
          </section>

          <section className="learn-content" id="learn-lesson-content" aria-busy={itemsQuery.isPending}>
            <div className="sr-only" role="status" aria-live="polite">
              {itemsQuery.isPending ? 'Đang tải nội dung bài học.' : itemsQuery.isSuccess ? `Đã tải ${itemsQuery.data.length} mục học.` : ''}
            </div>
            <div className="learn-content-toolbar">
              <div className="learn-segmented-control learn-content-switch" role="group" aria-label="Loại nội dung">
                {kinds.map((item) => (
                  <button className={`learn-choice bauhaus-focus ${kind === item.id ? 'is-active' : ''}`} key={item.id} type="button" aria-pressed={kind === item.id} onClick={() => chooseKind(item.id)}>{item.label}</button>
                ))}
              </div>
              {groups.length > 0 && <label className="learn-search-label learn-search-content">
                <span className="sr-only">Tìm bài hoặc mẫu</span>
                <input value={groupSearch} onChange={(event) => setGroupSearch(event.target.value)} placeholder="Tìm bài / unit / chặng..." />
              </label>}
            </div>
            <div className="learn-content-title">
              <div>
                <p className="learn-eyebrow">{level} · {kind === 'vocab' ? 'TỪ VỰNG' : 'NGỮ PHÁP'}</p>
                <h2>{selectedGroup?.title ?? (kind === 'vocab' ? 'Chọn một bài' : 'Chọn một mẫu')}</h2>
              </div>
              <span className="learn-source-pill">{selectedGroup?.count ?? 0} mục</span>
            </div>
            {!selectedGroup && <LessonShell title="Bản đồ trạm học"><p>Chọn một bài để xem nội dung và điều hướng.</p></LessonShell>}
            {itemsQuery.isPending && selectedGroup && <LoadState label="Đang tải nội dung bài..." />}
            {itemsQuery.isError && <ErrorState onRetry={() => void itemsQuery.refetch()} />}
            {itemsQuery.isSuccess && itemsQuery.data.length === 0 && (
              <div className="learn-empty-state">Bài này chưa có mục học.</div>
            )}
            {itemsQuery.isSuccess && itemsQuery.data.length > 0 && (
              <>
                <p className="learn-results-count">Đang xem {itemsQuery.data.length} mục trong {selectedGroup?.title}.</p>
                {kind === 'vocab' && gamesQuery.isPending && <LoadState label="Đang kiểm tra trò chơi khả dụng..." />}
                {kind === 'vocab' && gamesQuery.isError && <ErrorState onRetry={() => void gamesQuery.refetch()} />}
                {kind === 'vocab' && (
                  <div className="learn-chunk-progress-card" aria-label="Tiến độ chặng học">
                    <div className="learn-chunk-progress-copy">
                      <strong>Chặng {Math.min((selectedLearningProgress?.current_chunk ?? 0) + 1, selectedLearningProgress?.chunk_count ?? 1)}</strong>
                      <span>{selectedLearningProgress?.sessions_completed ?? 0}/{selectedLearningProgress?.chunk_count ?? 1} chặng · {nextProgressCount}/{selectedGroup?.count ?? 0} từ đã thuộc</span>
                    </div>
                  </div>
                )}
                {kind === 'vocab' && (
                  <div className="learn-activity-bar" role="group" aria-label="Chọn hoạt động học">
                    <button type="button" aria-pressed={learnOpen} className={`learn-activity-option learn-option-primary ${learnOpen ? 'is-active' : ''}`} onClick={() => { setLearnOpen((open) => !open); setFlashcardsOpen(false); setQuizOpen(false); setBlankOpen(false); setMemoryOpen(false); setBambooOpen(false); setReviewIds(null) }}>Học</button>
                    <button type="button" aria-pressed={!learnOpen && !flashcardsOpen && !quizOpen && !blankOpen && !memoryOpen && !bambooOpen} className={`learn-activity-option ${!learnOpen && !flashcardsOpen && !quizOpen && !blankOpen && !memoryOpen && !bambooOpen ? 'is-active' : ''}`} onClick={() => { setLearnOpen(false); setFlashcardsOpen(false); setQuizOpen(false); setBlankOpen(false); setMemoryOpen(false); setBambooOpen(false); setReviewIds(null) }}>Danh sách</button>
                    <button type="button" aria-pressed={flashcardsOpen} className={`learn-activity-option ${flashcardsOpen ? 'is-active' : ''}`} disabled={!flashcardsAvailable || !flashcardsHaveData} onClick={() => { setLearnOpen(false); setFlashcardsOpen(!flashcardsOpen); setQuizOpen(false); setBlankOpen(false); setMemoryOpen(false); setBambooOpen(false) }}>Flashcard</button>
                    <button type="button" aria-pressed={quizOpen} className={`learn-activity-option ${quizOpen ? 'is-active' : ''}`} disabled={!quizAvailable || !quizHasData} onClick={() => { setLearnOpen(false); setQuizOpen(!quizOpen); setFlashcardsOpen(false); setBlankOpen(false); setMemoryOpen(false); setBambooOpen(false) }}>Trắc nghiệm</button>
                    <button type="button" aria-pressed={blankOpen} className={`learn-activity-option ${blankOpen ? 'is-active' : ''}`} disabled={!blankAvailable || !blankHasData} onClick={() => { setLearnOpen(false); setBlankOpen(!blankOpen); setFlashcardsOpen(false); setQuizOpen(false); setMemoryOpen(false); setBambooOpen(false) }}>Điền từ</button>
                    <button type="button" aria-pressed={memoryOpen} className={`learn-activity-option ${memoryOpen ? 'is-active' : ''}`} disabled={!memoryAvailable || !memoryHasData} onClick={() => { setLearnOpen(false); setMemoryOpen(!memoryOpen); setFlashcardsOpen(false); setQuizOpen(false); setBlankOpen(false); setBambooOpen(false) }}>Nối cặp</button>
                    {bambooAvailable && bambooHasData && <button type="button" className={`learn-activity-option ${bambooOpen ? 'is-active' : ''}`} aria-pressed={bambooOpen} onClick={() => { setLearnOpen(false); setBambooOpen((open) => !open); setFlashcardsOpen(false); setQuizOpen(false); setBlankOpen(false); setMemoryOpen(false) }}>Gấu trúc hái tre</button>}
                    <button type="button" aria-pressed="false" className="learn-activity-option is-coming" disabled>Boss · sắp có</button>
                  </div>
                )}
                {kind === 'grammar' && gamesQuery.isPending && <LoadState label="Đang kiểm tra trò chơi ngữ pháp khả dụng..." />}
                {kind === 'grammar' && gamesQuery.isError && <ErrorState onRetry={() => void gamesQuery.refetch()} />}
                {kind === 'grammar' && (chatLineAvailable || detectiveAvailable && detectiveHasData || orderAvailable && orderHasData || translationAvailable && translationHasData) && (
                  <section className="learn-grammar-game-picker" aria-label="Trạm trò chơi ngữ pháp">
                    <div className="learn-grammar-game-options" role="group" aria-label="Chọn trò chơi ngữ pháp">
                      {detectiveAvailable && detectiveHasData && <button type="button" className={`learn-activity-option ${activeGrammarGame === 6 ? 'is-active' : ''}`} aria-pressed={activeGrammarGame === 6} onClick={() => toggleGrammarGame(6)}>Thám tử</button>}
                      {orderAvailable && orderHasData && <button type="button" className={`learn-activity-option ${activeGrammarGame === 8 ? 'is-active' : ''}`} aria-pressed={activeGrammarGame === 8} onClick={() => toggleGrammarGame(8)}>Ghép câu</button>}
                      {translationAvailable && translationHasData && <button type="button" className={`learn-activity-option ${activeGrammarGame === 9 ? 'is-active' : ''}`} aria-pressed={activeGrammarGame === 9} onClick={() => toggleGrammarGame(9)}>Dịch câu</button>}
                      {chatLineAvailable && <button type="button" className={`learn-activity-option ${chatLineOpen ? 'is-active' : ''}`} aria-pressed={chatLineOpen} onClick={toggleChatLine}>Chat LINE với Yuki</button>}
                    </div>
                  </section>
                )}
                {chatLineOpen && kind === 'grammar' && chatLineAvailable && itemsQuery.isSuccess && <div className="learn-grammar-game-stage"><div className="learn-grammar-game-stage-heading"><h3>Chat LINE · {selectedGroup?.title}</h3><button type="button" className="learn-action-button bauhaus-focus" onClick={() => setChatLineOpen(false)}>Đóng game</button></div><ChatLineGame key={`chat-line:${level}:${selectedGroup?.id}`} level={level} groupId={selectedGroup?.id ?? ''} items={itemsQuery.data} onFinish={(result) => {
                  const key = `${level.toLowerCase()}:grammar:${selectedGroup?.id}:chat-line`
                  setProgress(key, { stars: result.stars, firstTryCorrect: result.firstTryCorrect, wrongItemIds: result.wrongItemIds })
                  if (result.wrongItemIds.length) setProgress(`${level.toLowerCase()}:grammar:${selectedGroup?.id}:chat-line:wrong`, result.wrongItemIds)
                }} /></div>}
                {activeGrammarGame !== null && <div ref={grammarGameStageRef} className="learn-grammar-game-stage" aria-live="polite">
                  <div className="learn-grammar-game-stage-heading"><h3>{activeGrammarGame === 6 ? 'Thám tử' : activeGrammarGame === 8 ? 'Ghép câu kéo thả' : 'Dịch câu chọn đáp án Nhật ↔ Việt'}</h3><button type="button" className="learn-action-button bauhaus-focus" onClick={() => setActiveGrammarGame(null)}>Đóng game</button></div>
                  {activeGrammarGame === 6 && detectiveAvailable && detectiveHasData && itemsQuery.isSuccess && grammarLevelItemsQuery.isSuccess && <GrammarDetectiveGame key={`detective:${level}:${selectedGroup?.id}`} items={itemsQuery.data} levelItems={grammarLevelItemsQuery.data} onFinish={(result) => setProgress(`${level.toLowerCase()}:grammar:${selectedGroup?.id}`, { ...getProgress<Record<string, unknown>>(`${level.toLowerCase()}:grammar:${selectedGroup?.id}`, {}), detectiveStars: result.stars, detectiveWrongItemIds: result.wrongItemIds })} />}
                  {activeGrammarGame === 8 && orderAvailable && orderHasData && itemsQuery.isSuccess && <GrammarSentenceOrderGame key={`sentence-order:${level}:${selectedGroup?.id}`} items={itemsQuery.data} onFinish={(result) => setProgress(`${level.toLowerCase()}:grammar:${selectedGroup?.id}`, { ...getProgress<Record<string, unknown>>(`${level.toLowerCase()}:grammar:${selectedGroup?.id}`, {}), sentenceOrderStars: result.stars, sentenceOrderWrongItemIds: result.wrongItemIds })} />}
                  {activeGrammarGame === 9 && translationAvailable && translationHasData && itemsQuery.isSuccess && grammarLevelItemsQuery.isSuccess && <GrammarTranslationGame key={`grammar-translation:${level}:${selectedGroup?.id}`} items={itemsQuery.data} levelItems={grammarLevelItemsQuery.data} onFinish={(result) => setProgress(`${level.toLowerCase()}:grammar:${selectedGroup?.id}`, { ...getProgress<Record<string, unknown>>(`${level.toLowerCase()}:grammar:${selectedGroup?.id}`, {}), translationStars: result.stars, translationWrongItemIds: result.wrongItemIds })} />}
                </div>}
                {!learnOpen && kind === 'vocab' && gamesQuery.isSuccess && flashcardsAvailable && flashcardsHaveData && (
                  <section className="learn-game-entry" aria-label="Trò chơi từ vựng">
                    <div>
                      <p className="learn-eyebrow">TRẠM TRÒ CHƠI</p>
                      <h3>1 · Flashcard lật thẻ</h3>
                      <p>Ôn từ trong {selectedGroup?.title} bằng cách tự đánh giá mức độ ghi nhớ.</p>
                    </div>
                    <button type="button" className="learn-action-button bauhaus-focus" onClick={() => { setLearnOpen(false); setFlashcardsOpen(!flashcardsOpen) }}>{flashcardsOpen ? 'Đóng game' : 'Chơi flashcard'}</button>
                  </section>
                )}
                {!learnOpen && kind === 'vocab' && quizAvailable && quizHasData && (
                  <section className="learn-game-entry" aria-label="Trắc nghiệm từ vựng">
                    <div>
                      <p className="learn-eyebrow">TRẠM TRÒ CHƠI</p>
                      <h3>2 · Trắc nghiệm</h3>
                      <p>Chọn nghĩa, từ hoặc cách đọc đúng; xem giải thích sau mỗi câu.</p>
                    </div>
                    <button type="button" className="learn-action-button bauhaus-focus" onClick={() => setQuizOpen(!quizOpen)}>{quizOpen ? 'Đóng game' : 'Chơi trắc nghiệm'}</button>
                  </section>
                )}
                {!learnOpen && kind === 'vocab' && blankAvailable && blankHasData && (
                  <section className="learn-game-entry" aria-label="Điền từ vào chỗ trống">
                    <div>
                      <p className="learn-eyebrow">TRẠM TRÒ CHƠI</p>
                      <h3>3 · Điền từ vào chỗ trống</h3>
                      <p>Gõ romaji, xem câu chuyển sang kana rồi kiểm tra đáp án.</p>
                    </div>
                    <button type="button" className="learn-action-button bauhaus-focus" onClick={() => setBlankOpen(!blankOpen)}>{blankOpen ? 'Đóng game' : 'Chơi điền từ'}</button>
                  </section>
                )}
                {!learnOpen && kind === 'vocab' && memoryAvailable && memoryHasData && (
                  <section className="learn-game-entry" aria-label="Nối cặp từ vựng">
                    <div>
                      <p className="learn-eyebrow">TRẠM TRÒ CHƠI</p>
                      <h3>4 · Nối cặp</h3>
                      <p>Ghép từ với nghĩa trước khi đồng hồ chạy quá lâu.</p>
                    </div>
                    <button type="button" className="learn-action-button bauhaus-focus" onClick={() => setMemoryOpen(!memoryOpen)}>{memoryOpen ? 'Đóng game' : 'Chơi nối cặp'}</button>
                  </section>
                )}
                {bambooOpen && kind === 'vocab' && bambooAvailable && bambooHasData && (
                  <section className="learn-grammar-game-stage" aria-label="Gấu trúc hái tre">
                    <BambooPandaEntry key={`bamboo:${level}:${selectedGroup?.id}`} items={itemsQuery.data} level={level} groupId={selectedGroup?.id ?? ''} onFinish={(result) => {
                      const key = `${level.toLowerCase()}:vocab:${selectedGroup?.id}`
                      const previous = getProgress<Record<string, unknown>>(key, {})
                      setProgress(key, { ...previous, bambooPandaStars: Math.max(Number(previous.bambooPandaStars ?? 0), result.stars), bambooPandaScore: Math.max(Number(previous.bambooPandaScore ?? 0), result.score), bambooPandaWrongItemIds: result.wrongItemIds })
                    }} />
                  </section>
                )}
                {flashcardsOpen && kind === 'vocab' && flashcardsAvailable && flashcardsHaveData && (
                  <FlashcardGame
                    key={`${level}:${selectedGroup?.id}`}
                    items={reviewIds ? itemsQuery.data.filter((item) => reviewIds.includes(item.id)) : itemsQuery.data}
                    level={level}
                    groupId={selectedGroup?.id ?? ''}
                    onFinish={(result) => setProgress(`${level.toLowerCase()}:vocab:${selectedGroup?.id}`, {
                      ...getProgress<Record<string, unknown>>(`${level.toLowerCase()}:vocab:${selectedGroup?.id}`, {}),
                      flashcardStars: result.stars,
                      flashcardWrongItemIds: result.wrongItemIds,
                      flashcardRememberedItemIds: result.rememberedItemIds,
                    })}
                  />
                )}
                {quizOpen && kind === 'vocab' && quizAvailable && quizHasData && (
                  <VocabularyQuizGame
                    key={`quiz:${level}:${selectedGroup?.id}`}
                    items={itemsQuery.data}
                    timedAvailable={raceAvailable && raceHasData}
                    onFinish={(result) => setProgress(`${level.toLowerCase()}:vocab:${selectedGroup?.id}`, {
                      ...getProgress<Record<string, unknown>>(`${level.toLowerCase()}:vocab:${selectedGroup?.id}`, {}),
                      quizStars: result.stars,
                      quizWrongItemIds: [...new Set(result.wrongItemIds)],
                    })}
                  />
                )}
                {blankOpen && kind === 'vocab' && blankAvailable && blankHasData && (
                  <VocabBlankGame
                    key={`blank:${level}:${selectedGroup?.id}`}
                    items={itemsQuery.data}
                    onFinish={(result) => setProgress(`${level.toLowerCase()}:vocab:${selectedGroup?.id}`, {
                      ...getProgress<Record<string, unknown>>(`${level.toLowerCase()}:vocab:${selectedGroup?.id}`, {}),
                      blankStars: result.stars,
                      blankWrongItemIds: result.wrongItemIds,
                    })}
                  />
                )}
                {memoryOpen && kind === 'vocab' && memoryAvailable && memoryHasData && (
                  <VocabMemoryMatchGame
                    key={`memory:${level}:${selectedGroup?.id}`}
                    items={itemsQuery.data}
                    onFinish={(result) => setProgress(`${level.toLowerCase()}:vocab:${selectedGroup?.id}`, {
                      ...getProgress<Record<string, unknown>>(`${level.toLowerCase()}:vocab:${selectedGroup?.id}`, {}),
                      memoryStars: result.stars,
                      memoryWrongItemIds: result.wrongItemIds,
                    })}
                  />
                )}
                {!chatLineOpen && !learnOpen && !flashcardsOpen && !quizOpen && !blankOpen && !memoryOpen && !bambooOpen && <LessonShell title={selectedGroup?.title ?? 'Bài học'}><p>Các trạm nội dung sẽ xuất hiện tại đây.</p></LessonShell>}
                {learnOpen && kind === 'vocab' && (
                  <MemriseDbSession
                    key={`learn:${level}:${selectedGroup?.id}`}
                    level={level}
                    groupId={selectedGroup?.id ?? ''}
                    isLoggedIn={isLoggedIn}
                    onClose={() => setLearnOpen(false)}
                  />
                )}
                {!(chatLineOpen || learnOpen || flashcardsOpen || quizOpen || blankOpen || memoryOpen || bambooOpen || activeGrammarGame !== null) && (
                  kind === 'vocab'
                    ? <VocabList items={itemsQuery.data} level={level} groupId={selectedGroup?.id ?? ''} onReview={(ids) => { setLearnOpen(false); setReviewIds(ids); setFlashcardsOpen(true); setQuizOpen(false); setBlankOpen(false); setMemoryOpen(false); setBambooOpen(false) }} />
                    : <GrammarList items={itemsQuery.data} level={level} groupId={selectedGroup?.id ?? ''} />
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
