import { useEffect, useState } from 'react'

/** Retourne la classe CSS `vc-shake` pendant ~480 ms après chaque changement de `trigger`. */
export function useShakeClass(trigger: number | undefined): string {
  const [active, setActive] = useState(false)

  useEffect(() => {
    if (trigger === undefined) return
    setActive(true)
    const timeout = window.setTimeout(() => setActive(false), 480)
    return () => window.clearTimeout(timeout)
  }, [trigger])

  return active ? 'vc-shake' : ''
}
