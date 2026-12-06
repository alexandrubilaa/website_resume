import { useEffect, useRef, useState } from 'react'
import { useProgress } from '@react-three/drei'

const LINE_1 = 'const portfolio = await load("alexandru-bila.dev");'
const LINE_2 = 'welcome to my portfolio...'
const MIN_VISIBLE_MS = 1350
const FADE_OUT_MS = 400

// Syntax-highlight slices of LINE_1 as it types out cleanly.
function renderHighlightedLine1(text: string) {
  const parts: { text: string; cls?: string }[] = [
    { text: 'const', cls: 'tl-kw' },
    { text: ' ' },
    { text: 'portfolio', cls: 'tl-id' },
    { text: ' = ' },
    { text: 'await', cls: 'tl-kw' },
    { text: ' ' },
    { text: 'load', cls: 'tl-fn' },
    { text: '(' },
    { text: '"alexandru-bila.dev"', cls: 'tl-str' },
    { text: ');' },
  ]
  let remaining = text.length
  const out = []
  for (let i = 0; i < parts.length && remaining > 0; i++) {
    const slice = parts[i].text.slice(0, remaining)
    remaining -= slice.length
    out.push(
      parts[i].cls ? (
        <span key={i} className={parts[i].cls}>
          {slice}
        </span>
      ) : (
        <span key={i}>{slice}</span>
      )
    )
  }
  return out
}

export default function LoadingScreen() {
  const { active, progress } = useProgress()
  const [assetsReady, setAssetsReady] = useState(false)
  const [minTimeDone, setMinTimeDone] = useState(false)
  const [hiding, setHiding] = useState(false)
  const [removed, setRemoved] = useState(false)
  const [typed, setTyped] = useState(0)

  // Monotonic progress percentage (0..100) so multi-asset loads never jump backwards.
  const peak = useRef(0)
  peak.current = Math.max(peak.current, Math.min(Math.max(progress, 0), 100))
  const pct = Math.round(peak.current)

  // Character-by-character typing animation (~17ms/char across both lines ≈ 1.3s total).
  const totalChars = LINE_1.length + LINE_2.length
  useEffect(() => {
    const start = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const elapsed = now - start
      const next = Math.min(totalChars, Math.floor(elapsed / 16))
      setTyped(next)
      if (next < totalChars) {
        raf = requestAnimationFrame(tick)
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [totalChars])

  // Ensure loader remains readable for at least MIN_VISIBLE_MS even on cached refreshes.
  useEffect(() => {
    const t = setTimeout(() => setMinTimeDone(true), MIN_VISIBLE_MS)
    return () => clearTimeout(t)
  }, [])

  // Mark assets ready once Three.js LoadingManager hits 100% and settles, then wait 2 rAFs for first frame paint.
  useEffect(() => {
    if (assetsReady) return
    if (progress >= 100 && !active) {
      let raf1 = 0
      let raf2 = 0
      raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setAssetsReady(true))
      })
      return () => {
        cancelAnimationFrame(raf1)
        cancelAnimationFrame(raf2)
      }
    }
  }, [progress, active, assetsReady])

  // Fallback: if nothing triggered LoadingManager (e.g. instant cache hit where progress stays 0 & active=false),
  // allow readiness after a brief grace window once canvas has mounted.
  useEffect(() => {
    if (assetsReady) return
    if (!active && progress === 0) {
      const t = setTimeout(() => setAssetsReady(true), 2200)
      return () => clearTimeout(t)
    }
  }, [active, progress, assetsReady])

  // Fade out smoothly over 400ms once both assets and minimum typing duration are ready.
  useEffect(() => {
    if (!assetsReady || !minTimeDone) return
    setHiding(true)
    const t = setTimeout(() => setRemoved(true), FADE_OUT_MS + 40)
    return () => clearTimeout(t)
  }, [assetsReady, minTimeDone])

  if (removed) return null

  const line1Text = LINE_1.slice(0, Math.min(typed, LINE_1.length))
  const showLine2 = typed > LINE_1.length
  const line2Text = showLine2 ? LINE_2.slice(0, typed - LINE_1.length) : ''
  const displayPct = assetsReady ? 100 : pct

  return (
    <div
      className={`terminal-loader${hiding ? ' is-hidden' : ''}`}
      role="status"
      aria-live="polite"
      aria-label="Loading 3D portfolio"
    >
      <div className="terminal-loader-box">
        <div className="terminal-line">
          <span className="terminal-prompt" aria-hidden="true">
            &gt;
          </span>
          <code className="terminal-code">
            {renderHighlightedLine1(line1Text)}
            {!showLine2 && <span className="terminal-cursor" aria-hidden="true">▋</span>}
          </code>
        </div>

        <div className={`terminal-line terminal-line-sub${showLine2 ? ' is-visible' : ''}`}>
          <span className="terminal-prompt" aria-hidden="true">
            &gt;
          </span>
          <code className="terminal-code">
            {line2Text}
            {showLine2 && (
              <>
                {' '}
                <span className="terminal-cursor" aria-hidden="true">▋</span>
              </>
            )}
          </code>
        </div>

        <div className="terminal-progress-row">
          <div className="terminal-progress-track" aria-hidden="true">
            <div className="terminal-progress-fill" style={{ width: `${displayPct}%` }} />
          </div>
          <span className="terminal-progress-pct">{displayPct}%</span>
        </div>
      </div>
    </div>
  )
}
