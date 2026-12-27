/** Phrases de l'écran de démarrage : elles disent ce que chaque étape a réellement trouvé. */

const count = (value: number, singular: string, plural = `${singular}s`) => `${value} ${value > 1 ? plural : singular}`

export function describeBible(translations: Array<{ code: string }> | null): string {
  if (!translations) return 'Base biblique injoignable'
  if (translations.length === 0) return 'Aucune traduction installée'
  const codes = translations.slice(0, 3).map((item) => item.code).join(', ')
  return `${count(translations.length, 'traduction')} : ${codes}${translations.length > 3 ? '…' : ''}`
}

export function describeSongs(library: { songbooks: unknown[]; unfiled: number } | null): string {
  if (!library) return 'Bibliothèque de chants injoignable'
  const { songbooks, unfiled } = library
  const parts = [
    songbooks.length > 0 ? count(songbooks.length, 'recueil') : '',
    unfiled > 0 ? `${count(unfiled, 'chant')}${songbooks.length > 0 ? ' sans recueil' : ''}` : '',
  ].filter(Boolean)
  return parts.join(', ') || 'Aucun chant enregistré'
}

export function describeNdi({ installed, moduleVersion }: { installed: boolean; moduleVersion: string | null }, enabled: boolean): string {
  if (!installed) return 'Module NDI absent'
  return `Module NDI${moduleVersion ? ` ${moduleVersion}` : ''} ${enabled ? 'activé' : 'détecté, envoi arrêté'}`
}

export function describeOutputs(stages: Array<{ enabled: boolean }> | null, displays: number): string {
  if (!stages) return 'Sorties injoignables'
  return `${count(stages.filter((stage) => stage.enabled).length, 'sortie')} en service, ${count(displays, 'écran détecté', 'écrans détectés')}`
}
