import { useEffect, useState } from 'react'
import { fetchGoogleFonts } from '../lib/api'

export function useGoogleFonts() {
  const [fonts, setFonts] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      setError(null)
      try {
        const list = await fetchGoogleFonts()
        if (!cancelled) setFonts(list)
      } catch {
        if (!cancelled) {
          setFonts([])
          setError('Impossible de charger le catalogue Google Fonts.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [])

  return { fonts, loading, error }
}
