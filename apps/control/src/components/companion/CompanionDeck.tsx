import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, ChevronLeft, ChevronRight, ChevronsRight, ListOrdered, ListPlus, LogOut, Maximize, Minimize, Music, Radio, Send, Square, X } from 'lucide-react'
import {
  createEmptyDisplayState,
  DEFAULT_STAGE_ID,
  formatTimer,
  songLimitsOf,
  timerRemaining,
  type DisplayState,
  type SongCue,
  type TimerState,
} from '@verse-cast/shared'
import { useCompanionRemote, type CompanionItem } from '../../hooks/useCompanionRemote'
import { useDeckSettings } from '../../hooks/useDeckSettings'
import { useDisplayState } from '../../hooks/useDisplayState'
import { useFullscreen } from '../../hooks/useFullscreen'
import { useServerNow } from '../../hooks/useServerNow'
import { useSessionState } from '../../hooks/useSessionState'
import { useWakeLock } from '../../hooks/useWakeLock'
import { addAllToQueue, loadAgendaIntoQueue, removeFromQueue } from '../../lib/api'
import { companionNextInQueue, companionReset, companionToggleBlack } from '../../lib/companion-api'
import { companionHaptic } from '../../lib/companion-verse-utils'
import { PreviewStage } from '../PreviewStage'
import { CompanionBible } from './CompanionBible'
import { CompanionLanguages, type Languages } from './CompanionLanguages'
import { CompanionQueue } from './CompanionQueue'
import { CompanionSongs, CompanionSongSlides } from './CompanionSongs'

const TABS = [
  { id: 'live', label: 'Antenne', icon: Radio },
  { id: 'bible', label: 'Bible', icon: BookOpen },
  { id: 'songs', label: 'Chants', icon: Music },
  { id: 'queue', label: 'Déroulé', icon: ListOrdered },
] as const

type Tab = (typeof TABS)[number]['id']

const NOTICE_MS = 2500

function DeckTimer({ timer }: { timer: TimerState | null }) {
  const run = timer?.run ?? null
  const now = useServerNow(timer, Boolean(run?.endsAt))
  if (!run) return null
  const remaining = timerRemaining(run, now)
  return (
    <span className="cp-timer" role="timer" aria-label={run.label} data-late={remaining <= -1000 || undefined}>
      {formatTimer(remaining)}
    </span>
  )
}

/** Ce qui est à l'antenne, sous la forme d'un choix : on repart de là pour avancer ou changer de version. */
function itemFromLive({ mode, layout, verses }: DisplayState): CompanionItem | null {
  const [first, second] = verses
  if (mode !== 'verse' || !first) return null
  const dual = layout === 'dual'
  if (first.card) return { reference: first.reference, translation: '', dual: false, card: first.card }
  if (first.song) return { reference: first.reference, translation: '', dual, song: { id: first.song.id, slide: first.song.slide } }
  return { reference: first.reference, translation: first.translationCode, dual, secondaryTranslation: dual ? second?.translationCode : undefined }
}

