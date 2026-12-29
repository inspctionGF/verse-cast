import { useEffect, useRef, useState } from 'react'
import { Clapperboard as ClapperboardIcon, Copy, ExternalLink, ImagePlus, MonitorPlay, Palette, Power, RefreshCw, Trash2, TriangleAlert, type LucideIcon } from 'lucide-react'
import { NDI_URL,
  DEFAULT_STAGE_SCREEN,
  OVERLAY_POSITIONS,
  STAGE_ROLES,
  stageRole,
  type NdiRuntimeState,
  type OverlayPosition,
  type ScreenOverlay,
  type StageConfig,
  type StageDisplayState,
  type StageScreen,
  welcomeMode,
  screenForTheme,
} from '@verse-cast/shared'
import { useStableCallback } from '../../hooks/useStableCallback'
import { updateStage } from '../../lib/api'
import { resolutionField, stageOutputUrl, type Reception } from '../../lib/stage-outputs'
import { Combobox } from '../Combobox'
import { MediaThumb } from '../MediaThumb'
import { ColorField, Section, SegmentField, SliderField, SwitchField } from '../design/fields'
import { useDialogs } from '../dialogs/DialogsProvider'
import { ndiStatusLabel, ndiStatusTitle } from '../NdiStatusBadge'
import { PreviewStage } from '../PreviewStage'
import { InlineText } from './InlineText'
import { ObsDialog } from './ObsDialog'
import { SONG_LINES_OPTIONS, SONG_OPTIONS, songLinesPatch, songLinesValue, versesPatch, versesValue } from './output-content'

type Option = { value: string; label: string; description?: string }

interface OutputPanelProps {
  stage: StageConfig
  state: StageDisplayState | undefined
  live: boolean
  ndi: NdiRuntimeState | null
  reception: Reception
  /** Découpage des chants à contretemps d'une autre sortie. */
  linesWarning: string | null
  themeOptions: Option[]
  translationOptions: Option[]
  /** Écrans physiques choisis ; `null` hors de l'application de bureau. */
  display: string | null
  deletable: boolean
  onToggleLive: (stageId: string, enabled: boolean) => void
  onUpdateStage: (stageId: string, patch: Partial<StageConfig>) => void
  onDelete: () => void
  onCustomizeStage: (stageId: string) => void
  onOpenProjection: (stageId: string) => void
  onResync: () => void
  onCopyLink: () => void
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void
}

const SEND_DELAY_MS = 120

const WELCOME = [
  { value: 'always', label: 'Écran vide' },
  { value: 'start', label: 'Au démarrage' },
  { value: 'never', label: 'Jamais' },
] as const

const BACKGROUNDS = [
  { value: 'theme', label: 'Du thème' },
  { value: 'color', label: 'Couleur' },
  { value: 'image', label: 'Média' },
] as const

