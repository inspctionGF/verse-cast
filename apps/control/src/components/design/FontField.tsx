import { useMemo, useState } from 'react'
import {
  extractInstalledFontName,
  FONT_PRESET_OPTIONS,
  formatInstalledFontFamily,
  type FontPresetId,
  type ThemeConfig,
} from '@verse-cast/shared'
import { useGoogleFonts } from '../../hooks/useGoogleFonts'
import { Combobox } from '../Combobox'

const OTHER = 'autre:'

interface FontFieldProps {
  theme: ThemeConfig
  onChange: (patch: Pick<ThemeConfig, 'fontFamily' | 'fontPreset'>) => void
}

export function FontField({ theme, onChange }: FontFieldProps) {
  const { fonts, loading } = useGoogleFonts()
  const [typing, setTyping] = useState(false)
  const preset = theme.fontPreset ?? 'dm-sans'
  const family = preset === 'custom' ? extractInstalledFontName(theme.fontFamily) : null

  const options = useMemo(() => {
    const builtin = FONT_PRESET_OPTIONS.filter((item) => item.id !== 'custom')
    return [
      ...builtin.map((item) => ({ value: `preset:${item.id}`, label: item.label, description: 'Intégrée' })),
      { value: OTHER, label: 'Police de cet ordinateur…', description: 'Saisir son nom' },
      ...(family && !fonts.includes(family) ? [{ value: `font:${family}`, label: family, description: 'Installée' }] : []),
      ...fonts.map((name) => ({ value: `font:${name}`, label: name, description: 'Google Fonts' })),
    ]
  }, [fonts, family])

  const setFamily = (name: string) => {
    if (name.trim()) onChange({ fontPreset: 'custom', fontFamily: formatInstalledFontFamily(name) })
  }

  return (
    <>
      <Combobox
        fullWidth
        searchable
        searchPlaceholder={loading ? 'Chargement du catalogue…' : 'Rechercher une police…'}
        ariaLabel="Police"
        value={preset === 'custom' ? `font:${family ?? ''}` : `preset:${preset}`}
        options={options}
        onChange={(value) => {
          setTyping(value === OTHER)
          if (value.startsWith('font:')) setFamily(value.slice(5))
          const next = FONT_PRESET_OPTIONS.find((item) => `preset:${item.id}` === value)
          if (next) onChange({ fontPreset: next.id as FontPresetId, fontFamily: next.family })
        }}
      />
      {typing ? (
        <div className="rg-field">
          <input
            autoFocus
            defaultValue={family ?? ''}
            placeholder="Nom exact de la police, puis Entrée"
            aria-label="Nom de la police installée"
            onBlur={(event) => setFamily(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur()
            }}
          />
        </div>
      ) : null}
    </>
  )
}
