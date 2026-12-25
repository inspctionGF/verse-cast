import type { ThemePreset } from '@verse-cast/shared'
import { useAppTheme } from '../../hooks/useAppTheme'
import type { useDeckSettings } from '../../hooks/useDeckSettings'
import { Combobox } from '../Combobox'
import { SegmentField } from '../design/fields'
import { Switch } from '../regie/Switch'
import { SettingGroup, SettingRow } from './layout'

const INTERFACE_THEMES = [
  { value: 'dark', label: 'Sombre' },
  { value: 'light', label: 'Clair' },
] as const

interface GeneralSectionProps {
  deck: ReturnType<typeof useDeckSettings>
  translations: Array<{ code: string; name: string }>
  themes: ThemePreset[]
  activeThemeId: string
  onThemeChange: (themeId: string) => void
}

export function GeneralSection({ deck, translations, themes, activeThemeId, onThemeChange }: GeneralSectionProps) {
  const { theme, setTheme } = useAppTheme()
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
        <SettingRow label="Interface de la régie" hint="Clair pour une salle éclairée">
          <SegmentField label="Interface de la régie" value={theme} options={INTERFACE_THEMES} onChange={setTheme} />
        </SettingRow>
      </SettingGroup>
    </>
  )
}
