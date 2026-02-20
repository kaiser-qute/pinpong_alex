import { useEffect, useRef, useState } from 'react'
import './App.css'

const CANVAS_W = 640
const CANVAS_H = 360

const PADDLE_W = 10
const PADDLE_H = 70
const PADDLE_SPEED = 5

const BALL_SIZE = 10
const BASE_SPEED = 3.6

const clamp = (v, min, max) => Math.max(min, Math.min(max, v))

export default function App() {
  const canvasRef = useRef(null)
  const [running, setRunning] = useState(false)
  const [score, setScore] = useState({ left: 0, right: 0 })
  const [soundOn, setSoundOn] = useState(true)

  const stateRef = useRef({
    leftY: CANVAS_H / 2 - PADDLE_H / 2,
    rightY: CANVAS_H / 2 - PADDLE_H / 2,
    ballX: CANVAS_W / 2 - BALL_SIZE / 2,
    ballY: CANVAS_H / 2 - BALL_SIZE / 2,
    vx: BASE_SPEED,
    vy: BASE_SPEED * 0.7,
    raf: 0,
    up: false,
    down: false,
  })

  const audioCtxRef = useRef(null)
  const ensureAudio = () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)()
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume()
    }
  }

  const beep = (freq = 440, dur = 0.08, type = 'square', vol = 0.12) => {
    if (!soundOn) return
    ensureAudio()
    const ctx = audioCtxRef.current
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + dur + 0.01)
  }

  const resetBall = (dir = 1) => {
    const s = stateRef.current
    s.ballX = CANVAS_W / 2 - BALL_SIZE / 2
    s.ballY = CANVAS_H / 2 - BALL_SIZE / 2
    s.vx = BASE_SPEED * dir
    s.vy = (Math.random() * 2 - 1) * BASE_SPEED
  }

  const draw = (ctx) => {
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H)

    ctx.fillStyle = '#0b1020'
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)

    ctx.strokeStyle = '#34d399'
    ctx.setLineDash([6, 10])
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(CANVAS_W / 2, 0)
    ctx.lineTo(CANVAS_W / 2, CANVAS_H)
    ctx.stroke()
    ctx.setLineDash([])

    ctx.fillStyle = '#e2e8f0'
    const s = stateRef.current
    ctx.fillRect(20, s.leftY, PADDLE_W, PADDLE_H)
    ctx.fillRect(CANVAS_W - 20 - PADDLE_W, s.rightY, PADDLE_W, PADDLE_H)

    ctx.fillStyle = '#facc15'
    ctx.fillRect(s.ballX, s.ballY, BALL_SIZE, BALL_SIZE)
  }

  const update = () => {
    const s = stateRef.current

    if (s.up) s.leftY -= PADDLE_SPEED
    if (s.down) s.leftY += PADDLE_SPEED
    s.leftY = clamp(s.leftY, 0, CANVAS_H - PADDLE_H)

    // Simple AI for right paddle
    const target = s.ballY + BALL_SIZE / 2 - PADDLE_H / 2
    s.rightY += (target - s.rightY) * 0.08
    s.rightY = clamp(s.rightY, 0, CANVAS_H - PADDLE_H)

    s.ballX += s.vx
    s.ballY += s.vy

    // Wall bounce
    if (s.ballY <= 0 || s.ballY + BALL_SIZE >= CANVAS_H) {
      s.vy *= -1
      beep(220)
    }

    // Paddle collision
    const leftX = 20
    const rightX = CANVAS_W - 20 - PADDLE_W

    if (
      s.ballX <= leftX + PADDLE_W &&
      s.ballX >= leftX &&
      s.ballY + BALL_SIZE >= s.leftY &&
      s.ballY <= s.leftY + PADDLE_H
    ) {
      s.vx = Math.abs(s.vx) * 1.03
      s.vy += (s.ballY - (s.leftY + PADDLE_H / 2)) * 0.05
      beep(520)
    }

    if (
      s.ballX + BALL_SIZE >= rightX &&
      s.ballX + BALL_SIZE <= rightX + PADDLE_W &&
      s.ballY + BALL_SIZE >= s.rightY &&
      s.ballY <= s.rightY + PADDLE_H
    ) {
      s.vx = -Math.abs(s.vx) * 1.03
      s.vy += (s.ballY - (s.rightY + PADDLE_H / 2)) * 0.05
      beep(520)
    }

    // Score
    if (s.ballX < -BALL_SIZE) {
      setScore((prev) => ({ ...prev, right: prev.right + 1 }))
      beep(140)
      resetBall(1)
    }
    if (s.ballX > CANVAS_W + BALL_SIZE) {
      setScore((prev) => ({ ...prev, left: prev.left + 1 }))
      beep(140)
      resetBall(-1)
    }
  }

  const loop = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    update()
    draw(ctx)
    stateRef.current.raf = requestAnimationFrame(loop)
  }

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.code === 'ArrowUp' || e.key === 'w' || e.key === 'W') stateRef.current.up = true
      if (e.code === 'ArrowDown' || e.key === 's' || e.key === 'S') stateRef.current.down = true
      if (e.code === 'Space') {
        e.preventDefault()
        toggleRun()
      }
    }
    const onKeyUp = (e) => {
      if (e.code === 'ArrowUp' || e.key === 'w' || e.key === 'W') stateRef.current.up = false
      if (e.code === 'ArrowDown' || e.key === 's' || e.key === 'S') stateRef.current.down = false
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [])

  useEffect(() => {
    if (running) {
      stateRef.current.raf = requestAnimationFrame(loop)
    } else {
      cancelAnimationFrame(stateRef.current.raf)
    }
    return () => cancelAnimationFrame(stateRef.current.raf)
  }, [running])

  const toggleRun = () => {
    setRunning((v) => !v)
    if (!running) {
      ensureAudio()
      beep(880)
    }
  }

  const resetGame = () => {
    const s = stateRef.current
    s.leftY = CANVAS_H / 2 - PADDLE_H / 2
    s.rightY = CANVAS_H / 2 - PADDLE_H / 2
    resetBall(Math.random() > 0.5 ? 1 : -1)
    setScore({ left: 0, right: 0 })
  }

  return (
    <div className="app">
      <header className="header">
        <h1>RETRO PONG</h1>
        <p>W/S or ↑/↓ to move. Space to start/pause.</p>
      </header>

      <div className="score">
        <span>YOU {score.left}</span>
        <span>AI {score.right}</span>
      </div>

      <div className="panel">
        <canvas ref={canvasRef} width={CANVAS_W} height={CANVAS_H} />
        {!running && (
          <div className="overlay">
            <div className="overlay-text">{score.left + score.right === 0 ? 'PRESS SPACE' : 'PAUSED'}</div>
          </div>
        )}
      </div>

      <div className="controls">
        <button className="btn" onClick={toggleRun}>{running ? 'Pause' : 'Start'}</button>
        <button className="btn" onClick={resetGame}>Reset</button>
        <button className="btn" onClick={() => setSoundOn((v) => !v)}>SFX {soundOn ? 'ON' : 'OFF'}</button>
      </div>
    </div>
  )
}