/** Tous les réglages d'une sortie, à côté de son image réelle. */
export function OutputPanel({
  stage,
  state,
  live,
  ndi,
  reception,
  linesWarning,
  themeOptions,
  translationOptions,
  display,
  deletable,
  onToggleLive,
  onUpdateStage,
  onDelete,
  onCustomizeStage,
  onOpenProjection,
  onResync,
  onCopyLink,
  notify,
}: OutputPanelProps) {
  const { pickImage } = useDialogs()
  const [addingToObs, setAddingToObs] = useState(false)
  const role = stageRole(stage)
  const clock = role.id === 'horloge'
  const resolution = resolutionField(stage)
  const [screen, setScreen] = useState<StageScreen>(stage.screen ?? DEFAULT_STAGE_SCREEN)
  const { background, overlay } = screen

  // Un curseur bouge vite : on envoie au plus une fois par intervalle, dans l'ordre, sans perdre la dernière valeur.
  const pendingRef = useRef<{ timer: number; screen: StageScreen } | null>(null)
  const queueRef = useRef<Promise<unknown>>(Promise.resolve())
  const flush = useStableCallback(() => {
    const pending = pendingRef.current
    if (!pending) return
    window.clearTimeout(pending.timer)
    pendingRef.current = null
    queueRef.current = queueRef.current
      .then(() => updateStage(stage.id, { screen: pending.screen }))
      .catch(() => notify('Réglage non transmis à la sortie.', 'error'))
  })
  useEffect(() => flush, [flush])

  const welcome = welcomeMode({ ...stage, screen })
  const change = (patch: Partial<StageScreen>) => {
    const next = { ...screen, ...patch }
    setScreen(next)
    if (pendingRef.current) window.clearTimeout(pendingRef.current.timer)
    pendingRef.current = { screen: next, timer: window.setTimeout(flush, SEND_DELAY_MS) }
  }
  const setBackground = (patch: Partial<StageScreen['background']>) => change({ background: { ...background, ...patch } })
  const setOverlay = (patch: Partial<ScreenOverlay>) => change({ overlay: { ...overlay, ...patch } })

  // Le fond du thème remplace la couleur de la sortie, y compris un réglage encore en attente d'envoi.
  const chooseTheme = (themeId: string) => {
    const next = screenForTheme(screen)
    if (pendingRef.current) window.clearTimeout(pendingRef.current.timer)
    pendingRef.current = null
    setScreen(next)
    void queueRef.current.then(() => onUpdateStage(stage.id, { themeId, ...(stage.screen ? { screen: next } : {}) }))
  }

  const chooseBackground = async () => {
    const url = await pickImage()
    if (url) setBackground({ mode: 'image', url })
  }
  const chooseOverlay = async () => {
    const url = await pickImage()
    if (url) setOverlay({ url, enabled: true })
  }

  const action = (label: string, Icon: LucideIcon, run: () => void, disabled = false) => (
    <button type="button" className="rg-btn rg-btn-icon" data-tip={label} aria-label={`${label} : ${stage.name}`} disabled={disabled} onClick={run}>
      <Icon className="rg-icon-sm" />
    </button>
  )

  return (
    <div className="rg-output">
      <div className="rg-output-settings">
        <div className="rg-output-head">
          <InlineText value={stage.name} label={`Nom de la sortie ${stage.name}`} onSave={(name) => onUpdateStage(stage.id, { name })} />
          <button
            type="button"
            className="rg-btn rg-output-power"
            aria-pressed={live}
            data-tip={live ? 'Couper cette sortie' : 'Activer cette sortie'}
            onClick={() => onToggleLive(stage.id, !live)}
          >
            <Power className="rg-icon-sm" aria-hidden="true" />
            {live ? 'Active' : 'Coupée'}
          </button>
        </div>
        <div className="rg-output-actions">
          {action('Modifier dans Design', Palette, () => onCustomizeStage(stage.id))}
          {action('Resynchroniser les écrans', RefreshCw, onResync)}
          {action('Copier le lien pour OBS', Copy, onCopyLink)}
          <a className="rg-btn rg-btn-icon" href={stageOutputUrl(stage)} target="_blank" rel="noreferrer" data-tip="Ouvrir la sortie" aria-label={`Ouvrir la sortie ${stage.name}`}>
            <ExternalLink className="rg-icon-sm" />
          </a>
          <span className="rg-spacer" />
          {action('Supprimer la sortie', Trash2, onDelete, !deletable)}
        </div>

        <Section title="Contenu" open>
          <div className="rg-form-row">
            <span>Type</span>
            <Combobox
              fullWidth
              value={role.id}
              options={STAGE_ROLES.map((item) => ({ value: item.id, label: item.label, description: item.description }))}
              ariaLabel={`Type de ${stage.name}`}
              onChange={(value) => {
                const next = STAGE_ROLES.find((item) => item.id === value)!
                if (next.id !== role.id) onUpdateStage(stage.id, { role: next.id, themeId: next.themeId })
              }}
            />
          </div>
          {clock ? null : (
            <>
              <div className="rg-form-row">
                <span>Versets</span>
                <Combobox fullWidth value={versesValue(stage)} options={translationOptions} ariaLabel={`Versets sur ${stage.name}`} onChange={(value) => onUpdateStage(stage.id, versesPatch(stage, value))} />
              </div>
              <div className="rg-form-row">
                <span>Chants</span>
                <Combobox
                  fullWidth
                  value={stage.contentOverride?.songs ?? 'program'}
                  options={SONG_OPTIONS}
                  ariaLabel={`Chants sur ${stage.name}`}
                  onChange={(value) => onUpdateStage(stage.id, { contentOverride: { ...stage.contentOverride, songs: value as (typeof SONG_OPTIONS)[number]['value'] } })}
                />
              </div>
              <div className="rg-form-row">
                <span>Lignes par écran</span>
                <Combobox
                  fullWidth
                  disabled={stage.contentOverride?.songs === 'hide'}
                  value={songLinesValue(stage)}
                  options={SONG_LINES_OPTIONS}
                  ariaLabel={`Lignes de chant par écran sur ${stage.name}`}
                  onChange={(value) => onUpdateStage(stage.id, songLinesPatch(stage, value))}
                />
              </div>
              {linesWarning ? (
                <p className="rg-lines-warning" role="status">
                  <TriangleAlert className="rg-icon-sm" aria-hidden="true" />
                  {linesWarning}
                </p>
              ) : null}
            </>
          )}
          <div className="rg-form-row">
            <span>Thème</span>
            <Combobox fullWidth value={stage.themeId} options={themeOptions} ariaLabel={`Thème de ${stage.name}`} onChange={chooseTheme} />
          </div>
          <button type="button" className="rg-btn" onClick={() => onCustomizeStage(stage.id)}>
            <Palette className="rg-icon-sm" aria-hidden="true" />
            Police, taille et position du texte
          </button>
          <div className="rg-form-row">
            <span>Animations</span>
            <Combobox
              fullWidth
              ariaLabel={`Profil d'animation de ${stage.name}`}
              value={stage.output.motion ?? 'auto'}
              options={[
                { value: 'auto', label: 'Automatique', description: `Profil ${stage.output.transparent ? 'OBS' : 'Écran'}, selon le fond` },
                { value: 'screen', label: 'Écran', description: 'Réglages de la salle' },
                { value: 'obs', label: 'OBS', description: 'Réglages de la vidéo' },
              ]}
              onChange={(motion) => onUpdateStage(stage.id, { output: { ...stage.output, motion: motion === 'auto' ? null : (motion as 'screen' | 'obs') } })}
            />
          </div>
        </Section>

        <Section title="Plein écran" open>
          <SwitchField label="Fond transparent" checked={stage.output.transparent} onChange={(transparent) => onUpdateStage(stage.id, { output: { ...stage.output, transparent } })} />
          {stage.output.transparent ? (
            <p className="rg-hint">Le fond est remplacé par votre vidéo dans OBS ou NDI.</p>
          ) : (
            <>
              <SegmentField
                label="Fond de la sortie"
                value={background.mode}
                options={BACKGROUNDS}
                onChange={(mode) => (mode === 'image' && !background.url ? void chooseBackground() : setBackground({ mode }))}
              />
              {background.mode === 'color' ? <ColorField label="Couleur" value={background.color} onChange={(color) => setBackground({ color })} /> : null}
              {background.mode === 'image' && background.url ? <MediaField url={background.url} label="Changer le fond" onChoose={chooseBackground} /> : null}
              {background.mode === 'theme' ? null : (
                <SliderField label="Opacité" value={background.opacity} min={0} max={1} step={0.05} unit="%" onChange={(opacity) => setBackground({ opacity })} />
              )}
              <SwitchField label="Toujours montrer le fond" checked={screen.alwaysBackground} onChange={(alwaysBackground) => change({ alwaysBackground })} />
            </>
          )}
        </Section>

        <Section title="Écran d’accueil VerseCast" open>
          <SegmentField label="Écran d’accueil VerseCast" value={welcome} options={WELCOME} onChange={(value) => change({ welcome: value })} />
          <p className="rg-hint">
            {welcome === 'never'
              ? 'Vide, la sortie montre seulement son fond.'
              : welcome === 'start'
                ? `Jusqu’au premier envoi, pour brancher et reconnaître les écrans.${stage.output.transparent ? ' Il couvre la caméra jusque-là ; « Vider le programme » l’enlève.' : ''}`
                : `Dès que rien n’est affiché, sauf en écran noir.${stage.output.transparent ? ' Attention : il couvre la caméra entre deux versets.' : ''}`}
          </p>
        </Section>

        <Section title="Image par-dessus le fond" open>
          <SwitchField label="Afficher une image" checked={overlay.enabled} onChange={(enabled) => (enabled && !overlay.url ? void chooseOverlay() : setOverlay({ enabled }))} />
          {overlay.url ? <MediaField url={overlay.url} label="Changer" onChoose={chooseOverlay} /> : null}
          {overlay.enabled && overlay.url ? (
            <>
              <div className="rg-form-row">
                <span>Position</span>
                <Combobox
                  fullWidth
                  value={overlay.position}
                  options={OVERLAY_POSITIONS.map((item) => ({ value: item.id, label: item.label }))}
                  ariaLabel="Position de l'image"
                  onChange={(position) => setOverlay({ position: position as OverlayPosition })}
                />
              </div>
              <SliderField label="Taille" value={overlay.scale} min={2} max={100} unit="%" onChange={(scale) => setOverlay({ scale })} />
              <SliderField label="Opacité" value={overlay.opacity} min={0} max={1} step={0.05} unit="%" onChange={(opacity) => setOverlay({ opacity })} />
              <SliderField label="Flou" value={overlay.blur} min={0} max={60} unit="px" onChange={(blur) => setOverlay({ blur })} />
              <SliderField label="Marge horizontale" value={overlay.marginX} min={-400} max={400} step={5} unit="px" onChange={(marginX) => setOverlay({ marginX })} />
              <SliderField label="Marge verticale" value={overlay.marginY} min={-400} max={400} step={5} unit="px" onChange={(marginY) => setOverlay({ marginY })} />
            </>
          ) : null}
        </Section>

        <Section title="Diffusion" open>
          <div className="rg-form-row">
            <span>Résolution</span>
            <Combobox fullWidth value={resolution.value} options={resolution.options} ariaLabel={`Résolution de ${stage.name}`} onChange={(value) => onUpdateStage(stage.id, resolution.toOutput(value))} />
          </div>
          <div className="rg-form-row">
            <span>OBS</span>
            <button type="button" className="rg-btn" onClick={() => setAddingToObs(true)}>
              <ClapperboardIcon className="rg-icon-sm" aria-hidden="true" />
              Ajouter à OBS
            </button>
          </div>
          <SwitchField label="Source NDI" checked={stage.ndi.enabled} onChange={(enabled) => onUpdateStage(stage.id, { ndi: { ...stage.ndi, enabled } })} />
          <p className="rg-hint">
            NDI® est une technologie de{' '}
            <a href={NDI_URL} target="_blank" rel="noopener noreferrer">
              ndi.video
            </a>
            .
          </p>
          {stage.ndi.enabled ? (
            <div className="rg-form-row" data-tip={ndiStatusTitle(ndi)}>
              <span>{ndiStatusLabel(ndi)}</span>
              <InlineText mono value={stage.ndi.sourceName} label={`Nom de la source NDI de ${stage.name}`} onSave={(sourceName) => onUpdateStage(stage.id, { ndi: { ...stage.ndi, sourceName } })} />
            </div>
          ) : null}
          {display === null ? null : (
            <div className="rg-form-row">
              <span>Projection</span>
              <button type="button" className="rg-btn" onClick={() => onOpenProjection(stage.id)}>
                <MonitorPlay className="rg-icon-sm" aria-hidden="true" />
                {display || 'Choisir les écrans'}
              </button>
            </div>
          )}
        </Section>
      </div>

      {addingToObs ? <ObsDialog stage={stage} state={state} onClose={() => setAddingToObs(false)} /> : null}
      <div className="rg-output-view">
        <div className="rg-tile-screen rg-output-screen" data-tally={(live && state?.mode === 'verse') || undefined}>
          {state ? <PreviewStage state={state} /> : null}
        </div>
        <p>
          <strong data-warning={!reception.ok || undefined}>{reception.label}</strong>
          <span className="rg-hint">Image réelle de la sortie, mise à jour en direct.</span>
        </p>
      </div>
    </div>
  )
}

function MediaField({ url, label, onChoose }: { url: string; label: string; onChoose: () => Promise<void> }) {
  return (
    <div className="rg-output-media">
      <MediaThumb url={url} />
      <button type="button" className="rg-btn" onClick={() => void onChoose()}>
        <ImagePlus className="rg-icon-sm" aria-hidden="true" />
        {label}
      </button>
    </div>
  )
}
