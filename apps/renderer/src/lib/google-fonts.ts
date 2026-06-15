import { buildGoogleFontsCssUrl } from '@verse-cast/shared'

export function loadGoogleFont(family: string): void {
  const trimmed = family.trim()
  if (!trimmed || typeof document === 'undefined') return

  const id = `vc-google-font-${trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
  if (document.getElementById(id)) return

  const link = document.createElement('link')
  link.id = id
  link.rel = 'stylesheet'
  link.href = buildGoogleFontsCssUrl(trimmed)
  document.head.appendChild(link)
}
