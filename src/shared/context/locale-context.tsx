import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react'
import { DEFAULT_LOCALE, LocaleType, LOCALES } from '~/i18n'
import i18n from '~/i18n/i18n'

interface LocaleContextType {
  locale: LocaleType
  setLocale: (locale: LocaleType) => void
}

const LocaleContext = createContext<LocaleContextType | null>(null)

const isBrowser = typeof window !== 'undefined'

const getSavedLocale = (): LocaleType => {
  if (!isBrowser) {
    return DEFAULT_LOCALE
  }

  try {
    const savedLocale = localStorage.getItem('locale') ?? localStorage.getItem('i18nextLng')
    return savedLocale === LOCALES.en || savedLocale === LOCALES.zh ? savedLocale : DEFAULT_LOCALE
  } catch {
    return DEFAULT_LOCALE
  }
}

export const LocaleProvider = ({ children }: { children: ReactNode }) => {
  // Always start with DEFAULT_LOCALE so SSR and initial hydration match
  const [locale, _setLocale] = useState<LocaleType>(DEFAULT_LOCALE)

  const setLocale = useCallback((nextLocale: LocaleType) => {
    if (isBrowser) {
      try {
        localStorage.setItem('locale', nextLocale)
      } catch {
        console.error('Failed to save locale to localStorage')
      }
    }
    _setLocale(nextLocale)

    try {
      void i18n.changeLanguage(nextLocale)
    } catch {
      // ignore if i18n not initialized
    }
  }, [])

  useEffect(() => {
    if (!isBrowser) return
    const saved = getSavedLocale()
    if (saved === DEFAULT_LOCALE) return

    const frame = requestAnimationFrame(() => {
      _setLocale(saved)
      if (i18n.language !== saved) {
        void i18n.changeLanguage(saved)
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  const value = useMemo(() => ({ locale, setLocale }), [locale, setLocale])

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
}

export const useOptionalLocale = () => {
  return useContext(LocaleContext)
}

export const useLocale = () => {
  const context = useContext(LocaleContext)
  if (!context) {
    throw new Error('useLocale must be used within a LocaleProvider')
  }
  return context
}
