import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'

const PREFIX = 'verse-cast:session:'

/** État conservé le temps de la session : il survit à un passage par Design ou Préférences. */
export function useSessionState<T>(key: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = sessionStorage.getItem(PREFIX + key)
      return raw === null ? initial : (JSON.parse(raw) as T)
    } catch {
      return initial
    }
  })

  useEffect(() => {
    try {
      sessionStorage.setItem(PREFIX + key, JSON.stringify(value))
    } catch {
      /* stockage indisponible */
    }
  }, [key, value])

  return [value, setValue]
}
