import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useVerseCastDesktop } from './useVerseCastDesktop'

export function useDesktopPreferencesNavigation() {
  const navigate = useNavigate()
  const desktop = useVerseCastDesktop()

  useEffect(() => {
    if (!desktop?.onOpenPreferences) return
    return desktop.onOpenPreferences((section) => {
      navigate(`/preferences?section=${encodeURIComponent(section)}`)
    })
  }, [desktop, navigate])
}
