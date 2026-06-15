import { useCallback, useEffect, useState } from 'react'
import { COMPANION_SESSION_STORAGE_KEY } from '@verse-cast/shared'
import { fetchCompanionStatus, loginCompanion, logoutCompanion } from '../lib/companion-api'

interface StoredSession {
  token: string
  expiresAt: string
}

function readStoredSession(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(COMPANION_SESSION_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredSession
    if (!parsed.token || !parsed.expiresAt) return null
    if (new Date(parsed.expiresAt).getTime() <= Date.now()) {
      sessionStorage.removeItem(COMPANION_SESSION_STORAGE_KEY)
      return null
    }
    return parsed
  } catch {
    return null
  }
}

function writeStoredSession(session: StoredSession): void {
  sessionStorage.setItem(COMPANION_SESSION_STORAGE_KEY, JSON.stringify(session))
}

export function useCompanionAuth() {
  const [token, setToken] = useState<string | null>(() => readStoredSession()?.token ?? null)
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [statusError, setStatusError] = useState<string | null>(null)

  const refreshStatus = useCallback(async () => {
    const status = await fetchCompanionStatus()
    setEnabled(status.enabled)
    setStatusError(null)
    return status
  }, [])

  useEffect(() => {
    void refreshStatus()
      .catch((err) => {
        setEnabled(false)
        setStatusError(err instanceof Error ? err.message : 'Impossible de joindre le serveur.')
      })
      .finally(() => setLoading(false))
  }, [refreshStatus])

  const login = useCallback(async (pin: string) => {
    setError(null)
    try {
      const result = await loginCompanion(pin)
      writeStoredSession({ token: result.token, expiresAt: result.expiresAt })
      setToken(result.token)
      setEnabled(true)
      return true
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connexion impossible.')
      return false
    }
  }, [])

  const logout = useCallback(async () => {
    if (token) {
      await logoutCompanion(token).catch(() => undefined)
    }
    sessionStorage.removeItem(COMPANION_SESSION_STORAGE_KEY)
    setToken(null)
    setError(null)
  }, [token])

  const clearError = useCallback(() => setError(null), [])

  return {
    token,
    enabled,
    loading,
    error,
    statusError,
    authenticated: Boolean(token),
    login,
    logout,
    refreshStatus,
    clearError,
  }
}
