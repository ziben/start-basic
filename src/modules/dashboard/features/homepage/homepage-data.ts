import type { BankView } from '~/modules/question-bank/question-bank-page'

export type PreviewSceneId = 'health' | 'question-bank'
export type HealthMemberId = 'self' | 'father' | 'mother'
export type QuestionFilterId = 'all' | 'papers'
export type PreviewTone = 'attention' | 'steady' | 'neutral'

export type PreviewEntry = {
  id: string
  category: string
  title: string
  detail: string
  status: string
  tone: PreviewTone
}

export type HealthMemberPreview = {
  id: HealthMemberId
  name: string
  summary: string
  entries: PreviewEntry[]
}

export type QuestionPreviewSet = {
  id: QuestionFilterId
  label: string
  summary: string
  entries: PreviewEntry[]
}

export type QuickLinkItem = {
  label: string
  to: '/dashboard' | '/health/persons' | '/health/reports' | '/question-bank' | '/m/health'
}

export type HealthFeatureLink = {
  title: string
  description: string
  to: '/health/persons' | '/health/reports' | '/health/compare' | '/m/health'
}

export type QuestionBankFeatureLink = {
  title: string
  description: string
  to: '/question-bank'
  view: BankView
}

export type PlatformCapability = {
  id: 'sync' | 'rbac' | 'architecture'
  title: string
  description: string
}

export function isAdminRole(role?: string | null): boolean {
  if (!role) return false
  return role
    .split(',')
    .map((item) => item.trim())
    .some((item) => item === 'admin' || item === 'superadmin')
}

export const authenticatedQuickLinks: QuickLinkItem[] = [
  { label: '工作台概览', to: '/dashboard' },
  { label: '健康档案', to: '/health/persons' },
  { label: '体检报告', to: '/health/reports' },
  { label: '题库工作台', to: '/question-bank' },
  { label: '慢病随手记', to: '/m/health' },
]

export const healthMemberPreviews: HealthMemberPreview[] = [
  {
    id: 'self',
    name: '本人',
    summary: '已归档 5 份报告 · 38 项指标',
    entries: [
      {
        id: 'self-report',
        category: '体检报告',
        title: '2026 年度体检报告',
        detail: '18 项指标 · 2026-11-20',
        status: '2 项需关注',
        tone: 'attention',
      },
      {
        id: 'self-vital',
        category: '体征记录',
        title: '晨起血压记录',
        detail: '126 / 82 mmHg · 较上周平稳',
        status: '平稳',
        tone: 'steady',
      },
      {
        id: 'self-followup',
        category: '复查提醒',
        title: '血脂四项复测',
        detail: '计划日期 2026-12-26 · 门诊前核对',
        status: '18 天后到期',
        tone: 'neutral',
      },
    ],
  },
  {
    id: 'father',
    name: '父亲',
    summary: '已归档 4 份报告 · 连续体征追踪中',
    entries: [
      {
        id: 'father-report',
        category: '体检报告',
        title: '2026 季度慢病复诊报告',
        detail: '14 项指标 · 2026-11-12',
        status: '1 项需关注',
        tone: 'attention',
      },
      {
        id: 'father-vital',
        category: '体征记录',
        title: '晨起血压记录',
        detail: '134 / 86 mmHg · 连续 7 天达标',
        status: '平稳',
        tone: 'steady',
      },
      {
        id: 'father-followup',
        category: '复查提醒',
        title: '甲状腺超声复查',
        detail: '计划日期 2026-12-20 · 附历年影像对比',
        status: '12 天后到期',
        tone: 'attention',
      },
    ],
  },
  {
    id: 'mother',
    name: '母亲',
    summary: '已归档 3 份报告 · 指标整体稳定',
    entries: [
      {
        id: 'mother-report',
        category: '体检报告',
        title: '2026 年度健康体检',
        detail: '22 项指标 · 2026-10-28',
        status: '全部正常',
        tone: 'steady',
      },
      {
        id: 'mother-vital',
        category: '体征记录',
        title: '空腹血糖记录',
        detail: '5.4 mmol/L · 近两周波动小于 0.3',
        status: '平稳',
        tone: 'steady',
      },
      {
        id: 'mother-followup',
        category: '复查提醒',
        title: '骨密度年度随访',
        detail: '计划日期 2027-01-03 · 常规复检',
        status: '26 天后到期',
        tone: 'neutral',
      },
    ],
  },
]

