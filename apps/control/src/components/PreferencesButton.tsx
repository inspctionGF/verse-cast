import { Settings2 } from 'lucide-react'
import type { PreferencesSection } from './preferences/types'
import { Tooltip } from './Tooltip'

interface PreferencesButtonProps {
  onClick: (section?: PreferencesSection) => void
  active?: boolean
}

export function PreferencesButton({ onClick, active }: PreferencesButtonProps) {
  return (
    <Tooltip label="Préférences (Ctrl+,)">
      <button
        type="button"
        onClick={() => onClick('general')}
        className={`vc-btn vc-btn-ghost vc-deck-settings-trigger${active ? ' vc-deck-settings-trigger-open' : ''}`}
        aria-haspopup="dialog"
        aria-label="Préférences"
      >
        <Settings2 className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
        <span className="vc-deck-settings-trigger-label">Préférences</span>
      </button>
    </Tooltip>
  )
}
