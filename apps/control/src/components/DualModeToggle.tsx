import { Layers } from 'lucide-react'
import { Combobox } from './Combobox'

interface DualModeToggleProps {
  enabled: boolean
  secondaryTranslation: string
  translations: Array<{ code: string; name: string }>
  onToggle: (enabled: boolean) => void
  onSecondaryChange: (code: string) => void
}

export function DualModeToggle({
  enabled,
  secondaryTranslation,
  translations,
  onToggle,
  onSecondaryChange,
}: DualModeToggleProps) {
  return (
    <div className="vc-deck-settings-bilingual">
      <label className="vc-deck-settings-switch-row">
        <span className="vc-deck-settings-switch-copy">
          <Layers className="h-3.5 w-3.5 shrink-0 text-[var(--vc-accent)]" strokeWidth={2} />
          <span>Affichage bilingue</span>
        </span>
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => onToggle(event.target.checked)}
          className="vc-switch-input"
        />
        <span className="vc-switch-track" aria-hidden="true" />
      </label>

      {enabled ? (
        <Combobox
          value={secondaryTranslation}
          onChange={onSecondaryChange}
          ariaLabel="Deuxième traduction"
          fullWidth
          leadingIcon={<Layers className="h-3.5 w-3.5" strokeWidth={2} />}
          options={translations.map((item) => ({
            value: item.code,
            label: `2e langue : ${item.code}`,
            description: item.name,
          }))}
        />
      ) : null}
    </div>
  )
}
