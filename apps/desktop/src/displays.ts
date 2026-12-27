import { screen } from 'electron'

export interface DesktopDisplayInfo {
  id: string
  /** Rang de gauche à droite, affiché par « Identifier les écrans ». */
  number: number
  name: string
  label: string
  description: string
  width: number
  height: number
  isPrimary: boolean
}

export function listDesktopDisplays(): DesktopDisplayInfo[] {
  const primaryId = screen.getPrimaryDisplay().id
  const displays = screen.getAllDisplays().sort((a, b) => a.bounds.x - b.bounds.x || a.bounds.y - b.bounds.y)
  return displays.map((display, index) => {
    // `bounds` suit la mise à l'échelle de Windows : on annonce la définition réelle.
    const width = Math.round(display.bounds.width * display.scaleFactor)
    const height = Math.round(display.bounds.height * display.scaleFactor)
    const isPrimary = display.id === primaryId
    const number = index + 1
    const name = isPrimary ? 'Cet écran' : display.label || 'Écran externe'
    return {
      id: String(display.id),
      number,
      name,
      label: `${number} · ${name}`,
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
