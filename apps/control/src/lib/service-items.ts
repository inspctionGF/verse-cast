import { normalizeAgendaVerseItem, type AgendaVerseItem } from '@verse-cast/shared'

/** Élément glissé depuis la grille ou la liste des chants vers le service. */
export const SERVICE_DRAG_TYPE = 'application/x-versecast-item'

export function readDraggedItem(data: DataTransfer): AgendaVerseItem | null {
  try {
    return normalizeAgendaVerseItem(JSON.parse(data.getData(SERVICE_DRAG_TYPE)))
  } catch {
    return null
  }
}

/** « 45 min », « 1 h 20 ». */
export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} min`
  return rest === 0 ? `${hours} h` : `${hours} h ${String(rest).padStart(2, '0')}`
}
