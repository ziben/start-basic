import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import { messages, DEFAULT_LOCALE } from '~/i18n'

const resources = {
  en: { translation: messages.en },
  zh: { translation: messages.zh },
}

const isBrowser = typeof window !== 'undefined'

// Try to load remote locale resources (from backend DB) and merge into i18n at runtime
async function loadRemoteLocale(lng: string) {
  if (!isBrowser) return false
  try {
    const resp = await fetch(`/api/i18n/${encodeURIComponent(lng)}`)
    if (!resp.ok) throw new Error('failed to fetch')
    const data = await resp.json()
    i18n.addResourceBundle(lng, 'translation', data, true, true)
    return true
  } catch {
    return false
  }
}

const setHtmlLang = (lang: string) => {
  if (typeof document !== 'undefined') {
    try {
      document.documentElement.setAttribute('lang', lang)
    } catch {
      // ignore
    }
  }
}

const i18nBuilder = i18n
if (isBrowser) {
  i18nBuilder.use(LanguageDetector)
}

i18nBuilder.use(initReactI18next).init({
  resources,
  lng: isBrowser ? undefined : DEFAULT_LOCALE,
  fallbackLng: DEFAULT_LOCALE,
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
  detection: {
    order: ['localStorage', 'navigator', 'htmlTag', 'path', 'subdomain'],
    lookupLocalStorage: 'locale',
    caches: ['localStorage'],
  },
})

if (isBrowser) {
  setHtmlLang(i18n.language || DEFAULT_LOCALE)
  // Defer remote translation overrides so initial hydration stays unblocked
  window.setTimeout(() => {
    void loadRemoteLocale(i18n.language || DEFAULT_LOCALE)
  }, 0)

  i18n.on('languageChanged', (lng) => {
    setHtmlLang(lng)
    void loadRemoteLocale(lng)
  })
}

export default i18n
export { setHtmlLang }
