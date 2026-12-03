import { createHash } from 'node:crypto'

export interface StandardHealthMetricDef {
  readonly code: string
  readonly name: string
  readonly category: string
  readonly defaultUnit: string | null
  readonly aliases: readonly string[]
}

export interface ExistingCatalogEntry {
  readonly id: string
  readonly code: string
  readonly name: string
  readonly category: string | null
  readonly defaultUnit: string | null
  readonly aliases: unknown
}

export interface ResolvedCatalogTarget {
  readonly code: string
  readonly name: string
  readonly category: string | null
  readonly defaultUnit: string | null
  readonly aliases: string[]
  readonly existingId?: string
}

export const STANDARD_HEALTH_METRICS: readonly StandardHealthMetricDef[] = [
  // 血常规
  {
    code: 'wbc',
    name: '白细胞计数',
    category: '血常规',
    defaultUnit: '10^9/L',
    aliases: ['白细胞', 'WBC', '白细胞总数', '白细胞数目', '白细胞计数(WBC)'],
  },
  {
    code: 'rbc',
    name: '红细胞计数',
    category: '血常规',
    defaultUnit: '10^12/L',
    aliases: ['红细胞', 'RBC', '红细胞总数', '红细胞数目'],
  },
  {
    code: 'hgb',
    name: '血红蛋白',
    category: '血常规',
    defaultUnit: 'g/L',
    aliases: ['HGB', 'Hb', '血红蛋白浓度', '血红蛋白测定'],
  },
  {
    code: 'plt',
    name: '血小板计数',
    category: '血常规',
    defaultUnit: '10^9/L',
    aliases: ['血小板', 'PLT', '血小板总数', '血小板数目'],
  },
  {
    code: 'neut_pct',
    name: '中性粒细胞百分比',
    category: '血常规',
    defaultUnit: '%',
    aliases: ['中性粒细胞比率', '中性粒细胞百分数', 'NEUT%', 'NEU%'],
  },
  {
    code: 'lymph_pct',
    name: '淋巴细胞百分比',
    category: '血常规',
    defaultUnit: '%',
    aliases: ['淋巴细胞比率', '淋巴细胞百分数', 'LYMPH%', 'LYM%'],
  },

  // 肝功能
  {
    code: 'alt',
    name: '谷丙转氨酶',
    category: '肝功能',
    defaultUnit: 'U/L',
    aliases: ['ALT', '丙氨酸氨基转移酶', '丙氨酸转氨酶', 'GPT'],
  },
  {
    code: 'ast',
    name: '谷草转氨酶',
    category: '肝功能',
    defaultUnit: 'U/L',
    aliases: ['AST', '天门冬氨酸氨基转移酶', '天冬氨酸氨基转移酶', 'GOT'],
  },
  {
    code: 'ggt',
    name: '谷氨酰转肽酶',
    category: '肝功能',
    defaultUnit: 'U/L',
    aliases: ['GGT', 'γ-谷氨酰转移酶', 'r-谷氨酰转移酶', '谷氨酰转移酶'],
  },
  {
    code: 'alp',
    name: '碱性磷酸酶',
    category: '肝功能',
    defaultUnit: 'U/L',
    aliases: ['ALP', 'AKP'],
  },
  {
    code: 'tbil',
    name: '总胆红素',
    category: '肝功能',
    defaultUnit: 'μmol/L',
    aliases: ['TBIL', 'TBil', 'T-BIL', '血清总胆红素'],
  },
  {
    code: 'dbil',
    name: '直接胆红素',
    category: '肝功能',
    defaultUnit: 'μmol/L',
    aliases: ['DBIL', 'DBil', 'D-BIL', '结合胆红素'],
  },
  {
    code: 'ibil',
    name: '间接胆红素',
    category: '肝功能',
    defaultUnit: 'μmol/L',
    aliases: ['IBIL', 'IBil', 'I-BIL', '非结合胆红素'],
  },
  {
    code: 'tp',
    name: '总蛋白',
    category: '肝功能',
    defaultUnit: 'g/L',
    aliases: ['TP', '血清总蛋白'],
  },
  {
    code: 'alb',
    name: '白蛋白',
    category: '肝功能',
    defaultUnit: 'g/L',
    aliases: ['ALB', '血清白蛋白', '清蛋白'],
  },

  // 肾功能与尿酸
  {
    code: 'crea',
    name: '肌酐',
    category: '肾功能与尿酸',
    defaultUnit: 'μmol/L',
    aliases: ['血肌酐', '血清肌酐', 'CREA', 'Cr', 'CRE', 'SCR'],
  },
  {
    code: 'bun',
    name: '尿素氮',
    category: '肾功能与尿酸',
    defaultUnit: 'mmol/L',
    aliases: ['尿素', '血尿素氮', 'BUN', 'UREA'],
  },
  {
    code: 'ua',
    name: '尿酸',
    category: '肾功能与尿酸',
    defaultUnit: 'μmol/L',
    aliases: ['血尿酸', '血清尿酸', 'UA', 'URIC'],
  },
  {
    code: 'egfr',
    name: '估算肾小球滤过率',
    category: '肾功能与尿酸',
    defaultUnit: 'mL/min/1.73m^2',
    aliases: ['eGFR', 'GFR', '肾小球滤过率'],
  },

  // 血糖代谢
  {
    code: 'fpg',
    name: '空腹血糖',
    category: '血糖代谢',
    defaultUnit: 'mmol/L',
    aliases: ['血糖', 'GLU', 'FBG', 'FPG', '葡萄糖', '血清葡萄糖', '空腹葡萄糖', 'glucose'],
  },
  {
    code: 'hba1c',
    name: '糖化血红蛋白',
    category: '血糖代谢',
    defaultUnit: '%',
    aliases: ['HbA1c', 'HBA1C', 'A1C', '糖化血红蛋白A1c'],
  },
  {
    code: 'ppg_2h',
    name: '餐后2小时血糖',
    category: '血糖代谢',
    defaultUnit: 'mmol/L',
    aliases: ['餐后2h血糖', '2hPG', '2h血糖', '餐后血糖'],
  },

  // 血脂
  {
    code: 'tc',
    name: '总胆固醇',
    category: '血脂',
    defaultUnit: 'mmol/L',
    aliases: ['TC', 'CHOL', 'TCHO', '血清总胆固醇', '胆固醇'],
  },
  {
    code: 'tg',
    name: '甘油三酯',
    category: '血脂',
    defaultUnit: 'mmol/L',
    aliases: ['TG', 'TRIG', '三酰甘油'],
  },
  {
    code: 'hdl_c',
    name: '高密度脂蛋白胆固醇',
    category: '血脂',
    defaultUnit: 'mmol/L',
    aliases: ['HDL-C', 'HDL', '高密度脂蛋白'],
  },
  {
    code: 'ldl_c',
    name: '低密度脂蛋白胆固醇',
    category: '血脂',
    defaultUnit: 'mmol/L',
    aliases: ['LDL-C', 'LDL', '低密度脂蛋白'],
  },
  {
    code: 'lpa',
    name: '脂蛋白(a)',
    category: '血脂',
    defaultUnit: 'mg/L',
    aliases: ['Lp(a)', 'LP(a)', '脂蛋白a'],
  },

  // 甲状腺功能
  {
    code: 'tsh',
    name: '促甲状腺激素',
    category: '甲状腺功能',
    defaultUnit: 'mIU/L',
    aliases: ['TSH', '超敏促甲状腺激素', 'sTSH'],
  },
  {
    code: 'ft3',
    name: '游离三碘甲状腺原氨酸',
    category: '甲状腺功能',
    defaultUnit: 'pmol/L',
    aliases: ['FT3', '游离T3'],
  },
  {
    code: 'ft4',
    name: '游离甲状腺素',
    category: '甲状腺功能',
    defaultUnit: 'pmol/L',
    aliases: ['FT4', '游离T4'],
  },
  {
    code: 't3',
    name: '总三碘甲状腺原氨酸',
    category: '甲状腺功能',
    defaultUnit: 'nmol/L',
    aliases: ['T3', 'TT3', '三碘甲状腺原氨酸'],
  },
  {
    code: 't4',
    name: '总甲状腺素',
    category: '甲状腺功能',
    defaultUnit: 'nmol/L',
    aliases: ['T4', 'TT4', '甲状腺素'],
  },
  {
    code: 'tpoab',
    name: '甲状腺过氧化物酶抗体',
    category: '甲状腺功能',
    defaultUnit: 'IU/mL',
    aliases: ['TPOAb', 'TPO-Ab', '抗甲状腺过氧化物酶抗体'],
  },
  {
    code: 'tgab',
    name: '甲状腺球蛋白抗体',
    category: '甲状腺功能',
    defaultUnit: 'IU/mL',
    aliases: ['TgAb', 'TGAb', 'TG-Ab', '抗甲状腺球蛋白抗体'],
  },

  // 体格与心血管
  {
    code: 'sbp',
    name: '收缩压',
    category: '体格与心血管',
    defaultUnit: 'mmHg',
    aliases: ['SBP', '高压'],
  },
  {
    code: 'dbp',
    name: '舒张压',
    category: '体格与心血管',
    defaultUnit: 'mmHg',
    aliases: ['DBP', '低压'],
  },
  {
    code: 'hr',
    name: '心率',
    category: '体格与心血管',
    defaultUnit: '次/分',
    aliases: ['HR', '脉搏'],
  },
  {
    code: 'bmi',
    name: '体重指数',
    category: '体格与心血管',
    defaultUnit: 'kg/m^2',
    aliases: ['BMI', '体质指数', '身体质量指数'],
  },
  {
    code: 'weight',
    name: '体重',
    category: '体格与心血管',
    defaultUnit: 'kg',
    aliases: ['体重测量'],
  },
  {
    code: 'height',
    name: '身高',
    category: '体格与心血管',
    defaultUnit: 'cm',
    aliases: ['身高测量'],
  },
  {
    code: 'hcy',
    name: '同型半胱氨酸',
    category: '体格与心血管',
    defaultUnit: 'μmol/L',
    aliases: ['HCY', 'Hcy', '血同型半胱氨酸'],
  },

  // 尿常规与筛查
  {
    code: 'urine_pro',
    name: '尿蛋白',
    category: '尿常规与筛查',
    defaultUnit: null,
    aliases: ['PRO', '尿蛋白定性'],
  },
  {
    code: 'urine_glu',
    name: '尿糖',
    category: '尿常规与筛查',
    defaultUnit: null,
    aliases: ['尿葡萄糖', '尿糖定性'],
  },
  {
    code: 'urine_bld',
    name: '尿潜血',
    category: '尿常规与筛查',
    defaultUnit: null,
    aliases: ['尿隐血', 'BLD', 'ERY'],
  },
  {
    code: 'urine_wbc',
    name: '尿白细胞',
    category: '尿常规与筛查',
    defaultUnit: null,
    aliases: ['尿白细胞酯酶', 'LEU'],
  },
  {
    code: 'hp',
    name: '幽门螺杆菌',
    category: '尿常规与筛查',
    defaultUnit: null,
    aliases: ['HP', '幽门螺旋杆菌', 'C13呼气试验', 'C14呼气试验'],
  },
  {
    code: 'crp',
    name: 'C反应蛋白',
    category: '尿常规与筛查',
    defaultUnit: 'mg/L',
    aliases: ['CRP', 'C-反应蛋白', '超敏C反应蛋白', 'hs-CRP'],
  },
]

