import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import duckDino from '../assets/japandino/DUCK.svg'
import jumpDino from '../assets/japandino/JUMP.svg'
import lantern from '../assets/japandino/LANTERN.svg'
import kanjiHi from '../assets/japandino/KANJI____-1.svg'
import kanjiGo from '../assets/japandino/KANJI____-2.svg'
import kanjiHon from '../assets/japandino/KANJI____.svg'
import runDinoOne from '../assets/japandino/RUN_01.svg'
import runDinoTwo from '../assets/japandino/RUN_02.svg'
import { apiClient } from '../lib/apiClient'
import { AI_LOADING_DONE, AI_LOADING_START } from './aiLoadingEvents'

const obstacles = [kanjiHi, kanjiHon, kanjiGo]
type GameObstacle = { id: number; x: number; altitude: number; kind: number }

export default function AiLoadingGameModal() {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [complete, setComplete] = useState(false)
  const [progress, setProgress] = useState(0)
  const [score, setScore] = useState(0)
  const [gameOver, setGameOver] = useState(false)
  const [gameObstacles, setGameObstacles] = useState<GameObstacle[]>([])
  const [jumping, setJumping] = useState(false)
  const [jumpOffset, setJumpOffset] = useState(0)
  const [ducking, setDucking] = useState(false)
  const [frame, setFrame] = useState(0)
  const dismissedRef = useRef(false)
  const submittedScoreRef = useRef(0)
  const gameRef = useRef({ obstacles: [] as GameObstacle[], nextId: 0, spawnIn: 0.8, lastTime: 0, score: 0 })
  const arenaRef = useRef<HTMLDivElement>(null)
  const jumpingRef = useRef(false)
  const duckingRef = useRef(false)
  const jumpHeldRef = useRef(false)
  const jumpYRef = useRef(0)
  const jumpVelocityRef = useRef(0)

  useEffect(() => {
    const start = () => {
      dismissedRef.current = false
      setProgress(0)
      setScore(0)
      submittedScoreRef.current = 0
      setGameOver(false)
      setGameObstacles([])
      gameRef.current = { obstacles: [], nextId: 0, spawnIn: 0.8, lastTime: performance.now(), score: 0 }
      jumpingRef.current = false
      duckingRef.current = false
      jumpHeldRef.current = false
      jumpYRef.current = 0
      jumpVelocityRef.current = 0
      setComplete(false)
      setOpen(true)
    }
    const done = () => {
      if (!dismissedRef.current) {
        setProgress(100)
        setComplete(true)
      }
    }
    window.addEventListener(AI_LOADING_START, start)
    window.addEventListener(AI_LOADING_DONE, done)
    return () => {
      window.removeEventListener(AI_LOADING_START, start)
      window.removeEventListener(AI_LOADING_DONE, done)
    }
  }, [])

  useEffect(() => {
    if (!open || complete || gameOver) return
    const progressTimer = window.setInterval(() => setProgress((value) => Math.min(95, value + 1)), 260)
    let animationFrame = 0
    const frame = (time: number) => {
      const game = gameRef.current
      const arenaWidth = arenaRef.current?.clientWidth ?? 800
      const delta = Math.min((time - (game.lastTime || time)) / 1000, 0.04)
      game.lastTime = time
      game.score += delta * 10
      const nextScore = game.score
      const speed = Math.min(235 + nextScore * 0.18, 390)
      if (jumpingRef.current || jumpYRef.current > 0) {
        const gravity = jumpHeldRef.current ? 1450 : 1900
        jumpVelocityRef.current -= gravity * delta
        jumpYRef.current += jumpVelocityRef.current * delta
        if (jumpYRef.current <= 0 && jumpVelocityRef.current < 0) {
          jumpYRef.current = 0
          jumpVelocityRef.current = 0
          jumpingRef.current = false
          setJumping(false)
        }
        setJumpOffset(Math.round(jumpYRef.current))
      }
      game.spawnIn -= delta
      if (game.spawnIn <= 0) {
        game.obstacles.push({ id: game.nextId++, x: arenaWidth + 24, altitude: Math.random() > 0.7 ? 58 : 0, kind: Math.floor(Math.random() * obstacles.length) })
        game.spawnIn = 1.05 + Math.random() * 0.65
      }
      game.obstacles = game.obstacles.map((obstacle) => ({ ...obstacle, x: obstacle.x - speed * delta })).filter((obstacle) => obstacle.x > -70)
      const isMobileArena = arenaWidth < 608
      const dinoLeft = arenaWidth * (isMobileArena ? 0.05 : 0.1)
      const dinoWidth = isMobileArena ? (duckingRef.current ? 86 : 72) : (duckingRef.current ? 94 : 88)
      const dinoRight = dinoLeft + dinoWidth
      const dinoBottom = jumpYRef.current
      const dinoTop = dinoBottom + (duckingRef.current ? 42 : 78)
      const hit = game.obstacles.some((obstacle) => {
        const obstacleRight = obstacle.x + 42
        const obstacleTop = obstacle.altitude + 58
        return obstacleRight - 8 > dinoLeft && obstacle.x + 8 < dinoRight && obstacleTop - 7 > dinoBottom && obstacle.altitude + 7 < dinoTop
      })
      setScore(Math.floor(nextScore))
      setFrame((value) => (value + 1) % 2)
      setGameObstacles([...game.obstacles])
      if (hit) {
        setGameOver(true)
        return
      }
      animationFrame = requestAnimationFrame(frame)
    }
    gameRef.current.lastTime = performance.now()
    animationFrame = requestAnimationFrame(frame)
    return () => {
      window.clearInterval(progressTimer)
      cancelAnimationFrame(animationFrame)
    }
  }, [complete, gameOver, open])

  useEffect(() => {
    if (!gameOver || score <= submittedScoreRef.current) return
    submittedScoreRef.current = score
    void apiClient.post('/api/user/game-scores/reaction', { score })
      .then(() => queryClient.invalidateQueries({ queryKey: ['progress-badges'] }))
      .catch(() => undefined)
  }, [gameOver, score])

  useEffect(() => {
    jumpingRef.current = jumping
    duckingRef.current = ducking
  }, [ducking, jumping])

  const jump = () => {
    if (!open || complete || gameOver || jumpingRef.current) return
    jumpHeldRef.current = true
    jumpingRef.current = true
    setDucking(false)
    duckingRef.current = false
    setJumping(true)
    jumpVelocityRef.current = 590
  }

  const releaseJump = () => {
    jumpHeldRef.current = false
  }

  useEffect(() => {
    if (!open || complete) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === 'Space' || event.code === 'ArrowUp') {
        event.preventDefault()
        jump()
      }
      if (event.code === 'ArrowDown') {
        event.preventDefault()
        duckingRef.current = true
        setDucking(true)
      }
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space' || event.code === 'ArrowUp') releaseJump()
      if (event.code === 'ArrowDown') {
        duckingRef.current = false
        setDucking(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [complete, gameOver, open])

  if (!open) return null

  const close = () => {
    if (score > submittedScoreRef.current) {
      submittedScoreRef.current = score
      void apiClient.post('/api/user/game-scores/reaction', { score })
        .then(() => queryClient.invalidateQueries({ queryKey: ['progress-badges'] }))
        .catch(() => undefined)
    }
    dismissedRef.current = true
    setOpen(false)
  }
  const restartGame = () => {
    setGameOver(false)
    setScore(0)
    submittedScoreRef.current = 0
    setJumping(false)
    setJumpOffset(0)
    setDucking(false)
    setGameObstacles([])
    gameRef.current = { obstacles: [], nextId: 0, spawnIn: 0.8, lastTime: performance.now(), score: 0 }
    jumpingRef.current = false
    duckingRef.current = false
    jumpHeldRef.current = false
    jumpYRef.current = 0
    jumpVelocityRef.current = 0
  }
  const dino = jumping ? jumpDino : ducking ? duckDino : frame ? runDinoOne : runDinoTwo
  const nightMode = score >= 300 && score < 600
  const dinoStyle = {
    transform: jumping
      ? `translate3d(0, -${jumpOffset}px, 0)`
      : ducking
        ? 'translate3d(0, 1rem, 0) scaleY(.68)'
        : 'translate3d(0, 0, 0)',
  }

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
      <section className="ai-game-modal" role="dialog" aria-modal="true" aria-label="Mini game trong lúc chờ AI">
        <div className="ai-game-topbar">
          <div>
            <p className="ai-game-kicker">日本語 AI</p>
            <h2>{complete ? '🎉 Đã có kết quả phân tích!' : 'AI đang làm việc…'}</h2>
            <p className="ai-game-subtitle">
              {complete ? 'Bài của bạn đã sẵn sàng.' : 'Chơi mini game trong lúc chờ kết quả.'}
            </p>
          </div>
          <div className="ai-game-score">SCORE<strong>{String(score).padStart(4, '0')}</strong></div>
        </div>

          <div ref={arenaRef} className={`ai-game-arena ${complete ? 'ai-game-complete' : ''} ${nightMode ? 'ai-game-night' : ''}`}>
          <div className="ai-game-sun" />
          <div className="ai-game-cloud ai-game-cloud-one" />
          <div className="ai-game-cloud ai-game-cloud-two" />
          <div className="ai-game-mountains ai-game-mountain-one" />
          <div className="ai-game-mountains ai-game-mountain-two" />
          <div className="ai-game-power-lines"><i /><i /><i /></div>
          <div className="ai-game-street-track">
            {[0, 1].map((block) => (
              <div className="ai-game-street-block" key={block}>
                <div className="ai-game-shop ai-game-shop-blue"><span className="ai-game-awning" /><span className="ai-game-window" /></div>
                <div className="ai-game-shop ai-game-shop-yellow"><b>本</b><span className="ai-game-noren">日 本 語</span></div>
                <img className="ai-game-lantern" src={lantern} alt="" />
                <div className="ai-game-vending"><i /><i /><i /></div>
                <div className="ai-game-shop ai-game-shop-red"><span className="ai-game-awning" /><span className="ai-game-window" /></div>
                <div className="ai-game-tree"><i /><i /><i /></div>
              </div>
            ))}
          </div>
          <div className="ai-game-ground" />
          <div className="ai-game-ground-details"><i /><i /><i /><i /></div>
          <img className={`ai-game-dino ${jumping ? 'ai-game-jumping' : ''}`} style={dinoStyle} src={dino} alt="Khủng long Nhật Bản" />
          {!complete && (
            obstacles.map((obstacle, index) => (
              <img
                key={obstacle}
                 className={`ai-game-static-obstacle ai-game-obstacle-${index}`}
                src={obstacle}
                alt="Chướng ngại vật kanji"
              />
            ))
          )}
          {!complete && gameObstacles.map((obstacle) => (
            <img
              key={obstacle.id}
              className="ai-game-obstacle"
              src={obstacles[obstacle.kind]}
              alt="obstacle"
              style={{ transform: `translateX(${obstacle.x}px)`, bottom: `calc(2.8rem + ${obstacle.altitude}px)` }}
            />
          ))}
          {gameOver && (
            <div className="ai-game-over" role="dialog" aria-label="Game over">
              <strong>GAME OVER</strong>
              <span>Score: {String(score).padStart(4, '0')}</span>
              <button type="button" onClick={restartGame}>↻ Chơi lại</button>
            </div>
          )}
          {complete && <div className="ai-game-result-badge">HOÀN TẤT</div>}
        </div>

        <div className="ai-game-progress-row">
          <span>Tiến trình ước lượng</span><strong>{progress}%</strong>
        </div>
        <div className="ai-game-progress-track"><span style={{ width: `${progress}%` }} /></div>

        <div className="ai-game-actions">
          {complete ? (
            <button type="button" className="ai-game-primary" onClick={close}>Xem kết quả ngay →</button>
          ) : (
            <button type="button" className="ai-game-secondary" onClick={close}>Bỏ qua / Đóng game</button>
          )}
          {!complete && (
            <p className="ai-game-hint">SPACE / ↑ để nhảy · ↓ để cúi</p>
          )}
        </div>
        {!complete && (
          <div className="ai-game-controls">
            <button type="button" onClick={jump}>↑ Nhảy</button>
            <button type="button" onClick={() => { setJumping(false); setDucking((value) => !value) }}>↓ Cúi</button>
          </div>
        )}
      </section>
    </div>
  )
}
