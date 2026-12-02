import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.join(__dirname, '..')
const srcDir = path.join(rootDir, 'src')

function walk(dir) {
  const files = []
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name)
    const stat = fs.statSync(full)
    if (stat.isDirectory()) files.push(...walk(full))
    else if (/\.(ts|tsx|js|jsx)$/.test(name) && !name.includes('.test.')) files.push(full)
  }
  return files
}

function loadLocaleObject(filePath) {
  const source = fs.readFileSync(filePath, 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const mod = { exports: {} }
  const fn = new Function('exports', 'module', outputText)
  fn(mod.exports, mod)
  return mod.exports.default ?? mod.exports
}

function flattenKeys(obj, prefix = '', target = new Set()) {
  if (!obj || typeof obj !== 'object') return target
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      flattenKeys(value, fullKey, target)
    } else {
      target.add(fullKey)
    }
  }
  return target
}

const enKeys = flattenKeys(loadLocaleObject(path.join(srcDir, 'i18n', 'locales', 'en.ts')))
const zhKeys = flattenKeys(loadLocaleObject(path.join(srcDir, 'i18n', 'locales', 'zh.ts')))

const files = walk(srcDir)
const keyRegex = /\bt\(\s*['"]([^'"]+)['"]\s*[,)]/g
const usedKeys = new Set()
for (const file of files) {
  const content = fs.readFileSync(file, 'utf8')
  let match
  while ((match = keyRegex.exec(content))) {
    const key = match[1]
    if (/^[a-zA-Z0-9_]+(\.[a-zA-Z0-9_-]+)+$/.test(key)) {
      usedKeys.add(key)
    }
  }
}

const missingInCode = []
for (const key of [...usedKeys].sort()) {
  const inEn = enKeys.has(key)
  const inZh = zhKeys.has(key)
  if (!inEn || !inZh) {
    missingInCode.push({ key, inEn, inZh })
  }
}

const missingInZhFromEn = [...enKeys].filter((k) => !zhKeys.has(k)).sort()
const missingInEnFromZh = [...zhKeys].filter((k) => !enKeys.has(k)).sort()

console.log(
  JSON.stringify(
    {
      usedKeysCount: usedKeys.size,
      enKeysCount: enKeys.size,
      zhKeysCount: zhKeys.size,
      missingInCode,
      missingInZhFromEnCount: missingInZhFromEn.length,
      missingInZhFromEn,
      missingInEnFromZhCount: missingInEnFromZh.length,
      missingInEnFromZh,
    },
    null,
    2
  )
)

if (missingInCode.length > 0 || missingInZhFromEn.length > 0 || missingInEnFromZh.length > 0) {
  process.exitCode = 1
}
