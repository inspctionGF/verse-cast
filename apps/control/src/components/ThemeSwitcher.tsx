import { Moon, Sun } from 'lucide-react'
import { useAppTheme } from '../hooks/useAppTheme'
import { Tooltip } from './Tooltip'

export function ThemeSwitcher() {
  const { theme, toggleTheme } = useAppTheme()
  const isDark = theme === 'dark'

  return (
    <Tooltip label={isDark ? 'Passer au thème clair' : 'Passer au thème sombre'}>
      <button
        type="button"
        className="vc-btn vc-btn-toolbar vc-btn-ghost vc-btn-icon vc-theme-switch"
        onClick={toggleTheme}
        aria-label={isDark ? 'Passer au thème clair' : 'Passer au thème sombre'}
      >
        {isDark ? (
          <Sun className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
        ) : (
          <Moon className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
        )}
      </button>
    </Tooltip>
  )
}