/** Un opérateur complet dans un téléphone : tout chercher, tout préparer, tout projeter. */
export function CompanionDeck({ token, onLogout }: { token: string; onLogout: () => void }) {
  const { connected, queue, history, registry, stageStates, timer } = useDisplayState('companion')
  const deck = useDeckSettings()
  const [tab, setTab] = useSessionState<Tab>('companion-tab', 'live')
  // Un onglet se charge à sa première ouverture, puis garde sa place.
  const [visited, setVisited] = useState<readonly Tab[]>([tab])
  if (!visited.includes(tab)) setVisited([...visited, tab])
  const [direct, setDirect] = useSessionState('companion-direct', false)
  const [songDual, setSongDual] = useSessionState('companion-song-dual', true)
  const [acting, setActing] = useState(false)
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null)
  const noticeTimer = useRef(0)
  const { active: fullscreenActive, toggle: toggleFullscreen, supported: fullscreenSupported } = useFullscreen()
  useWakeLock(true)

  useEffect(() => () => window.clearTimeout(noticeTimer.current), [])
  const notify = useCallback((text: string, error = false) => {
    window.clearTimeout(noticeTimer.current)
    setNotice({ text, error })
    if (!error) noticeTimer.current = window.setTimeout(() => setNotice(null), NOTICE_MS)
  }, [])
  const changeFullscreen = useCallback(async () => {
    if (!(await toggleFullscreen())) notify('Plein écran indisponible sur cet appareil.', true)
  }, [notify, toggleFullscreen])
  const showError = useCallback((text: string | null) => (text ? notify(text, true) : setNotice(null)), [notify])

  const onSent = useCallback(async ({ queueId }: CompanionItem) => {
    if (queueId) await removeFromQueue(queueId, true)
  }, [])
  const remote = useCompanionRemote({ token, direct, onError: showError, onSent })
  const { prepared } = remote

  const stageId = registry?.liveStageIds[0] ?? DEFAULT_STAGE_ID
  const stage = registry?.stages.find((item) => item.id === stageId)
  const liveState = stageStates[stageId]
  const live = useMemo(() => liveState ?? createEmptyDisplayState(), [liveState])
  const picture = useMemo(() => <PreviewStage state={live} still />, [live])
  const black = live.mode === 'black'
  const liveItem = itemFromLive(live)
  const base = prepared?.item ?? liveItem
  const openSong = prepared?.item.song ?? liveItem?.song
  const busy = acting || remote.busy || !connected

  const languages: Languages = { translation: deck.translation, dual: deck.dualMode, secondary: deck.secondaryTranslation }
  const toItem = (reference: string, chosen = languages): CompanionItem => ({
    reference,
    translation: chosen.translation,
    dual: chosen.dual,
    secondaryTranslation: chosen.dual ? chosen.secondary : undefined,
  })
  const toSong = (song: SongCue, title: string, dual = songDual): CompanionItem => ({ reference: title, translation: '', dual, song })

  async function act(action: () => Promise<string | void>) {
    setActing(true)
    setNotice(null)
    try {
      const done = await action()
      companionHaptic(10)
      if (done) notify(done)
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : 'Action impossible.', true)
    } finally {
      setActing(false)
    }
  }

  const enqueue = (items: CompanionItem[]) =>
    void act(async () => {
      await addAllToQueue(items.map(({ reference, translation, dual, secondaryTranslation, song, card }) => ({ reference, translation, dual, secondaryTranslation, song, card })))
      return items.length > 1 ? `${items.length} écrans ajoutés au déroulé` : `${items[0]!.reference} est dans le déroulé`
    })

  /** Changer de version reprend aussitôt le verset en cours dans la nouvelle. */
  function changeLanguages(next: Languages) {
    deck.setTranslation(next.translation)
    deck.setDualMode(next.dual)
    deck.setSecondaryTranslation(next.secondary)
    const current = prepared?.item ?? (tab === 'live' ? liveItem : null)
    if (current && !current.song && !current.card) void remote.choose({ ...current, ...toItem(current.reference, next) })
  }

  function changeSongDual(dual: boolean) {
    setSongDual(dual)
    if (base?.song) void remote.choose({ ...base, dual })
  }

  const songActions = {
    token,
    disabled: busy,
    cut: registry ? JSON.stringify(songLimitsOf(registry)) : '',
    previewSong: prepared?.item.song,
    liveSong: liveItem?.song,
    dual: songDual,
    onDualChange: changeSongDual,
    onPick: (song: SongCue, title: string) => void remote.choose(toSong(song, title)),
    onQueue: (song: SongCue, title: string) => enqueue([toSong(song, title)]),
  }

  const next = queue[0]
  const waiting = prepared?.item.rest?.length ?? 0
  const primary = prepared
    ? {
        tone: 'send',
        Icon: Send,
        verb: 'Envoyer',
        target: waiting > 0 ? `${prepared.item.reference}, puis ${waiting} écran${waiting > 1 ? 's' : ''}` : prepared.item.reference,
        run: () => void remote.take(),
      }
    : next
      ? { tone: 'next', Icon: ChevronsRight, verb: 'Suivant', target: next.reference, run: () => void act(async () => void (await companionNextInQueue(token))) }
      : null
  const status = !connected ? 'Connexion perdue' : black ? 'Écran noir' : liveItem ? 'À l’antenne' : 'Rien à l’antenne'
  const unit = base?.song ? 'Diapositive' : 'Verset'

  return (
    <div className="cp" data-tab={tab} data-fullscreen={fullscreenActive || undefined}>
      <header className="cp-head">
        <span className="cp-status" role="status" data-state={!connected ? 'offline' : black ? 'black' : liveItem ? 'program' : undefined}>
          {status}
        </span>
        <span className="cp-stage">{stage?.name}</span>
        <DeckTimer timer={timer} />
        <button
          type="button"
          className="cp-chip"
          data-tone="program"
          aria-pressed={direct}
          data-tip={direct ? 'Ce que vous touchez part aussitôt à l’écran' : 'Ce que vous touchez passe d’abord en aperçu'}
          onClick={() => {
            setDirect(!direct)
            remote.clear()
            notify(direct ? 'Un choix passe d’abord en aperçu' : 'Un choix part aussitôt à l’écran')
          }}
        >
          Direct
        </button>
        <button type="button" className="cp-icon" aria-label="Se déconnecter" onClick={onLogout}>
          <LogOut className="rg-icon" />
        </button>
      </header>

      <main className="cp-live">
        <div className="cp-screen" data-tally={liveItem ? 'program' : undefined}>
          {picture}
          {black ? <span>Écran noir</span> : null}
        </div>
        <div className="cp-steps">
          <button type="button" disabled={busy || !base} onClick={() => base && void remote.step(base, 'prev')}>
            <ChevronLeft className="rg-icon-lg" aria-hidden="true" />
            {unit} d’avant
          </button>
          <button type="button" disabled={busy || !base} onClick={() => base && void remote.step(base, 'next')}>
            {unit} d’après
            <ChevronRight className="rg-icon-lg" aria-hidden="true" />
          </button>
        </div>
        {openSong ? (
          <CompanionSongSlides {...songActions} songId={openSong.id} />
        ) : (
          <CompanionLanguages value={languages} onChange={changeLanguages} />
        )}
        <button type="button" className="cp-clear" disabled={busy || live.mode === 'empty'} onClick={() => void act(async () => void (await companionReset(token)))}>
          Vider l’écran
        </button>
      </main>

      <div className="cp-list" hidden={tab !== 'bible'}>
        {visited.includes('bible') ? <CompanionBible
          token={token}
          languages={languages}
          onLanguagesChange={changeLanguages}
          versesPerScreen={deck.versesPerScreen}
          onVersesPerScreenChange={deck.setVersesPerScreen}
          disabled={busy}
          previewReference={prepared?.item.reference}
          liveReference={liveItem?.reference}
          onPick={([first, ...rest], translation = languages.translation) => first && void remote.choose({ ...toItem(first, { ...languages, translation }), rest })}
          onQueue={(references, translation = languages.translation) => enqueue(references.map((reference) => toItem(reference, { ...languages, translation })))}
        /> : null}
      </div>
      <div className="cp-list" hidden={tab !== 'songs'}>
        {visited.includes('songs') ? <CompanionSongs {...songActions} /> : null}
      </div>
      <div className="cp-list" hidden={tab !== 'queue' && tab !== 'live'} data-aside={tab === 'live' || undefined}>
        <CompanionQueue
          queue={queue}
          history={history}
          disabled={busy}
          preparedId={prepared?.item.queueId}
          onPick={(item) => void remote.choose(item)}
          onRemove={(id) => void act(async () => void (await removeFromQueue(id)))}
          onLoadAgenda={(id) => void act(async () => (await loadAgendaIntoQueue(id)).message ?? 'Service chargé dans le déroulé')}
        />
      </div>

      <footer className={`cp-dock${fullscreenSupported ? ' cp-dock-fullscreen' : ''}`}>
        {notice ? (
          <p role={notice.error ? 'alert' : 'status'} data-error={notice.error || undefined}>
            {notice.text}
          </p>
        ) : null}
        {prepared ? (
          <section className="cp-ready" aria-label="Aperçu">
            <p data-song={Boolean(prepared.item.song) || undefined}>{prepared.verses.map((verse) => verse.text).join('\n')}</p>
            {prepared.item.queueId ? null : (
              <button
                type="button"
                className="cp-icon"
                aria-label={`Ajouter ${prepared.item.reference} au déroulé`}
                disabled={busy}
                onClick={() => enqueue([prepared.item.reference, ...(prepared.item.rest ?? [])].map((reference) => ({ ...prepared.item, reference })))}
              >
                <ListPlus className="rg-icon-lg" />
              </button>
            )}
            <button type="button" className="cp-icon" aria-label={`Retirer ${prepared.item.reference} de l’aperçu`} disabled={remote.busy} onClick={remote.clear}>
              <X className="rg-icon-lg" />
            </button>
          </section>
        ) : null}
        <button type="button" className="cp-go" data-tone={primary?.tone} disabled={busy || !primary} onClick={primary?.run}>
          {primary ? (
            <>
              <primary.Icon className="rg-icon-lg" aria-hidden="true" />
              <span>
                <strong>{primary.verb}</strong>
                <small>{primary.target}</small>
              </span>
            </>
          ) : (
            'Choisissez un verset ou un chant'
          )}
        </button>
        <button type="button" className="cp-black" aria-pressed={black} disabled={acting || !connected} onClick={() => void act(async () => void (await companionToggleBlack(token)))}>
          <Square className="rg-icon-lg" aria-hidden="true" />
          {black ? 'Rétablir' : 'Écran noir'}
        </button>
        {fullscreenSupported ? (
          <button
            type="button"
            className="cp-icon cp-fullscreen"
            aria-label={fullscreenActive ? 'Quitter le plein écran' : 'Plein écran'}
            data-tip={fullscreenActive ? 'Quitter le plein écran' : 'Plein écran'}
            aria-pressed={fullscreenActive}
            onClick={() => void changeFullscreen()}
          >
            {fullscreenActive ? <Minimize className="rg-icon-lg" aria-hidden="true" /> : <Maximize className="rg-icon-lg" aria-hidden="true" />}
          </button>
        ) : null}
        <nav aria-label="Compagnon">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" data-tab={id} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
              <Icon className="rg-icon-lg" aria-hidden="true" />
              {label}
            </button>
          ))}
        </nav>
      </footer>
    </div>
  )
}
