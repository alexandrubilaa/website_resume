import { motion } from 'framer-motion'
import { FOCUS_POINTS } from '../data/focusPoints'

interface ResumeEntry {
  period: string
  place: string
  role?: string
  points?: string[]
}

// Exactly 5 entries matching FOCUS_POINTS (focus-1..focus-5) and Fluent Emoji stickers 01..05:
// 01: Graduation cap, 02: Laptop, 03: Trophy, 04: Racing car, 05: Hot beverage.
const RESUME: { title: string; entries: ResumeEntry[] } = {
  title: 'Résumé',
  entries: [
    {
      period: '2024–2028',
      place: 'POLITEHNICA University of Bucharest',
      role: 'B.Sc. in Computer Science & Engineering',
      points: [
        'Coursework and certifications in Operating Systems, POSIX systems, networking (Cisco CCNA 2 & 3), and Quantum Computing.',
        'Graduated from "Ion C. Brătianu" National College, Pitești (2020–2024).',
      ],
    },
    {
      period: 'Systems & Software',
      place: 'Low-Level Systems & Software Engineering',
      role: 'C, C++, x86 Assembly & Linux',
      points: [
        'Built multithreaded and system-level software using POSIX APIs, pthreads, IPC, GDB, and Valgrind.',
        'Earned multiple 1st-place regional informatics competition awards.',
      ],
    },
    {
      period: '2026 | Awards',
      place: 'Hackathons & Academic Competitions',
      role: 'Smarthack XI Innovation Prize',
      points: [
        'Awarded the Innovation Prize with Siemens recognition at Smarthack XI 2026 for VoltCompute, plus 3rd Prize at Innovation Labs AI Bootcamp for REVi.',
        'Pre-university honors include NASA Space Settlement 3rd Prize (Individual) and Bronze Medals at the National Mathematics (2x) and Physics Olympiads.',
      ],
    },
    {
      period: 'Motorsport',
      place: 'Competitive Sim Racing',
      role: 'Assetto Corsa & iRacing',
      points: [
        'Regional competition winner across Assetto Corsa and iRacing endurance and GT championships.',
      ],
    },
    {
      period: 'Off the Clock',
      place: 'Specialty Coffee & Brewing',
      role: 'Pour-Overs, Cuppings & Dialing In',
      points: [
        'Mostly an excuse to geek out over grind size, water temperature, and why the same beans taste like blueberries one morning and dark chocolate the next.',
        'Regular at local cupping sessions and brewing workshops around Bucharest, always chasing a cleaner cup.',
      ],
    },
  ],
}

const POINT_ORDER = FOCUS_POINTS

const EASE = [0.22, 1, 0.36, 1]
const containerV = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.04 } },
}
const itemV = {
  hidden: { opacity: 0, y: 26 },
  show: { opacity: 1, y: 0, transition: { duration: 0.75, ease: EASE } },
}

function Entry({ entry, index }: { entry: ResumeEntry; index: number }) {
  return (
    <motion.div
      className="tl-entry"
      data-point={POINT_ORDER[index]}
      variants={containerV}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-12% 0px -12% 0px' }}
    >
      <motion.span className="tl-dot" variants={itemV} aria-hidden="true" />
      <div className="tl-body">
        <motion.div className="tl-period" variants={itemV}>
          {entry.period}
        </motion.div>
        <motion.div className="tl-head" variants={itemV}>
          <h3 className="tl-place">{entry.place}</h3>
        </motion.div>
        {entry.role && (
          <motion.div className="tl-role" variants={itemV}>
            {entry.role}
          </motion.div>
        )}
        {entry.points && (
          <motion.ul className="tl-points" variants={itemV}>
            {entry.points.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </motion.ul>
        )}
      </div>
    </motion.div>
  )
}

export default function Resume() {
  return (
    <section className="resume" lang="en">
      <motion.h2
        className="resume-title"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-10% 0px' }}
        transition={{ duration: 0.7, ease: EASE }}
      >
        {RESUME.title}
      </motion.h2>
      <div className="timeline">
        {RESUME.entries.map((e, i) => (
          <Entry key={POINT_ORDER[i]} entry={e} index={i} />
        ))}
      </div>
    </section>
  )
}
