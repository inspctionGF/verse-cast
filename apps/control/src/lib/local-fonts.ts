declare global {
  interface Window {
    queryLocalFonts?: () => Promise<Array<{ family: string }>>
  }
}

export async function queryBrowserInstalledFonts(): Promise<string[]> {
  if (typeof window === 'undefined' || !window.queryLocalFonts) return []
  try {
    const entries = await window.queryLocalFonts()
    const names = new Set<string>()
    for (const entry of entries) {
      const family = entry.family?.trim()
      if (family) names.add(family)
    }
    return [...names].sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }))
  } catch {
    return []
  }
}
