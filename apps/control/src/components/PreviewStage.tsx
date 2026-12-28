import { useLayoutEffect, useRef, useState } from 'react'
import type { DisplayState } from '@verse-cast/shared'
import { useStepHighlight, type StepTone } from '../hooks/useStepHighlight'
import { PreviewVideoContext } from './CanvasLayer'
import { VerseOverlay } from './VerseOverlay'

const STAGE_WIDTH = 1920
const STAGE_HEIGHT = 1080

export interface PreviewStageProps {
  state: DisplayState
  loading?: boolean
  forceTransparent?: boolean
  shellClassName?: string
  stageClassName?: string
  large?: boolean
  /** Montre la première image des vidéos sans les lire ni les télécharger : pour un téléphone. */
  still?: boolean
  /** Colore les lignes en cours quand une autre sortie avance plus vite. Un seul moniteur par couleur. */
  tracking?: StepTone
}

export function PreviewStage({
  state,
  loading = false,
  forceTransparent = false,
  shellClassName = '',
  stageClassName = '',
  large = false,
  still = false,
  tracking,
}: PreviewStageProps) {
  const transparent =
    forceTransparent || Boolean(state.theme?.outputTransparent)

  const stageRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)
  useStepHighlight(stageRef, state, tracking)

  useLayoutEffect(() => {
    const element = stageRef.current
    if (!element) return

    const measure = () => {
      const { width } = element.getBoundingClientRect()
      if (width > 0) {
        setScale(width / STAGE_WIDTH)
      }
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      className={`vc-preview-stage-shell${large ? ' vc-preview-stage-shell-large' : ''}${
        shellClassName ? ` ${shellClassName}` : ''
      }`}
    >
      <div
        ref={stageRef}
        className={`vc-preview-stage${large ? ' vc-preview-stage-large monitor-stage' : ''}${
          stageClassName ? ` ${stageClassName}` : ''
        }${transparent ? ' vc-preview-stage-transparent' : ''}`}
      >
        {loading ? (
          <p className="vc-preview-pending-loading">Chargement…</p>
        ) : (
          <div
            className="vc-preview-stage-scaler"
            style={{
              width: STAGE_WIDTH,
              height: STAGE_HEIGHT,
              transform: `scale(${scale})`,
              visibility: scale > 0 ? 'visible' : 'hidden',
            }}
          >
            <PreviewVideoContext.Provider value={still ? 'still' : 'shared'}>
              <VerseOverlay state={state} forceTransparent={forceTransparent} />
            </PreviewVideoContext.Provider>
          </div>
        )}
      </div>
    </div>
  )
}
