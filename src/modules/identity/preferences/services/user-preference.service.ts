import prisma from '@/shared/lib/db'

export type UserNotificationType = 'all' | 'mentions' | 'none'
export type UserPreferenceLanguage = 'zh' | 'en'

export const SIDEBAR_ITEM_KEYS = [
  'recents',
  'home',
  'applications',
  'desktop',
  'downloads',
  'documents',
] as const

export type SidebarPreferenceItem = (typeof SIDEBAR_ITEM_KEYS)[number]

export interface UserPreferenceDto {
  readonly birthDate: string | null
  readonly language: UserPreferenceLanguage | null
  readonly notificationType: UserNotificationType
  readonly communicationEmails: boolean
  readonly socialEmails: boolean
  readonly marketingEmails: boolean
  readonly securityEmails: boolean
  readonly sidebarItems: SidebarPreferenceItem[]
}

export interface UpdateUserPreferenceInput {
  readonly birthDate?: string | null
  readonly language?: UserPreferenceLanguage | null
  readonly notificationType?: UserNotificationType
  readonly communicationEmails?: boolean
  readonly socialEmails?: boolean
  readonly marketingEmails?: boolean
  readonly securityEmails?: boolean
  readonly sidebarItems?: SidebarPreferenceItem[]
}

export const DEFAULT_USER_PREFERENCE: UserPreferenceDto = {
  birthDate: null,
  language: null,
  notificationType: 'all',
  communicationEmails: false,
  socialEmails: true,
  marketingEmails: false,
  securityEmails: true,
  sidebarItems: ['recents', 'home'],
}

const VALID_NOTIFICATION_TYPES = new Set<UserNotificationType>(['all', 'mentions', 'none'])
const VALID_LANGUAGES = new Set<UserPreferenceLanguage>(['zh', 'en'])
const VALID_SIDEBAR_ITEMS = new Set<string>(SIDEBAR_ITEM_KEYS)

function parseDateOnly(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error('出生日期格式不正确')
  }
  const parsed = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new Error('出生日期格式不正确')
  }
  return parsed
}

function normalizeSidebarItems(raw: unknown): SidebarPreferenceItem[] {
  if (!Array.isArray(raw)) {
    return [...DEFAULT_USER_PREFERENCE.sidebarItems]
  }
  const filtered: SidebarPreferenceItem[] = []
  for (const item of raw) {
    if (typeof item === 'string' && VALID_SIDEBAR_ITEMS.has(item) && !filtered.includes(item as SidebarPreferenceItem)) {
      filtered.push(item as SidebarPreferenceItem)
    }
  }
  return filtered
}

function toDto(row: {
  birthDate: Date | null
  language: string | null
  notificationType: string
  communicationEmails: boolean
  socialEmails: boolean
  marketingEmails: boolean
  securityEmails: boolean
  sidebarItems: unknown
} | null): UserPreferenceDto {
  if (!row) {
    return {
      ...DEFAULT_USER_PREFERENCE,
      sidebarItems: [...DEFAULT_USER_PREFERENCE.sidebarItems],
    }
  }

  return {
    birthDate: row.birthDate ? row.birthDate.toISOString().slice(0, 10) : null,
    language:
      row.language && VALID_LANGUAGES.has(row.language as UserPreferenceLanguage)
        ? (row.language as UserPreferenceLanguage)
        : null,
    notificationType: VALID_NOTIFICATION_TYPES.has(row.notificationType as UserNotificationType)
      ? (row.notificationType as UserNotificationType)
      : DEFAULT_USER_PREFERENCE.notificationType,
    communicationEmails: row.communicationEmails,
    socialEmails: row.socialEmails,
    marketingEmails: row.marketingEmails,
    securityEmails: row.securityEmails,
    sidebarItems: normalizeSidebarItems(row.sidebarItems),
  }
}

export const UserPreferenceService = {
  async getForUser(userId: string): Promise<UserPreferenceDto> {
    const row = await prisma.userPreference.findUnique({
      where: { userId },
      select: {
        birthDate: true,
        language: true,
        notificationType: true,
        communicationEmails: true,
        socialEmails: true,
        marketingEmails: true,
        securityEmails: true,
        sidebarItems: true,
      },
    })
    return toDto(row)
  },

  async updateForUser(userId: string, input: UpdateUserPreferenceInput): Promise<UserPreferenceDto> {
    const birthDate =
      input.birthDate === undefined
        ? undefined
        : input.birthDate === null || input.birthDate === ''
          ? null
          : parseDateOnly(input.birthDate)

    const language =
      input.language === undefined
        ? undefined
        : input.language === null
          ? null
          : VALID_LANGUAGES.has(input.language)
            ? input.language
            : (() => {
                throw new Error('不支持的语言选项')
              })()

    const notificationType =
      input.notificationType === undefined
        ? undefined
        : VALID_NOTIFICATION_TYPES.has(input.notificationType)
          ? input.notificationType
          : (() => {
              throw new Error('不支持的通知类型')
            })()

    const sidebarItems =
      input.sidebarItems === undefined ? undefined : normalizeSidebarItems(input.sidebarItems)

    const updateData = {
      ...(birthDate !== undefined ? { birthDate } : {}),
      ...(language !== undefined ? { language } : {}),
      ...(notificationType !== undefined ? { notificationType } : {}),
      ...(input.communicationEmails !== undefined ? { communicationEmails: input.communicationEmails } : {}),
      ...(input.socialEmails !== undefined ? { socialEmails: input.socialEmails } : {}),
      ...(input.marketingEmails !== undefined ? { marketingEmails: input.marketingEmails } : {}),
      ...(input.securityEmails !== undefined ? { securityEmails: input.securityEmails } : {}),
      ...(sidebarItems !== undefined ? { sidebarItems } : {}),
    }

    const row = await prisma.userPreference.upsert({
      where: { userId },
      create: {
        userId,
        birthDate: birthDate ?? null,
        language: language ?? null,
        notificationType: notificationType ?? DEFAULT_USER_PREFERENCE.notificationType,
        communicationEmails: input.communicationEmails ?? DEFAULT_USER_PREFERENCE.communicationEmails,
        socialEmails: input.socialEmails ?? DEFAULT_USER_PREFERENCE.socialEmails,
        marketingEmails: input.marketingEmails ?? DEFAULT_USER_PREFERENCE.marketingEmails,
        securityEmails: input.securityEmails ?? DEFAULT_USER_PREFERENCE.securityEmails,
        sidebarItems: sidebarItems ?? [...DEFAULT_USER_PREFERENCE.sidebarItems],
      },
      update: updateData,
      select: {
        birthDate: true,
        language: true,
        notificationType: true,
        communicationEmails: true,
        socialEmails: true,
        marketingEmails: true,
        securityEmails: true,
        sidebarItems: true,
      },
    })

    return toDto(row)
  },
}
