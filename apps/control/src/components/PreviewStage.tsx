import type { DisplayState } from '@verse-cast/shared'
import { VerseOverlay } from './VerseOverlay'

export interface PreviewStageProps {
  state: DisplayState
  loading?: boolean
  forceTransparent?: boolean
  shellClassName?: string
  stageClassName?: string
  large?: boolean
}

export function PreviewStage({
  state,
  loading = false,
  forceTransparent = false,
  shellClassName = '',
  stageClassName = '',
  large = false,
}: PreviewStageProps) {
  const transparent =
    forceTransparent || Boolean(state.theme?.outputTransparent)

  return (
    <div
      className={`vc-preview-stage-shell${large ? ' vc-preview-stage-shell-large' : ''}${
        shellClassName ? ` ${shellClassName}` : ''
      }`}
    >
      <div
        className={`vc-preview-stage${large ? ' vc-preview-stage-large monitor-stage' : ''}${
          stageClassName ? ` ${stageClassName}` : ''
        }${transparent ? ' vc-preview-stage-transparent' : ''}`}
      >
        {loading ? (
          <p className="vc-preview-pending-loading">Chargement du verset en attente…</p>
        ) : (
          <VerseOverlay state={state} compact forceTransparent={forceTransparent} />
        )}
      </div>
    </div>
  )
}
