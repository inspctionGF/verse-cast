interface SwitchProps {
  checked: boolean
  label: string
  disabled?: boolean
  /** `program` : l'interrupteur commande ce qui part à l'antenne. */
  tone?: 'neutral' | 'program'
  onChange: (checked: boolean) => void
}

export function Switch({ checked, label, disabled = false, tone = 'neutral', onChange }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      className="rg-switch"
      data-tone={tone}
      aria-checked={checked}
      aria-label={label}
      data-tip={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    />
  )
}
