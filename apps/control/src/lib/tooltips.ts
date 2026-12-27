const KEY = 'versecast-tooltips'

let enabled = (() => {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
})()

export const tooltipsEnabled = () => enabled

export function setTooltipsEnabled(next: boolean): void {
  enabled = next
  try {
    localStorage.setItem(KEY, next ? 'on' : 'off')
  } catch {
    /* localStorage indisponible : le choix vaut jusqu'à la fermeture. */
  }
}
