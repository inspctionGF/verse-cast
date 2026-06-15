import { screen } from 'electron'

export interface DesktopDisplayInfo {
  id: string
  label: string
  description: string
  width: number
  height: number
  isPrimary: boolean
}

export function listDesktopDisplays(): DesktopDisplayInfo[] {
  const primaryId = screen.getPrimaryDisplay().id
  return screen.getAllDisplays().map((display) => {
    const { width, height } = display.bounds
    const isPrimary = display.id === primaryId
    return {
      id: String(display.id),
      label: isPrimary ? 'Cet écran' : `Écran externe (${width}×${height})`,
      description: isPrimary
        ? 'Projection plein écran sur le moniteur principal · Échap pour quitter'
        : 'Écran externe connecté',
      width,
      height,
      isPrimary,
    }
  })
}

export function hasExternalDisplay(): boolean {
  const primaryId = screen.getPrimaryDisplay().id
  return screen.getAllDisplays().some((display) => display.id !== primaryId)
}
