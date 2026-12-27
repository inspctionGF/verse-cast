import { useState } from 'react'
import type { ThemePreset } from '@verse-cast/shared'
import { useAppTheme } from '../../hooks/useAppTheme'
import type { useDeckSettings } from '../../hooks/useDeckSettings'
import { setTooltipsEnabled, tooltipsEnabled } from '../../lib/tooltips'
import { UI_THEMES } from '../../lib/uiThemes'
import { Combobox } from '../Combobox'
import { SegmentField } from '../design/fields'
import { Switch } from '../regie/Switch'
import { BackgroundGroup } from './BackgroundGroup'
import { SettingGroup, SettingRow } from './layout'

const INTERFACE_THEMES = [
  { value: 'dark', label: 'Sombre' },
  { value: 'light', label: 'Clair' },
  { value: 'system', label: 'Ordinateur' },
] as const

interface GeneralSectionProps {
  deck: ReturnType<typeof useDeckSettings>
  translations: Array<{ code: string; name: string }>
  themes: ThemePreset[]
  activeThemeId: string
  onThemeChange: (themeId: string) => void
}

export function GeneralSection({ deck, translations, themes, activeThemeId, onThemeChange }: GeneralSectionProps) {
  const { theme, choice, setTheme, preset: currentPreset, setPreset } = useAppTheme()
  const [tips, setTips] = useState(tooltipsEnabled)
  const options = translations.map((item) => ({ value: item.code, label: `${item.code}, ${item.name}` }))

  return (
    <>
      <SettingGroup title="Versets">
        <SettingRow label="Traduction" hint="Pour la recherche, la grille et la projection">
          <Combobox value={deck.translation} options={options} ariaLabel="Traduction" onChange={deck.setTranslation} />
        </SettingRow>
        <SettingRow label="Deux langues" hint="Affiche aussi le verset dans une seconde traduction">
          <Switch checked={deck.dualMode} label="Afficher deux langues" onChange={deck.setDualMode} />
        </SettingRow>
        {deck.dualMode ? (
          <SettingRow label="Seconde traduction">
            <Combobox
              value={deck.secondaryTranslation}
              options={options.filter((item) => item.value !== deck.translation)}
              ariaLabel="Seconde traduction"
              onChange={deck.setSecondaryTranslation}
            />
          </SettingRow>
        ) : null}
        <SettingRow label="Chercher dans toutes les traductions" hint="Sinon, seulement dans la traduction choisie ci-dessus">
          <Switch checked={deck.searchAllTranslations} label="Chercher dans toutes les traductions" onChange={deck.setSearchAllTranslations} />
        </SettingRow>
      </SettingGroup>
      <SettingGroup title="Apparence">
        <SettingRow label="Thème projeté" hint="Chaque sortie peut avoir le sien, dans l’espace Sorties">
          <Combobox
            value={activeThemeId}
            options={themes.map((item) => ({ value: item.id, label: item.name }))}
            ariaLabel="Thème projeté"
            onChange={onThemeChange}
          />
        </SettingRow>
        <SettingRow label="Interface de la régie" hint="Clair pour une salle éclairée ; Ordinateur suit le réglage du système">
          <SegmentField label="Interface de la régie" value={choice} options={INTERFACE_THEMES} onChange={setTheme} />
        </SettingRow>
        <SettingRow label="Palette de l'interface" hint="Chaque palette a sa version sombre et sa version claire">
          <div className="pf-palettes" role="radiogroup" aria-label="Palette de l'interface">
            {UI_THEMES.map((preset) => {
              const swatch = preset[theme]
              const active = preset.id === currentPreset
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`pf-palette${active ? ' pf-palette-active' : ''}`}
                  data-tip={preset.detail}
                  onClick={() => setPreset(preset.id)}
                >
                  <span className="pf-palette-chip" style={{ background: swatch.bg }} aria-hidden="true">
                    <span className="pf-palette-pane" style={{ background: swatch.surface }}>
                      <span className="pf-palette-ink" style={{ background: swatch.ink }} />
                    </span>
                    <span className="pf-palette-accent" style={{ background: swatch.accent }} />
                  </span>
                  <span className="pf-palette-name">{preset.name}</span>
                </button>
              )
            })}
          </div>
        </SettingRow>
        <SettingRow label="Infobulles" hint="Explication affichée quand la souris passe sur un bouton">
          <Switch
            checked={tips}
            label="Infobulles"
            onChange={(next) => {
              setTips(next)
              setTooltipsEnabled(next)
            }}
          />
        </SettingRow>
      </SettingGroup>
      <BackgroundGroup />
    </>
  )
}
