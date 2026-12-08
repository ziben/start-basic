export type SourceKey = 'migrated' | 'network' | 'direct'

export interface SourceRow {
  key: SourceKey
  name: string
  members: number
}

export interface KpiItem {
  label: string
  value: string
  detail: string
  trend?: 'up'
}

export interface PeriodData {
  kpis: KpiItem[]
  sources: SourceRow[]
  note?: { title: string; body: string }
}

export const workspace = {
  owner: 'Alex Placeholder',
  brand: 'Brandmark',
  plan: 'Pro plan',
}

export const primaryNav = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'site', label: 'Website', icon: 'site', external: true },
] as const

export const navSections = [
  {
    label: 'Content',
    items: [
      { id: 'posts', label: 'Posts', icon: 'posts' },
      { id: 'podcasts', label: 'Podcasts', icon: 'audio' },
      { id: 'chat', label: 'Chat', icon: 'chat' },
    ],
  },
  {
    label: 'Audience',
    items: [
      { id: 'people', label: 'People', icon: 'people' },
      { id: 'growth', label: 'Growth', icon: 'growth' },
      { id: 'analytics', label: 'Analytics', icon: 'analytics' },
    ],
  },
] as const

export const footerNav = [
  { id: 'help', label: 'Support', icon: 'help' },
  { id: 'settings', label: 'Preferences', icon: 'settings' },
] as const

export const analyticsTabs = [
  { id: 'referrals', label: 'Referrals' },
  { id: 'people', label: 'People' },
  { id: 'revenue', label: 'Revenue' },
  { id: 'shares', label: 'Shares' },
  { id: 'visits', label: 'Visits' },
  { id: 'emails', label: 'Emails' },
  { id: 'polls', label: 'Polls' },
] as const

export type TabId = (typeof analyticsTabs)[number]['id']

export const periods = [
  { id: '30d', label: 'Past 30 days' },
  { id: '90d', label: 'Past 90 days' },
  { id: '12m', label: 'Past 12 months' },
] as const

export type PeriodId = (typeof periods)[number]['id']

export const sourceColors: Record<SourceKey, string> = {
  migrated: 'var(--fn-accent)',
  network: 'var(--fn-amber)',
  direct: 'var(--fn-stone)',
}

export const referralData: Record<PeriodId, PeriodData> = {
  '30d': {
    kpis: [
      { label: 'All people', value: '5', detail: '1 in this range', trend: 'up' },
      { label: 'From partner network', value: '1', detail: '20.0% of everyone' },
      { label: 'Top week', value: 'Week 46', detail: '1 join after Sample Post A' },
    ],
    sources: [
      { key: 'migrated', name: 'Imported list', members: 3 },
      { key: 'network', name: 'Partner network', members: 1 },
      { key: 'direct', name: 'Shared link', members: 1 },
    ],
  },
  '90d': {
    kpis: [
      { label: 'All people', value: '7', detail: '3 in this range', trend: 'up' },
      { label: 'From partner network', value: '2', detail: '28.6% of everyone' },
      { label: 'Top week', value: 'Week 44', detail: '2 joins after Sample Post B' },
    ],
    sources: [
      { key: 'migrated', name: 'Imported list', members: 4 },
      { key: 'network', name: 'Partner network', members: 2 },
      { key: 'direct', name: 'Shared link', members: 1 },
    ],
    note: {
      title: 'Partner referrals are rising.',
      body: 'Both partner joins happened in the past month, via two placeholder publications.',
    },
  },
  '12m': {
    kpis: [
      { label: 'All people', value: '0', detail: 'No joins yet' },
      { label: 'From partner network', value: '0', detail: '—' },
      { label: 'Top week', value: '—', detail: 'Not enough data' },
    ],
    sources: [],
  },
}
