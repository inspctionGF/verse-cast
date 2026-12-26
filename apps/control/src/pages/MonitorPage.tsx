import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Maximize, Minimize, Moon, Sun, WifiOff } from 'lucide-react'
import { DEFAULT_STAGE_ID, type VersePayload } from '@verse-cast/shared'
import { Combobox } from '../components/Combobox'
import { MonitorIdleClock, MonitorRail } from '../components/monitor/MonitorRail'
import { MonitorText } from '../components/monitor/MonitorText'
import { useAppTheme } from '../hooks/useAppTheme'
import { useDisplayState } from '../hooks/useDisplayState'
import { useFullscreen } from '../hooks/useFullscreen'

const CONTROLS_MS = 3500

/** Les commandes n'apparaissent qu'au mouvement : pendant la prédication, il ne reste que le texte. */
function useControlsVisible(): boolean {
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    let timer = 0
    const wake = () => {
      setVisible(true)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setVisible(false), CONTROLS_MS)
    }
    wake()
    const events = ['pointermove', 'pointerdown', 'keydown'] as const
    events.forEach((name) => window.addEventListener(name, wake))
    return () => {
      window.clearTimeout(timer)
      events.forEach((name) => window.removeEventListener(name, wake))
    }
  }, [])
  return visible
}

function headingOf([verse]: VersePayload[]): { title: string; detail: string } {
  if (!verse) return { title: '', detail: '' }
  const { song } = verse
  if (!song) return { title: verse.reference, detail: verse.translationCode }
  const total = song.credits?.total
  return {
    title: verse.reference,
    detail: [song.credits?.section, total ? `${song.slide + 1} sur ${total}` : ''].filter(Boolean).join(', '),
  }
}

export function MonitorPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const stageId = searchParams.get('stage') ?? DEFAULT_STAGE_ID
  const { state, connected, registry, timer, queue } = useDisplayState('monitor', { monitorStageId: stageId })
  const controls = useControlsVisible()
  const fullscreen = useFullscreen()
  const { theme, toggleTheme } = useAppTheme()
  const themeLabel = theme === 'dark' ? 'Fond clair' : 'Fond sombre'

  // L'écran noir cache le texte à la salle, pas à celui qui le lit : on garde le dernier affiché.
  const [kept, setKept] = useState<{ stageId: string; verses: VersePayload[] }>({ stageId, verses: [] })
  const shown = state.mode === 'verse' ? state.verses : []
  if (state.mode !== 'black' && (kept.verses !== shown && (kept.verses.length > 0 || shown.length > 0) || kept.stageId !== stageId)) {
    setKept({ stageId, verses: shown })
  }

  const black = state.mode === 'black' || Boolean(state.publicBlack)
  const verses = state.mode === 'black' && kept.stageId === stageId ? kept.verses : shown
  const live = verses.length > 0 && !black
  const { title, detail } = headingOf(verses)
  // Dans un chant, la suite des paroles ; puis le déroulé.
  const following = verses[0]?.song?.next
  const upcoming = [...(following ? [following] : []), ...queue.map((item) => item.reference)].slice(0, 3)
  const stages = registry?.stages ?? []

  return (
    <main className="pm" data-tally={live ? 'program' : black ? 'black' : 'idle'} data-controls={controls || undefined}>
      <header className="pm-head">
        <span className="pm-tally" role="status">
          {live ? 'À l’antenne' : black ? 'Écran noir : la salle ne voit rien' : 'Rien à l’antenne'}
        </span>
        {title ? <h1>{title}</h1> : null}
        {detail ? <span className="pm-detail">{detail}</span> : null}
        <div className="pm-controls">
          {stages.length > 1 ? (
            <Combobox
              value={stageId}
              ariaLabel="Sortie suivie par ce pupitre"
              options={stages.map((stage) => ({ value: stage.id, label: stage.name }))}
              onChange={(next) => {
                const params = new URLSearchParams(searchParams)
                params.set('stage', next)
                setSearchParams(params, { replace: true })
              }}
            />
          ) : null}
          <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label={themeLabel} data-tip={themeLabel} onClick={toggleTheme}>
            {theme === 'dark' ? <Sun className="rg-icon" /> : <Moon className="rg-icon" />}
          </button>
          {fullscreen.supported ? (
            <button
              type="button"
              className="rg-btn rg-btn-icon rg-btn-quiet"
              aria-label={fullscreen.active ? 'Quitter le plein écran' : 'Plein écran'}
              data-tip={fullscreen.active ? 'Quitter le plein écran' : 'Plein écran'}
              onClick={() => void fullscreen.toggle()}
            >
              {fullscreen.active ? <Minimize className="rg-icon" /> : <Maximize className="rg-icon" />}
            </button>
          ) : null}
        </div>
      </header>

      {connected ? null : (
        <p className="pm-offline" role="alert">
          <WifiOff aria-hidden="true" />
          Connexion perdue. Le texte affiché n’est plus à jour, reconnexion en cours.
        </p>
      )}

      {verses.length > 0 ? <MonitorText verses={verses} /> : <MonitorIdleClock timer={timer} />}
      <MonitorRail timer={timer} upcoming={upcoming} />
    </main>
  )
}
