import type { CSSProperties } from 'react'

export const fieldnoteTokens = {
  '--fn-bg': '#ffffff',
  '--fn-sidebar': '#fbfbfa',
  '--fn-subtle': '#f4f4f2',
  '--fn-thead': '#f7f7f5',
  '--fn-border': '#e6e6e3',
  '--fn-text': '#1c1c1e',
  '--fn-muted': '#6b6b70',
  '--fn-faint': '#9a9a9f',
  '--fn-accent': '#c74e14',
  '--fn-accent-hover': '#a63f0e',
  '--fn-chip': '#faeee5',
  '--fn-chip-active': '#f7e6d9',
  '--fn-amber': '#e19b3c',
  '--fn-stone': '#b9b2aa',
  '--fn-track': '#efe9e4',
  '--fn-success': '#25764a',
  '--fn-danger': '#e0483e',
  '--fn-ease': 'cubic-bezier(0.16,1,0.3,1)',
  fontFamily: '-apple-system, "SF Pro Text", BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
} as CSSProperties

export const focusRing =
  'outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fn-accent)]'

export const easeTransition = 'transition-[background-color,color,transform] duration-200 ease-[var(--fn-ease)]'
