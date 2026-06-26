import { useEffect } from 'react'

/** Active le mode scroll mobile pour la route compagnon (body est overflow:hidden globalement). */
export function useCompanionRouteScroll(): void {
  useEffect(() => {
    document.documentElement.classList.add('vc-companion-route')
    document.body.classList.add('vc-companion-route')
    return () => {
      document.documentElement.classList.remove('vc-companion-route')
      document.body.classList.remove('vc-companion-route')
    }
  }, [])
}
