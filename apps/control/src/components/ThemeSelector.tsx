import { Palette } from 'lucide-react'
import type { ThemePreset } from '@verse-cast/shared'
import { Combobox } from './Combobox'

interface ThemeSelectorProps {
  presets: ThemePreset[]
  activeThemeId: string
  onChange: (themeId: string) => void
}

export function ThemeSelector({ presets, activeThemeId, onChange }: ThemeSelectorProps) {
  return (
    <Combobox
      value={activeThemeId}
      onChange={onChange}
      ariaLabel="Thème visuel"
      fullWidth
      leadingIcon={<Palette className="h-3.5 w-3.5" strokeWidth={2} />}
      options={presets.map((preset) => ({
        value: preset.id,
        label: preset.name,
      }))}
    />
  )
}
