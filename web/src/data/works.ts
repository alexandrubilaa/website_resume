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
      subtitle: 'Autonomous Renewable-to-Compute Balancer',
      tags: ['Python', 'XGBoost', 'LightGBM', 'FastAPI'],
      description:
        'Built during a 24-hour sprint at Smarthack XI 2026 to solve a simple problem: university GPU clusters waste power when grid carbon intensity spikes, while solar and wind surpluses go underused. VoltCompute forecasts local renewable availability and shifts heavy ML training jobs into clean energy windows automatically, earning the Innovation Prize with Siemens recognition.',
      coverImage: '/works/covers/smarthack2026.jpg',
      coverPosition: '50% 26%',
      slug: 'voltcompute',
    },
    {
      id: 'revi',
      no: '02',
      title: 'REVi',
      subtitle: 'Signal-First E-Commerce Review Intelligence',
      tags: ['Python', 'Machine Learning', 'NLP'],
      description:
        'Online product reviews are flooded with repetitive noise, bot spam, and off-topic shipping rants that bury real product feedback. Co-founded with a three-person team after winning 3rd Prize at Innovation Labs AI Bootcamp, REVi filters and distills thousands of raw reviews into clear, actionable buyer and merchant insights, now in integration talks with major Romanian retailers.',
      coverImage: '/works/covers/revi.JPG',
      coverPosition: '50% 24%',
      slug: 'revi',
    },
    {
      id: 'sim-racing',
      no: '03',
      title: 'Sim Racing & Telemetry',
      subtitle: 'Endurance & GT Competition',
      tags: ['iRacing', 'Setup Engineering'],
      description:
        'Competitive sim racing is as much data engineering as it is driving. Beyond winning regional GT and endurance events in Assetto Corsa and iRacing, I spend hours analyzing tire temperature spreads, damper histograms, and fuel-burn telemetry to dial in race setups down to the tenth of a second.',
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
