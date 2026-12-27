import { useCallback, useEffect, useState } from 'react'
import type { DesktopQuitChoice } from '../verse-cast-desktop'

export function useDesktopQuitDialog() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const bridge = window.verseCastDesktop
    if (!bridge?.onQuitDialogRequest) return

    return bridge.onQuitDialogRequest(() => {
      setOpen(true)
    })
  }, [])

  const respond = useCallback((choice: DesktopQuitChoice) => {
    setOpen(false)
    void window.verseCastDesktop?.respondQuitDialog(choice)
  }, [])

  return { open, respond }
}
