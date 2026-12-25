interface InlineTextProps {
  value: string
  label: string
  mono?: boolean
  onSave: (value: string) => void
}

export function InlineText({ value, label, mono = false, onSave }: InlineTextProps) {
  return (
    <input
      key={value}
      type="text"
      className="rg-inline-input"
      data-mono={mono || undefined}
      defaultValue={value}
      maxLength={60}
      aria-label={label}
      onBlur={(event) => {
        const next = event.target.value.trim()
        if (next && next !== value) onSave(next)
        else event.target.value = value
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') event.currentTarget.value = value
        if (event.key === 'Enter' || event.key === 'Escape') {
          event.preventDefault()
          event.currentTarget.blur()
        }
      }}
    />
  )
}
