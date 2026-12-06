export interface WorkSection {
  id: string
  no: string
  title: string
  subtitle: string
  tags: string[]
  description: string
  coverImage?: string
  coverPosition?: string
  slug?: string
}

export interface WorksData {
  title: string
  closeLabel: string
  hint: string
  sections: WorkSection[]
}

export const WORKS: WorksData = {
  title: 'Works',
  closeLabel: 'Back',
  hint: 'Keep scrolling',
  sections: [
    {
      id: 'voltcompute',
      no: '01',
      title: 'VoltCompute',
      subtitle: 'Clean-Energy GPU Scheduler',
      tags: ['Python', 'XGBoost', 'LightGBM', 'FastAPI'],
      description:
        'Built in 24 hours at Smarthack XI 2026 around a straightforward idea: heavy ML training runs do not need to burn dirty grid power when solar and wind surpluses are just a few hours away. VoltCompute forecasts local renewable output and schedules compute jobs into greener windows, earning the Innovation Prize with Siemens recognition.',
      coverImage: '/works/covers/smarthack2026.jpg',
      coverPosition: '50% 26%',
      slug: 'voltcompute',
    },
    {
      id: 'revi',
      no: '02',
      title: 'REVi',
      subtitle: 'Cleaner E-Commerce Product Reviews',
      tags: ['Python', 'Machine Learning', 'NLP'],
      description:
        'Anyone who has shopped online knows the drill: digging through hundreds of shipping complaints and bot comments just to find out if a product actually holds up. Started with a three-person team after winning 3rd Prize at Innovation Labs AI Bootcamp, REVi filters out the noise and summarizes the feedback buyers and shops actually care about.',
      coverImage: '/works/covers/revi.JPG',
      coverPosition: '50% 24%',
      slug: 'revi',
    },
    {
      id: 'sim-racing',
      no: '03',
      title: 'Sim Racing & Telemetry',
      subtitle: 'GT & Endurance Racing',
      tags: ['iRacing', 'Setup Engineering', 'Karting'],
      description:
        'Half driving, half tinkering with data. Between international Assetto Corsa and iRacing events and the occasional real-life karting session, I spend plenty of late nights digging through lap traces, tire temperatures, and fuel numbers to find another two tenths.',
      coverImage: '/works/covers/simracing.jpg',
      coverPosition: '50% 38%',
      slug: 'sim-racing',
    },
    {
      id: 'specialty-coffee',
      no: '04',
      title: 'Specialty Coffee',
      subtitle: 'Cuppings, Pour-Overs & Good Conversations',
      tags: ['Cupping', 'Pour-Over', 'Brewing'],
      description:
        'What started as a simple caffeine habit quickly turned into a weekend ritual of visiting roasteries, lining up a dozen cupping bowls, and debating whether a washed Ethiopian really tastes like jasmine tea or just great coffee. Between brewing courses and home experiments, it is my favorite low-stakes way to stay curious away from a terminal.',
      coverImage: '/works/covers/coffeecupping.jpg',
      coverPosition: '50% 42%',
      slug: 'specialty-coffee',
    },
  ],
}
