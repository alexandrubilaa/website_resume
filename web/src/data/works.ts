export interface WorkListItem {
  name: string
  meta?: string
  tags?: string[]
  desc?: string
  link?: string
  slug?: string
}

export interface WorkGroup {
  heading: string
  items: string[]
}

export interface WorkSection {
  id: string
  no: string
  title: string
  tagline: string
  items?: WorkListItem[]
  groups?: WorkGroup[]
  awards?: string[]
  footer?: string
}

export interface WorksData {
  title: string
  closeLabel: string
  openLabel: string
  hint: string
  awardsLabel: string
  visitLabel: string
  detailPlaceholder: string
  countLabel: (n: number) => string
  sections: WorkSection[]
}

export const WORKS: WorksData = {
  title: 'Works',
  closeLabel: 'Back',
  openLabel: 'Explore',
  hint: 'Keep scrolling',
  awardsLabel: 'Awards',
  visitLabel: 'View on GitHub',
  detailPlaceholder: 'Project details available on GitHub.',
  countLabel: (n) => `${n} works`,
  sections: [
    {
      id: 'applied-ai',
      no: '01',
      title: 'Applied AI & ML',
      tagline: 'Hackathon Winners | Python | Machine Learning',
      items: [
        {
          name: 'VoltCompute',
          meta: 'Renewable-to-Compute Balancer',
          tags: ['Python', 'XGBoost', 'LightGBM', 'Pydantic'],
          desc: 'Forecasts renewable energy surplus and dynamically schedules academic GPU/HPC workloads; awarded the Innovation Prize with Siemens recognition at Smarthack XI 2026.',
          link: 'https://github.com/alexandrubilaa',
          slug: 'voltcompute',
        },
        {
          name: 'REVi',
          meta: 'AI-Based Review Filtering Engine',
          tags: ['Python', 'Machine Learning', 'NLP'],
          desc: 'Filters noisy e-commerce reviews to surface high-signal feedback; awarded 3rd Prize at Innovation Labs AI Bootcamp and in active integration discussions with Romanian companies.',
          link: 'https://github.com/alexandrubilaa',
          slug: 'revi',
        },
      ],
      awards: [
        'Innovation Prize (Siemens Recognition), Smarthack XI 2026',
        '3rd Prize, Innovation Labs AI Bootcamp',
      ],
    },
    {
      id: 'systems-c',
      no: '02',
      title: 'Systems & C Engineering',
      tagline: 'POSIX | Concurrency | Algorithms',
      items: [
        {
          name: 'Mini Unix Shell',
          meta: 'POSIX Command-Line Interpreter',
          tags: ['C', 'Linux', 'fork/exec'],
          desc: 'Command-line interpreter supporting pipelines, I/O redirection, signal handling, and background execution.',
          link: 'https://github.com/alexandrubilaa',
          slug: 'mini-unix-shell',
        },
        {
          name: 'Multithreaded Parallel Packet Filter',
          meta: 'Network Packet Processor',
          tags: ['C', 'pthreads', 'Mutexes/Condvars'],
          desc: 'Producer-consumer multithreaded architecture synchronizing concurrent packet inspection across threads.',
          link: 'https://github.com/alexandrubilaa',
          slug: 'parallel-packet-filter',
        },
        {
          name: 'Image Editor & Contour Detector',
          meta: 'C Graphics & Marching Squares Engine',
          tags: ['C', 'Algorithms'],
          desc: 'Image rotation, blurring, color adjustments, and boundary extraction using the marching squares algorithm.',
          link: 'https://github.com/alexandrubilaa',
          slug: 'image-editor-contour-detector',
        },
      ],
      footer: 'Code & experiments | github.com/alexandrubilaa',
    },
  ],
}

export const SECTION_COVERS: Record<string, string> = {}

export function sectionCount(section: WorkSection): number {
  if (section.items) return section.items.length
  if (section.groups) return section.groups.reduce((n, g) => n + g.items.length, 0)
  return 0
}
