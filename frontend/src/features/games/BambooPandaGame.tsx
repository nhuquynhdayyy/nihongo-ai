import { useCallback, useEffect, useRef, useState } from 'react'
import type { CurriculumItem } from '../learn/types'
import { Character } from '../../shared/characters/Character'
import { bambooFallSeconds, bambooSpeedTier, bambooRoundSeconds, bambooLaneDelay, bambooRestSeconds, createBambooRound, resolveBambooCatch, scoreBambooCatch, type BambooLane, type BambooRound } from './BambooPandaLogic'

type Props = { items: CurriculumItem[]; bestQuestionCount: number; onFinish: (result: { stars: number; score: number; wrongItemIds: string[]; questionCount: number }) => void }
const lanes: BambooLane[] = [0, 1, 2]
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

export function hasBambooData(items: CurriculumItem[]) { return createBambooRound(items.filter((item) => item.word && item.furigana && item.meaning_vi), 1) !== null }

export function BambooPandaGame({ items, bestQuestionCount, onFinish }: Props) {
  const [roundNo, setRoundNo] = useState(1)
  const [round, setRound] = useState<BambooRound | null>(() => createBambooRound(items, 1))
  const [lane, setLane] = useState<BambooLane>(1)
  const [hearts, setHearts] = useState(3)
  const [combo, setCombo] = useState(0)
  const [score, setScore] = useState(0)
  const [phase, setPhase] = useState<'playing' | 'answer' | 'finished'>('playing')
  const [speedNotice, setSpeedNotice] = useState(false)
  const [sound, setSound] = useState(true)
  const [slow] = useState(reducedMotion)
  const [elapsed, setElapsed] = useState(0)
  const [pandaState, setPandaState] = useState<'idle' | 'run' | 'happy' | 'dizzy'>('idle')
  const [wrongItemIds, setWrongItemIds] = useState<string[]>([])
  const laneRef = useRef<BambooLane>(1)
  const catchLaneRef = useRef<BambooLane | null>(1)
  const movingRef = useRef(false)
  const fixedStep = useRef(0)
  const rafRef = useRef(0)
  const lastRef = useRef(0)
  const elapsedRef = useRef(0)
  const resolvedLanesRef = useRef<Set<number>>(new Set())
  const roundRef = useRef(round)
  const heartsRef = useRef(hearts)
  const comboRef = useRef(combo)
  const scoreRef = useRef(score)
  const phaseRef = useRef(phase)
  const wrongIdsRef = useRef<string[]>([])
  const soundRef = useRef(sound)
  soundRef.current = sound
  laneRef.current = lane; roundRef.current = round; heartsRef.current = hearts; comboRef.current = combo; scoreRef.current = score; phaseRef.current = phase

  const move = useCallback((target: BambooLane) => {
    if (phaseRef.current !== 'playing') return
    const bounded = Math.max(0, Math.min(2, target)) as BambooLane
    const changedLane = bounded !== laneRef.current
    if (movingRef.current && roundNo >= 8) return
    setLane(bounded); laneRef.current = bounded
    if (roundNo >= 8 && changedLane) { movingRef.current = true; catchLaneRef.current = null }
    else catchLaneRef.current = bounded
    setPandaState('run')
    window.setTimeout(() => { movingRef.current = false; catchLaneRef.current = bounded; setPandaState((current) => current === 'run' ? 'idle' : current) }, roundNo >= 8 ? 150 : 90)
  }, [roundNo])

  const playCue = useCallback((cue: 'fast' | 'happy' | 'sad') => {
    if (!soundRef.current) return
    try {
      const context = new AudioContext()
      const notes = cue === 'happy' ? [523, 659, 784] : cue === 'sad' ? [392, 330, 220] : [440, 660]
      const spacing = cue === 'fast' ? .075 : .11
      notes.forEach((frequency, index) => {
        const start = context.currentTime + index * spacing
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        oscillator.type = cue === 'sad' ? 'triangle' : 'sine'
        oscillator.frequency.setValueAtTime(frequency, start)
        gain.gain.setValueAtTime(.0001, start)
        gain.gain.linearRampToValueAtTime(cue === 'sad' ? .045 : .065, start + .015)
        gain.gain.exponentialRampToValueAtTime(.0001, start + (cue === 'fast' ? .09 : .16))
        oscillator.connect(gain); gain.connect(context.destination)
        oscillator.start(start); oscillator.stop(start + (cue === 'fast' ? .095 : .17))
        oscillator.onended = () => { if (index === notes.length - 1) void context.close() }
      })
    } catch { /* audio is optional when the device blocks it */ }
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (['ArrowLeft', 'a', 'A'].includes(event.key)) { event.preventDefault(); move((laneRef.current - 1) as BambooLane) }
      if (['ArrowRight', 'd', 'D'].includes(event.key)) { event.preventDefault(); move((laneRef.current + 1) as BambooLane) }
      if (['1', '2', '3'].includes(event.key)) move((Number(event.key) - 1) as BambooLane)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [move])

  const settle = useCallback((landedLane: BambooLane) => {
    if (resolvedLanesRef.current.has(landedLane) || phaseRef.current !== 'playing' || !roundRef.current) return
    resolvedLanesRef.current.add(landedLane)
    const current = roundRef.current
    const answerLane = current.cards.findIndex((card) => card.id === current.answer.id) as BambooLane
    const playerOutcome = catchLaneRef.current === landedLane
      ? resolveBambooCatch(current, landedLane, landedLane)
      : landedLane === answerLane ? 'missed' : 'empty'
    const result = scoreBambooCatch(playerOutcome, comboRef.current, current.golden)
    const lost = result.heartsLost
    const nextHearts = Math.max(0, heartsRef.current - lost)
    setScore((value) => value + result.points); scoreRef.current += result.points
    setCombo(result.combo); comboRef.current = result.combo
    setHearts(nextHearts); heartsRef.current = nextHearts
    if (playerOutcome === 'wrong') { wrongIdsRef.current = [...wrongIdsRef.current, current.cards[laneRef.current].id]; setWrongItemIds(wrongIdsRef.current); setPandaState('dizzy'); playCue('sad') }
    else if (playerOutcome === 'missed') { setPandaState('dizzy'); playCue('sad') }
    else if (playerOutcome === 'correct') { setPandaState('happy'); playCue('happy') }
    if (resolvedLanesRef.current.size === 3) {
      setPhase(nextHearts > 0 ? 'answer' : 'finished')
      if (nextHearts === 0) onFinish({ stars: 0, score: scoreRef.current, wrongItemIds: wrongIdsRef.current, questionCount: roundNo })
    }
  }, [onFinish, playCue, roundNo])

  useEffect(() => {
    if (phase !== 'playing' || !round) return
    resolvedLanesRef.current = new Set(); elapsedRef.current = 0; setElapsed(0); lastRef.current = 0; fixedStep.current = 0
    let hidden = document.hidden
    const visibility = () => { hidden = document.hidden; lastRef.current = 0 }
    document.addEventListener('visibilitychange', visibility)
    const frame = (now: number) => {
      if (!hidden) {
        if (!lastRef.current) lastRef.current = now
        fixedStep.current += Math.min(100, now - lastRef.current); lastRef.current = now
        while (fixedStep.current >= 50) { elapsedRef.current += 0.05; fixedStep.current -= 50 }
        setElapsed(elapsedRef.current)
        for (const landingLane of lanes) {
          const limit = bambooRoundSeconds(roundNo) + bambooLaneDelay(roundNo, landingLane)
          if (elapsedRef.current >= limit) settle(landingLane)
        }
      }
      rafRef.current = requestAnimationFrame(frame)
    }
    rafRef.current = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(rafRef.current); document.removeEventListener('visibilitychange', visibility) }
  }, [phase, round, roundNo, settle])

  useEffect(() => {
    if (phase !== 'answer') return
    const timer = window.setTimeout(() => {
      const next = roundNo + 1
      if (next > 1 && (next - 1) % 3 === 0) playCue('fast')
      setRoundNo(next); setLane(1); laneRef.current = 1; catchLaneRef.current = 1; setPandaState('idle')
      setRound(createBambooRound(items, next)); setPhase('playing')
    }, bambooRestSeconds(roundNo) * 1000)
    return () => window.clearTimeout(timer)
  }, [phase, roundNo, items, playCue])

  useEffect(() => {
    if (roundNo <= 1 || (roundNo - 1) % 3 !== 0) return
    setSpeedNotice(true)
    const timer = window.setTimeout(() => setSpeedNotice(false), 1400)
    return () => window.clearTimeout(timer)
  }, [roundNo])

  if (!round) return null
  const speed = Math.min(100, Math.round(100 - bambooFallSeconds(roundNo) / 5 * 100))
  const speedTier = bambooSpeedTier(roundNo)
  return <section className={`bamboo-game ${speedTier >= 4 ? 'bamboo-fast' : speedTier > 0 ? 'bamboo-warm' : ''}`} aria-label="Gấu trúc hái tre">
    <header className="bamboo-top"><span>Câu {roundNo} · {'❤️'.repeat(hearts)}{'♡'.repeat(3-hearts)}</span><span>Điểm {score} · Combo {combo}</span><span className="bamboo-record" aria-label={`Kỷ lục cao nhất ${bestQuestionCount} câu`}>🏆 Kỷ lục {bestQuestionCount} câu</span><label className="bamboo-sound"><input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} /> Hiệu ứng</label><label className="bamboo-speed">Tốc độ <meter min="0" max="100" value={speed}>{speed}%</meter></label></header>
    {speedNotice && <p className="bamboo-faster" role="status">Nhanh hơn một chút!</p>}
    <div className={`bamboo-field ${slow ? 'is-static' : ''}`}>
      <div className="bamboo-sign"><small>{round.golden ? '🎋 TRE VÀNG · x2 · ĐẢO CHIỀU' : 'HÁI TỪ CÓ NGHĨA'}</small><strong>{round.golden ? `${round.answer.word} · ${round.answer.furigana}` : round.answer.meaning_vi}</strong></div>
      {lanes.map((laneIndex) => {
        const card = round.cards[laneIndex]
        const fallProgress = Math.max(0, Math.min(1, (elapsed - bambooLaneDelay(roundNo, laneIndex)) / bambooRoundSeconds(roundNo)))
        return <button type="button" className={`bamboo-lane bamboo-lane-${laneIndex} ${lane === laneIndex ? 'is-selected' : ''}`} key={laneIndex} onClick={() => move(laneIndex)} aria-label={`Làn ${laneIndex + 1}`}>
          {phase === 'playing' && <span className="bamboo-falling" style={slow ? undefined : { transform: `translate(-50%, ${fallProgress * 270}px)`, transition: 'none' }}><i className="bamboo-cane"><i /><i /></i><b className="bamboo-tag">{round.golden ? card.meaning_vi : <>{card.word}<small>{card.furigana}</small></>}</b></span>}
        </button>
      })}
      <span className="bamboo-panda-slot" style={{ left: `${lane * 33.333 + 16.667}%` }}><Character animal="panda" state={pandaState} size="lg" /></span>
      <span className="bamboo-ground" />
    </div>
    {phase === 'answer' && <div className="bamboo-answer" role="status"><b>Đáp án: {round.answer.word} · {round.answer.furigana} · {round.answer.meaning_vi}</b></div>}
    {phase === 'finished' && <div className="bamboo-answer bamboo-result" role="status"><h3>Kết quả · {'★'.repeat(hearts)}{'☆'.repeat(3-hearts)}</h3><p>Điểm {score} · Combo cuối {combo}</p>{wrongItemIds.length > 0 && <p>Cần ôn lại: {wrongItemIds.map((id) => items.find((item) => item.id === id)?.word ?? id).join('、')}</p>}<button type="button" onClick={() => { setRoundNo(1); setRound(createBambooRound(items, 1)); setLane(1); laneRef.current = 1; catchLaneRef.current = 1; setHearts(3); heartsRef.current = 3; setCombo(0); comboRef.current = 0; setScore(0); scoreRef.current = 0; wrongIdsRef.current = []; setWrongItemIds([]); setPhase('playing') }}>Chơi lại</button></div>}
  </section>
}
