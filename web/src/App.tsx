import { Suspense, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion'
import * as THREE from 'three'
import Scene from './scene/Scene'
import Resume from './ui/Resume'
import Works from './ui/Works'
import LoadingScreen from './ui/LoadingScreen'
import { useStore } from './store'

function Backdrop() {
  const setActive = useStore((s) => s.setActive)
  return (
    <mesh position={[0, 0, -40]} onClick={() => setActive(null)}>
      <planeGeometry args={[600, 300]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  )
}

const COPY = {
  title: 'About Me',
  paragraphs: [
    'Computer Science and Engineering undergraduate at POLITEHNICA University of Bucharest focused on C/C++ low-level systems, Linux infrastructure, and applied AI.',
    'Outside engineering, I spend time dialing in specialty coffee extractions and competing in regional sim racing championships.',
  ],
}

function Hero({
  scrollY,
  cueOpacity,
}: {
  scrollY: MotionValue<number>
  cueOpacity: MotionValue<number>
}) {
  // Drive hero fade/blur from window scrollY so the title & body are always 100% crisp at scrollY = 0
  // regardless of font size or viewport height, then smoothly blur/fade as the user scrolls down.
  const blur = useTransform(scrollY, [0, 260], ['blur(0px)', 'blur(16px)'])
  const opacity = useTransform(scrollY, [0, 240], [1, 0])
  const visibility = useTransform(opacity, (v) => (v > 0.005 ? 'visible' : 'hidden'))
  const titleY = useTransform(scrollY, [0, 460], [0, -96])
  const bodyY = useTransform(scrollY, [0, 460], [0, -52])
  const titleSpacing = useTransform(scrollY, [0, 460], ['0.01em', '0.42em'])

  return (
    <section className="hero">
      <motion.div className="about" lang="en" style={{ filter: blur, opacity, visibility }}>
        <div className="about-intro">
          <motion.h1 className="about-title" style={{ y: titleY, letterSpacing: titleSpacing }}>
            {COPY.title}
          </motion.h1>
          {COPY.paragraphs.map((p, i) => (
            <motion.p key={i} className="about-body" style={{ y: bodyY }}>
              {p}
            </motion.p>
          ))}
        </div>
      </motion.div>
      <motion.div className="scroll-cue" style={{ opacity: cueOpacity }} aria-hidden="true">
        <span className="scroll-cue-label">SCROLL</span>
        <span className="scroll-cue-track">
          <span className="scroll-cue-dot" />
        </span>
      </motion.div>
    </section>
  )
}

export default function App() {
  const { scrollY } = useScroll()
  const worksRef = useRef(null)
  const { scrollYProgress: worksProgress } = useScroll({
    target: worksRef,
    offset: ['start end', 'start center'],
  })
  const fogBg = useTransform(
    worksProgress,
    [0, 1],
    ['rgba(8, 11, 18, 0)', 'rgba(8, 11, 18, 0.41)']
  )
  const scrimOpacity = useTransform(scrollY, [0, 520], [0, 0.4])
  const cueOpacity = useTransform(scrollY, [0, 160], [1, 0])
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  const railOpacity = useTransform([scrollY, worksProgress], ([sy, wp]: number[]) => {
    const enter = Math.max(0, Math.min(1, (sy - vh * 0.5) / (vh * 0.6)))
    const exit = 1 - Math.max(0, Math.min(1, wp * 2.2))
    return enter * exit
  })
  const railVisibility = useTransform(railOpacity, (v) => (v > 0.005 ? 'visible' : 'hidden'))
  const heroChromeOpacity = useTransform(scrollY, [0, 280], [1, 0])
  const heroChromeVisibility = useTransform(heroChromeOpacity, (v) =>
    v > 0.005 ? 'visible' : 'hidden'
  )

  return (
    <>
      <LoadingScreen />

      <div className="scene-bg">
        <Canvas
          shadows={{ type: THREE.PCFShadowMap }}
          dpr={[1, 1.5]}
          camera={{ position: [0, 5, 19], fov: 39, near: 0.1, far: 500 }}
          gl={{
            antialias: false,
            stencil: false,
            depth: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
          }}
        >
          <color attach="background" args={['#0a0e16']} />
          <Suspense fallback={null}>
            <Backdrop />
            <Scene />
          </Suspense>
        </Canvas>
      </div>

      <motion.div className="scrim" style={{ opacity: scrimOpacity }} aria-hidden="true" />
      <motion.div className="stage-fog" style={{ background: fogBg }} aria-hidden="true" />
      <motion.div
        className="glass-rail"
        style={{ opacity: railOpacity, visibility: railVisibility }}
        aria-hidden="true"
      />

      <motion.div
        className="hero-chrome"
        style={{ opacity: heroChromeOpacity, visibility: heroChromeVisibility }}
      >
        <div className="hero-frame" aria-hidden="true" />
        <span className="hero-mark tl" aria-hidden="true">+</span>
        <span className="hero-mark tr" aria-hidden="true">+</span>
        <span className="hero-mark bl" aria-hidden="true">+</span>
        <span className="hero-mark br" aria-hidden="true">+</span>
        <div className="hero-meta hm-tl">
          <span className="hm-name">Alexandru-Mihai Bîlă</span>
          <span>Computer Science &amp; Engineering Student</span>
        </div>
        <div className="hero-meta hm-tr">Portfolio | 2027</div>
        <div className="hero-meta hm-bl">C/C++ | Linux | Applied AI</div>
        <div className="hero-meta hm-right">Bucharest | Interactive Résumé</div>
      </motion.div>

      <main className="content">
        <Hero scrollY={scrollY} cueOpacity={cueOpacity} />
        <Resume />
        <Works innerRef={worksRef} />
        <footer className="site-footer">
          <div className="site-footer-contact">
            <span>Alexandru-Mihai Bîlă</span>
            <span className="site-footer-sep" aria-hidden="true">|</span>
            <a href="mailto:bilaalexandru00@gmail.com">bilaalexandru00@gmail.com</a>
            <span className="site-footer-sep" aria-hidden="true">|</span>
            <a href="https://github.com/alexandrubilaa" target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
            <span className="site-footer-sep" aria-hidden="true">|</span>
            <a
              href="https://www.linkedin.com/in/alexandru-bila/"
              target="_blank"
              rel="noopener noreferrer"
            >
              LinkedIn
            </a>
          </div>
          <p className="site-footer-credit">
            Original 3D portfolio code by{' '}
            <a href="https://about.senbuzy.com" target="_blank" rel="noopener noreferrer">
              Sen Zheng
            </a>
          </p>
        </footer>
      </main>
    </>
  )
}
