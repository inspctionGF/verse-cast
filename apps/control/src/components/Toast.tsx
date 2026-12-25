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
