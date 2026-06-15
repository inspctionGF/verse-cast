interface ToastProps {
  message: string
  tone?: 'success' | 'error' | 'info'
}

export function Toast({ message, tone = 'info' }: ToastProps) {
  if (!message) return null

  return (
    <div className={`vc-toast vc-toast-${tone}`} role="status" aria-live="polite">
      {message}
    </div>
  )
}

export type ThemeSyncStatus = 'saved' | 'dirty' | 'syncing' | 'saving' | 'error'

export function themeSyncStatusLabel(status: ThemeSyncStatus): string {
  switch (status) {
    case 'saved':
      return 'Synchronisé'
    case 'dirty':
      return 'Modifications sauvegardées'
    case 'syncing':
      return 'Synchronisation…'
    case 'saving':
      return 'Enregistrement…'
    case 'error':
      return 'Erreur de synchronisation'
    default:
      return ''
  }
}
