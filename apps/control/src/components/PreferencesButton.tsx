import { Settings2 } from 'lucide-react'
import { Tooltip } from './Tooltip'

interface PreferencesButtonProps {
  onClick: () => void
}

export function PreferencesButton({ onClick }: PreferencesButtonProps) {
  return (
    <Tooltip label="Préférences (Ctrl+,)">
      <button
        type="button"
        onClick={onClick}
        className="vc-btn vc-btn-ghost vc-deck-settings-trigger"
        aria-label="Préférences"
      >
        <Settings2 className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
        <span className="vc-deck-settings-trigger-label">Préférences</span>
      </button>
    </Tooltip>
  )
}
