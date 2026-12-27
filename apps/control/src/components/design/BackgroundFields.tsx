import { useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import {
  BACKGROUND_IMAGE_FIT_OPTIONS,
  getActiveBackgroundVariant,
  updateActiveVariantField,
  type BackgroundVariant,
  type ThemeConfig,
} from '@verse-cast/shared'
import { Combobox } from '../Combobox'
import { MediaThumb } from '../MediaThumb'
import { ImageAdjustFields } from './ImageAdjustFields'
import { ImageBlurFields } from './ImageBlurFields'
import { ColorField, SegmentField, SliderField } from './fields'
import { useDialogs } from '../dialogs/DialogsProvider'

const MODES = [
  { value: 'color', label: 'Couleur' },
  { value: 'gradient', label: 'Dégradé' },
  { value: 'image', label: 'Média' },
] as const

type Mode = (typeof MODES)[number]['value']

const GRADIENT = /^linear-gradient\(\s*(-?\d+(?:\.\d+)?)deg\s*,\s*(#[\da-f]{3,8})(?:\s+\d+%)?\s*,\s*(#[\da-f]{3,8})(?:\s+\d+%)?\s*\)$/i

function readGradient(css: string | null | undefined, color: string) {
  const match = GRADIENT.exec(css ?? '')
  return match
    ? { angle: Number(match[1]), from: match[2]!, to: match[3]!, custom: false }
    : { angle: 160, from: color, to: '#1f3a5f', custom: Boolean(css) }
}

interface BackgroundFieldsProps {
  theme: ThemeConfig
  onChange: (theme: ThemeConfig, burst?: string) => void
}

export function BackgroundFields({ theme, onChange }: BackgroundFieldsProps) {
  const background = getActiveBackgroundVariant(theme)
  const [picked, setPicked] = useState<Mode | null>(null)
  const { pickImage } = useDialogs()
  const current: Mode = background.backgroundImage ? 'image' : background.backgroundGradient ? 'gradient' : 'color'
  // « Image » reste ouvert le temps de choisir un fichier.
  const mode = picked === 'image' && current !== 'image' ? 'image' : current
  const gradient = readGradient(background.backgroundGradient, background.backgroundColor)

  const set = (patch: Partial<BackgroundVariant>, burst?: string) => {
    const next = (Object.keys(patch) as Array<keyof BackgroundVariant>).reduce(
      (result, field) => updateActiveVariantField(result, field, patch[field] as never),
      theme,
    )
    onChange(next, burst)
  }
  const setGradient = (patch: Partial<typeof gradient>) => {
    const { angle, from, to } = { ...gradient, ...patch }
    set({ backgroundGradient: `linear-gradient(${angle}deg, ${from} 0%, ${to} 100%)` }, 'gradient')
  }

  function pickMode(next: Mode) {
    setPicked(next)
    if (next === 'color') set({ backgroundGradient: null, backgroundImage: null })
    if (next === 'gradient') {
      set({
        backgroundImage: null,
        backgroundGradient: `linear-gradient(${gradient.angle}deg, ${gradient.from} 0%, ${gradient.to} 100%)`,
      })
    }
  }

  async function chooseImage() {
    const url = await pickImage()
    if (url) set({ backgroundImage: url })
  }

  return (
    <>
      <SegmentField label="Type de fond" value={mode} options={MODES} onChange={pickMode} />

      {mode === 'color' ? (
        <ColorField label="Couleur" value={background.backgroundColor} onChange={(backgroundColor) => set({ backgroundColor }, 'backgroundColor')} />
      ) : null}

      {mode === 'gradient' ? (
        <>
          {gradient.custom ? <p className="rg-hint">Dégradé CSS personnalisé : le modifier ici le remplace.</p> : null}
          <ColorField label="Départ" value={gradient.from} onChange={(from) => setGradient({ from })} />
          <ColorField label="Arrivée" value={gradient.to} onChange={(to) => setGradient({ to })} />
          <SliderField label="Direction" value={gradient.angle} min={0} max={360} step={5} unit="°" onChange={(angle) => setGradient({ angle })} />
        </>
      ) : null}

      {mode === 'image' ? (
        <>
          {background.backgroundImage ? (
            <MediaThumb className="rg-design-image" url={background.backgroundImage} />
          ) : null}
          <div className="rg-design-row">
            <button type="button" className="rg-btn" onClick={() => void chooseImage()}>
              <ImagePlus className="rg-icon-sm" aria-hidden="true" />
              {background.backgroundImage ? 'Remplacer' : 'Choisir un média'}
            </button>
            {background.backgroundImage ? (
              <button type="button" className="rg-btn rg-btn-quiet" onClick={() => pickMode('color')}>
                <Trash2 className="rg-icon-sm" aria-hidden="true" />
                Retirer
              </button>
            ) : null}
          </div>
          {background.backgroundImage ? (
            <>
              <div className="rg-form-row">
                <span>Ajustement</span>
                <Combobox
                  fullWidth
                  ariaLabel="Ajustement de l'image"
                  value={background.backgroundImageFit ?? 'cover'}
                  options={BACKGROUND_IMAGE_FIT_OPTIONS.map((item) => ({ value: item.id, label: item.label }))}
                  onChange={(value) => set({ backgroundImageFit: value as BackgroundVariant['backgroundImageFit'] })}
                />
              </div>
              <SliderField label="Opacité" value={background.backgroundImageOpacity ?? 1} min={0} max={1} step={0.05} unit="%" onChange={(backgroundImageOpacity) => set({ backgroundImageOpacity }, 'imageOpacity')} />
              <ImageBlurFields url={background.backgroundImage} blur={background.backgroundImageBlur} onChange={(backgroundImageBlur, burst) => set({ backgroundImageBlur }, burst)} />
              <ImageAdjustFields adjust={background.backgroundImageAdjust} onChange={(backgroundImageAdjust, burst) => set({ backgroundImageAdjust }, burst)} />
              <ColorField label="Couleur dessous" value={background.backgroundColor} onChange={(backgroundColor) => set({ backgroundColor }, 'backgroundColor')} />
            </>
          ) : null}
        </>
      ) : null}
    </>
  )
}
