import { useEffect, useState } from 'react'
import { queryBrowserInstalledFonts } from '../lib/local-fonts'
import { useVerseCastDesktop } from './useVerseCastDesktop'

export function useSystemFonts() {
  const desktop = useVerseCastDesktop()
  const [fonts, setFonts] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      setError(null)
      try {
        let list: string[] = []
        if (desktop?.listInstalledFonts) {
          list = await desktop.listInstalledFonts()
        } else {
          list = await queryBrowserInstalledFonts()
        }
        if (!cancelled) setFonts(list)
      } catch {
        if (!cancelled) {
          setFonts([])
          setError('Impossible de charger les polices installées.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [desktop])

  return { fonts, loading, error }
}
