import { useCallback, useEffect, useState } from 'react'

export function useDesktopQuitDialog() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const bridge = window.verseCastDesktop
    if (!bridge?.onQuitDialogRequest) return

    return bridge.onQuitDialogRequest(() => {
      setOpen(true)
    })
  }, [])

  const respond = useCallback((confirmed: boolean) => {
    setOpen(false)
    void window.verseCastDesktop?.respondQuitDialog(confirmed)
  }, [])

  return { open, respond }
}