export const questionPreviewSets: QuestionPreviewSet[] = [
  {
    id: 'all',
    label: '题库维护',
    summary: '3 个个人题库 · 128 道精选题目',
    entries: [
      {
        id: 'qb-bank',
        category: '私有题库',
        title: '高中数学 · 函数与导数',
        detail: '128 题 · 按学段与知识点分类归档',
        status: '已整理',
        tone: 'steady',
      },
      {
        id: 'qb-paper',
        category: '阶段测验卷',
        title: '高二上学期期中练习卷',
        detail: '3 大题 · 22 小题 · 支持洁净打印排版',
        status: '可打印',
        tone: 'attention',
      },
      {
        id: 'qb-import',
        category: '批量导入',
        title: '解析校对工作台',
        detail: '结构化校验题干、选项与答案后统一入库',
        status: '待校对 6 题',
        tone: 'neutral',
      },
    ],
  },
  {
    id: 'papers',
    label: '试卷编排',
    summary: '2 份已组试卷 · 支持在线调整分值与打印',
    entries: [
      {
        id: 'paper-midterm',
        category: '阶段测验卷',
        title: '高二上学期期中练习卷',
        detail: '3 大题 · 22 小题 · 满分 150 分',
        status: '打印版就绪',
        tone: 'attention',
      },
      {
        id: 'paper-weekly',
        category: '随堂测验',
        title: '导数单调性专项训练',
        detail: '2 大题 · 12 小题 · 含答案与解析页',
        status: '已定稿',
        tone: 'steady',
      },
      {
        id: 'paper-export',
        category: '版式输出',
        title: 'A4 双栏与单栏打印预览',
        detail: '自动隐藏编辑控件，保留答题留白',
        status: '即时预览',
        tone: 'neutral',
      },
    ],
  },
]

export const healthFeatures: HealthFeatureLink[] = [
  {
    title: '家庭成员档案',
    description: '统一管理成员基础资料、既往史与长期用药',
    to: '/health/persons',
  },
  {
    title: '体检报告与指标追踪',
    description: '结构化录入检验指标，自动标示异常波动',
    to: '/health/reports',
  },
  {
    title: '跨期趋势对比',
    description: '按年度与检测项目横向比对关键指标变化',
    to: '/health/compare',
  },
  {
    title: '移动端慢病随手记',
    description: '随时记录血压血糖、跟进复查计划与查看门诊摘要',
    to: '/m/health',
  },
]

export const questionBankFeatures: QuestionBankFeatureLink[] = [
  {
    title: '私有与公共题库',
    description: '按学段、题型与知识点分类检索维护题目',
    to: '/question-bank',
    view: 'mine',
  },
  {
    title: '批量导入与校对',
    description: '批量解析题干、选项与答案并统一入库',
    to: '/question-bank',
    view: 'import',
  },
  {
    title: '在线组卷与编排',
    description: '自由选题、配置大题结构与分值顺序',
    to: '/question-bank',
    view: 'papers',
  },
  {
    title: '洁净打印版式',
    description: '直接预览与输出适合纸质练习的试卷排版',
    to: '/question-bank',
    view: 'papers',
  },
]

export const platformCapabilities: PlatformCapability[] = [
  {
    id: 'sync',
    title: '桌面与移动端同步',
    description: '桌面端用于结构化整理与打印编排，移动端 /m 随时记录体征并查阅门诊摘要。',
  },
  {
    id: 'rbac',
    title: '账号认证与权限隔离',
    description: '内置会话认证、组织成员管理与细粒度 RBAC 权限控制，个人数据按账号隔离。',
  },
  {
    id: 'architecture',
    title: '明暗主题与开放架构',
    description: '全站支持浅色与深色模式，基于 TanStack Start、Prisma 与 Better Auth 构建。',
  },
]