const standardByCode = new Map<string, StandardHealthMetricDef>()
const standardByAliasKey = new Map<string, StandardHealthMetricDef>()

export function normalizeMetricAliasKey(name: string): string {
  return name
    .replace(/（/g, '(')
    .replace(/）/g, ')')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

for (const def of STANDARD_HEALTH_METRICS) {
  standardByCode.set(def.code, def)
  standardByAliasKey.set(normalizeMetricAliasKey(def.code), def)
  standardByAliasKey.set(normalizeMetricAliasKey(def.name), def)
  for (const alias of def.aliases) {
    standardByAliasKey.set(normalizeMetricAliasKey(alias), def)
  }
}

function splitParenthesisCandidates(normalized: string): string[] {
  const candidates: string[] = [normalized]
  const match = normalized.match(/^(.+?)\s*\(([^()]+)\)\s*$/)
  if (match) {
    const outside = match[1]?.trim()
    const inside = match[2]?.trim()
    if (outside) candidates.push(outside)
    if (inside) candidates.push(inside)
  }
  return candidates
}

export function matchStandardMetric(rawName: string): StandardHealthMetricDef | null {
  const normalized = normalizeMetricAliasKey(rawName)
  if (!normalized) return null

  for (const candidate of splitParenthesisCandidates(normalized)) {
    const hit = standardByAliasKey.get(candidate)
    if (hit) return hit
  }

  return null
}

export function findStandardMetricByCode(code: string): StandardHealthMetricDef | null {
  return standardByCode.get(code.trim().toLowerCase()) ?? null
}

export function extractCatalogAliases(aliases: unknown): string[] {
  if (!Array.isArray(aliases)) return []
  return aliases.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
}

export function fallbackMetricCode(rawName: string): string {
  const normalized = rawName
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^\p{L}\p{N}_-]/gu, '')

  if (normalized.length > 0) {
    return normalized
  }

  return `m_${createHash('sha256').update(rawName.trim()).digest('hex').slice(0, 12)}`
}

