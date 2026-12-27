import { buildStageOutputUrl, verseCastRendererUrl, type NdiRuntimeState, type StageConfig } from '@verse-cast/shared'
import type { DesktopDisplayInfo } from '../verse-cast-desktop'

export function stageOutputUrl(stage: StageConfig): string {
  const base = import.meta.env.DEV ? verseCastRendererUrl(window.location.hostname) : `${window.location.origin}/output/`
  return buildStageOutputUrl(base, stage.id, stage.output.transparent)
}

/** Écrans branchés où la sortie est projetée, en quelques mots ; vide s'il n'y en a pas. */
export function projectionLabel(stage: StageConfig, displays: DesktopDisplayInfo[]): string {
  const used = displays.filter((display) => stage.electron?.displayIds?.includes(display.id))
  return used.length > 1 ? `${used.length} écrans` : (used[0]?.label ?? '')
}

/** Sorties à remettre sur leurs derniers écrans : au moins un est branché et ne les montre plus. */
export const resumableStages = (stages: StageConfig[], displays: DesktopDisplayInfo[]): StageConfig[] =>
  stages.filter(({ electron }) => electron?.lastDisplayIds?.some((id) => !electron.displayIds?.includes(id) && displays.some((display) => display.id === id)))

export interface Reception {
  ok: boolean
  label: string
}

/** Constat en clair : cette sortie arrive-t-elle quelque part ? */
export function receptionOf(live: boolean, screens: number, ndi: NdiRuntimeState | null): Reception {
  if (!live) return { ok: true, label: 'Désactivée' }
  if (screens === 0 && !ndi?.running) return { ok: false, label: 'Aucun écran connecté' }
  const count = screens > 0 ? `${screens} écran${screens > 1 ? 's' : ''}` : ''
  return { ok: true, label: `Reçue : ${[count, ndi?.running ? 'NDI' : ''].filter(Boolean).join(' + ')}` }
}

const RESOLUTIONS = [
  { value: '1280x720', label: '1280 × 720', description: 'HD' },
  { value: '1920x1080', label: '1920 × 1080', description: 'Full HD' },
  { value: '2560x1440', label: '2560 × 1440', description: 'QHD' },
  { value: '3840x2160', label: '3840 × 2160', description: '4K' },
  { value: '1024x768', label: '1024 × 768', description: 'Projecteur 4:3' },
]

export function resolutionField({ output }: StageConfig) {
  const value = `${output.width}x${output.height}`
  const known = RESOLUTIONS.some((item) => item.value === value)
  return {
    value,
    options: known ? RESOLUTIONS : [{ value, label: value.replace('x', ' × '), description: 'Actuelle' }, ...RESOLUTIONS],
    toOutput: (next: string) => {
      const [width, height] = next.split('x').map(Number)
      return { output: { ...output, width: width!, height: height! } }
    },
  }
}
