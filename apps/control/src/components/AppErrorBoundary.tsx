import { Component, type ErrorInfo, type ReactNode } from 'react'

interface AppErrorBoundaryProps {
  children: ReactNode
}

interface AppErrorBoundaryState {
  error: Error | null
}

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('VerseCast — erreur interface', error, info.componentStack)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="vc-app-error">
          <h1 className="vc-app-error-title">Une erreur a interrompu l&apos;interface</h1>
          <p className="vc-app-error-copy">
            Rechargez l&apos;application. Si le problème persiste après une modification dans le
            designer, réessayez sans fermer immédiatement après l&apos;enregistrement.
          </p>
          <button
            type="button"
            className="vc-btn vc-btn-primary"
            onClick={() => window.location.assign('/')}
          >
            Recharger le deck
          </button>
        </div>
      )
    }

    return this.props.children
  }
}