export function resolveCatalogTarget(
  rawName: string,
  existingCatalogs?: ReadonlyArray<ExistingCatalogEntry>,
  defaultUnit?: string
): ResolvedCatalogTarget {
  const trimmedName = rawName.trim()
  const candidates = splitParenthesisCandidates(normalizeMetricAliasKey(trimmedName))

  if (existingCatalogs && existingCatalogs.length > 0) {
    for (const candidate of candidates) {
      const matched = existingCatalogs.find((catalog) => {
        const isCuratedCatalog =
          findStandardMetricByCode(catalog.code) !== null ||
          catalog.category !== null ||
          normalizeMetricAliasKey(catalog.name) !== candidate
        if (!isCuratedCatalog) return false

        if (normalizeMetricAliasKey(catalog.code) === candidate) return true
        if (normalizeMetricAliasKey(catalog.name) === candidate) return true
        return extractCatalogAliases(catalog.aliases).some((alias) => normalizeMetricAliasKey(alias) === candidate)
      })
      if (matched) {
        const aliases = [...new Set([...extractCatalogAliases(matched.aliases), trimmedName])]
        return {
          code: matched.code,
          name: matched.name,
          category: matched.category,
          defaultUnit: matched.defaultUnit,
          aliases,
          existingId: matched.id,
        }
      }
    }
  }

  const standard = matchStandardMetric(trimmedName)
  if (standard) {
    const aliases = [...new Set([standard.name, ...standard.aliases, trimmedName])]
    return {
      code: standard.code,
      name: standard.name,
      category: standard.category,
      defaultUnit: standard.defaultUnit,
      aliases,
    }
  }

  if (existingCatalogs && existingCatalogs.length > 0) {
    for (const candidate of candidates) {
      const matched = existingCatalogs.find((catalog) => {
        if (normalizeMetricAliasKey(catalog.code) === candidate) return true
        if (normalizeMetricAliasKey(catalog.name) === candidate) return true
        return extractCatalogAliases(catalog.aliases).some((alias) => normalizeMetricAliasKey(alias) === candidate)
      })
      if (matched) {
        const aliases = [...new Set([...extractCatalogAliases(matched.aliases), trimmedName])]
        return {
          code: matched.code,
          name: matched.name,
          category: matched.category,
          defaultUnit: matched.defaultUnit,
          aliases,
          existingId: matched.id,
        }
      }
    }
  }

  return {
    code: fallbackMetricCode(trimmedName),
    name: trimmedName,
    category: null,
    defaultUnit: defaultUnit?.trim() || null,
    aliases: trimmedName ? [trimmedName] : [],
  }
}
