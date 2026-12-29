import { CopyCheck, Copy, Trash2 } from 'lucide-react'
import {
  allowsPhysics,
  clearMotion,
  copyMotionProfile,
  DEFAULT_LAYER_MOTION,
  EASE,
  hasMotion,
  isMotionEnabled,
  isTrackMotion,
  MAX_MOTION_BLUR_PX,
  MOTION_PROFILES,
  motionOf,
  spreadMotion,
  trackPropertiesFor,
  tracksFromMotion,
  withDesignMotion,
  withEffect,
  withMotion,
  type CanvasDesign,
  type CanvasElement,
  type LayerMotion,
  type MotionDirection,
  type MotionEffect,
  type MotionProfileId,
  type MotionSide,
  type MotionState,
  type ObjectMotion,
  type TextChange,
  type ThemeConfig,
  type TrackProperty,
} from '@verse-cast/shared'
import { Combobox } from '../Combobox'
import { EasingField } from './EasingEditor'
import { Section, SegmentField, SliderField, SwitchField } from './fields'
import { ANIMATED, DIRECTION_OPTIONS, PROFILE_OPTIONS } from './motion-options'

const EFFECTS: Array<{ value: MotionEffect['type'] | 'none' | 'keys'; label: string; description: string }> = [
  { value: 'none', label: 'Aucune', description: 'Change d’un coup' },
  { value: 'fade', label: 'Fondu', description: 'Apparaît sur place' },
  { value: 'slide', label: 'Glissement', description: 'Arrive d’un côté, en fondu' },
  { value: 'scale', label: 'Échelle', description: 'Grandit ou rétrécit, en fondu' },
  { value: 'wipe', label: 'Volet', description: 'Se découvre d’un bord à l’autre' },
  { value: 'blur', label: 'Flou', description: 'Devient net, en fondu' },
  { value: 'keys', label: 'Images clés', description: 'Chaque propriété à son rythme' },
]
const SIDES: Record<MotionDirection, Array<{ value: MotionSide; label: string }>> = {
  in: [
    { value: 'left', label: 'Depuis la gauche' },
    { value: 'right', label: 'Depuis la droite' },
    { value: 'top', label: 'Depuis le haut' },
    { value: 'bottom', label: 'Depuis le bas' },
  ],
  out: [
    { value: 'left', label: 'Vers la gauche' },
    { value: 'right', label: 'Vers la droite' },
    { value: 'top', label: 'Vers le haut' },
    { value: 'bottom', label: 'Vers le bas' },
  ],
}

export interface MotionSettings {
  profile: MotionProfileId
  onProfileChange: (profile: MotionProfileId) => void
  /** Qui se sert de ce profil, quand ce n'est pas la sortie ouverte. */
  profileNote: string | null
  direction: MotionState
  onDirectionChange: (direction: MotionState) => void
  onOpenTimeline: () => void
  /** Anime ces propriétés, ou cesse de les animer, et ouvre leur première image clé. */
  onAnimate: (properties: TrackProperty[], animate: boolean) => void
  /** Supprime l'animation des objets choisis, pour un moment ou pour tous. */
  onRemove: (state?: MotionState) => void
}

export function ProfileField({ profile, onProfileChange, profileNote }: Pick<MotionSettings, 'profile' | 'onProfileChange' | 'profileNote'>) {
  return (
    <>
      <SegmentField label="Profil d'animation" value={profile} options={PROFILE_OPTIONS} onChange={onProfileChange} />
      {profileNote ? <p className="rg-hint">{profileNote}</p> : null}
    </>
  )
}

interface ObjectMotionFieldsProps extends MotionSettings {
  /** Onglet ouvert. */
  design: CanvasDesign
  /** Tous les onglets. */
  page: CanvasDesign
  selected: CanvasElement[]
  onDesignChange: (design: CanvasDesign, burst?: string) => void
  onPageChange: (page: CanvasDesign) => void
}

/** Entrée et sortie des objets choisis. */
export function ObjectMotionFields({ design, page, selected, profile, direction, onDesignChange, onPageChange, ...settings }: ObjectMotionFieldsProps) {
  const ids = new Set(selected.map((element) => element.id))
  const motion = motionOf(selected[0]!, profile, direction)
  const enabled = isMotionEnabled(design, profile)
  // Le premier réglage active le profil : sans cela, rien ne bougerait.
  const change = (edit: (motion: ObjectMotion | null, element: CanvasElement) => ObjectMotion | null, burst?: string) =>
    onDesignChange(
      withDesignMotion(
        { ...design, elements: design.elements.map((element) => (ids.has(element.id) ? withMotion(element, profile, direction, edit(motionOf(element, profile, direction), element)) : element)) },
        profile,
        { enabled: true },
      ),
      burst && `${[...ids].join()}:${profile}:${direction}:${burst}`,
    )
  const side: MotionDirection = direction === 'out' ? 'out' : 'in'
  const simpleOf = (current: ObjectMotion | null) => (current && !isTrackMotion(current) ? current : DEFAULT_LAYER_MOTION[side])
  const patch = (value: Partial<LayerMotion>, burst?: string) => change((current) => ({ ...simpleOf(current), ...value }), burst)
  const simple = motion && !isTrackMotion(motion) ? motion : null
  const effect = simple?.effect
  /** Repart de l'animation simple, sans changer ce que l'on voit. */
  const toKeys = (current: ObjectMotion | null, element: CanvasElement): ObjectMotion => {
    if (current && isTrackMotion(current)) return current
    // Sans animation, rien n'est choisi d'avance : la question « Que voulez-vous animer ? » suit.
    return current && direction !== 'change' ? tracksFromMotion(element, current, direction) : { tracks: {} }
  }
  const chooseType = (type: string) => {
    if (type === 'keys') settings.onOpenTimeline()
    change((current, element) => (type === 'none' ? null : type === 'keys' ? toKeys(current, element) : withEffect(simpleOf(current), type as MotionEffect['type'])))
  }

  return (
    <>
      <Section title="Profil" open>
        <ProfileField profile={profile} {...settings} />
        {enabled ? null : <p className="rg-hint">Aucune animation ne se joue dans ce profil. Le premier réglage l’active.</p>}
      </Section>
      <Section title="Animation de l'objet" open>
        <SegmentField label="Moment de l'animation" value={direction} options={DIRECTION_OPTIONS} onChange={settings.onDirectionChange} />
        <div className="rg-form-row">
          <span>Type</span>
          <Combobox
            fullWidth
            ariaLabel="Type d'animation"
            value={effect?.type ?? (motion ? 'keys' : 'none')}
            options={direction === 'change' ? EFFECTS.filter(({ value }) => value === 'none' || value === 'keys') : EFFECTS}
            onChange={chooseType}
          />
        </div>
        {motion && isTrackMotion(motion) ? (
          <>
            <p className="rg-motion-ask">Que voulez-vous animer ?</p>
            <div className="rg-motion-choices" role="group" aria-label="Propriétés à animer">
              {ANIMATED.filter(({ properties }) => trackPropertiesFor(selected[0]!).includes(properties[0]!)).map(({ label, properties }) => {
                const animates = properties.some((property) => motion.tracks[property])
                return (
                  <button key={label} type="button" className="rg-btn" aria-pressed={animates} onClick={() => settings.onAnimate(properties, !animates)}>
                    {label}
                  </button>
                )
              })}
            </div>
            {motion.tracks.reveal ? (
              <div className="rg-form-row">
                <span>Volet</span>
                <Combobox fullWidth ariaLabel="Bord du volet" value={motion.side ?? 'left'} options={SIDES[side]} onChange={(from) => change((current) => (current && isTrackMotion(current) ? { ...current, side: from as MotionSide } : current))} />
              </div>
            ) : null}
            <p className="rg-hint">
              {Object.keys(motion.tracks).length === 0
                ? 'Choisissez une propriété : sa première image clé s’ouvre, et vous réglez l’objet directement sur la page.'
                : 'Cliquez sur un losange du déroulé, puis déplacez, redimensionnez ou réglez l’objet à cet instant.'}
            </p>
          </>
        ) : null}
        {simple && effect ? (
          <>
            {'side' in effect ? (
              <div className="rg-form-row">
                <span>Direction</span>
                <Combobox fullWidth ariaLabel="Direction" value={effect.side} options={SIDES[side]} onChange={(from) => patch({ effect: { ...effect, side: from as MotionSide } })} />
              </div>
            ) : null}
            {effect.type === 'slide' ? <SliderField label="Distance" value={effect.distance} min={0} max={2000} step={10} unit="px" onChange={(distance) => patch({ effect: { ...effect, distance } }, 'distance')} /> : null}
            {effect.type === 'scale' ? (
              <SliderField label={direction === 'in' ? 'Taille au départ' : 'Taille à la fin'} value={effect.from} min={0} max={2} step={0.05} unit="%" onChange={(from) => patch({ effect: { ...effect, from } }, 'from')} />
            ) : null}
            {effect.type === 'blur' ? <SliderField label="Force" value={effect.amount} min={0} max={MAX_MOTION_BLUR_PX} unit="px" onChange={(amount) => patch({ effect: { ...effect, amount } }, 'amount')} /> : null}
            <SliderField label="Durée" value={simple.duration} min={0} max={5000} step={50} unit="ms" onChange={(duration) => patch({ duration }, 'duration')} />
            <SliderField label="Délai" value={simple.delay} min={0} max={10000} step={50} unit="ms" onChange={(delay) => patch({ delay }, 'delay')} />
            <EasingField easing={simple.easing} direction={side} duration={simple.duration} physics={allowsPhysics(effect.type)} onChange={(easing, burst) => patch({ easing }, burst)} />
          </>
        ) : null}
        <p className="rg-hint">
          {direction === 'change' ? 'Se joue à chaque nouveau verset ou nouvelle diapositive, si l’objet reste en place. Son entrée ne se rejoue pas.' : direction === 'in' ? 'Se joue une fois, au premier contenu après un écran vide. Les versets suivants ne changent que le texte.' : 'Se joue une fois, quand le programme se vide. L’écran noir reste immédiat.'}
        </p>
        <button type="button" className="rg-btn" data-tip="Aux objets de même nom dans Court, Long et Deux langues" onClick={() => onPageChange(spreadMotion(page, selected, profile))}>
          <CopyCheck className="rg-icon-sm" aria-hidden="true" />
          Appliquer aux autres onglets
        </button>
        {motion ? (
          <button type="button" className="rg-btn rg-motion-delete" onClick={() => settings.onRemove(direction)}>
            <Trash2 className="rg-icon-sm" aria-hidden="true" />
            Supprimer {direction === 'in' ? 'l’entrée' : direction === 'out' ? 'la sortie' : 'cette réaction'}
          </button>
        ) : null}
        {selected.some((element) => hasMotion(element, profile)) ? (
          <button type="button" className="rg-btn rg-motion-delete" onClick={() => settings.onRemove()}>
            <Trash2 className="rg-icon-sm" aria-hidden="true" />
            Supprimer toutes ses animations
          </button>
        ) : null}
      </Section>
    </>
  )
}

const CHANGES: Array<{ value: TextChange['type'] | 'theme'; label: string; description: string }> = [
  { value: 'theme', label: 'Comme le thème', description: 'Transition réglée plus haut' },
  { value: 'none', label: 'Aucune', description: 'Le texte change d’un coup' },
  { value: 'fade', label: 'Fondu', description: 'Un texte se fond dans l’autre' },
  { value: 'slide', label: 'Glissement', description: 'Le nouveau texte monte' },
]

interface PageMotionFieldsProps extends Pick<MotionSettings, 'profile' | 'onProfileChange' | 'profileNote'> {
  design: CanvasDesign
  page: CanvasDesign
  style: ThemeConfig
  onDesignChange: (design: CanvasDesign, burst?: string) => void
  onPageChange: (page: CanvasDesign) => void
}

/** Réglages du profil entier : actif ou non, passage d'un texte à l'autre, copie. */
export function PageMotionFields({ design, page, style, profile, onDesignChange, onPageChange, ...settings }: PageMotionFieldsProps) {
  const enabled = isMotionEnabled(design, profile)
  const change = design.motion?.[profile]?.change ?? null
  const other = MOTION_PROFILES.find(({ id }) => id !== profile)!
  const setChange = (next: TextChange | null, burst?: string) => onDesignChange(withDesignMotion(design, profile, { change: next }), burst && `page:${profile}:${burst}`)
  return (
    <Section title="Animations" open>
      <ProfileField profile={profile} {...settings} />
      <SwitchField label="Animer les objets" checked={enabled} onChange={(value) => onDesignChange(withDesignMotion(design, profile, { enabled: value }))} />
      {enabled ? (
        <>
          <div className="rg-form-row">
            <span>Verset suivant</span>
            <Combobox
              fullWidth
              ariaLabel="Passage d'un texte au suivant"
              value={change?.type ?? 'theme'}
              options={CHANGES}
              onChange={(type) => setChange(type === 'theme' ? null : { duration: style.transitionMs, easing: EASE, ...change, type: type as TextChange['type'] })}
            />
          </div>
          {change && change.type !== 'none' ? (
            <>
              <SliderField label="Durée" value={change.duration} min={0} max={1500} step={50} unit="ms" onChange={(duration) => setChange({ ...change, duration }, 'change')} />
              <EasingField easing={change.easing} direction="in" duration={change.duration} physics={false} onChange={(easing, burst) => easing.type === 'bezier' && setChange({ ...change, easing }, burst)} />
            </>
          ) : null}
          <p className="rg-hint">Sélectionnez un objet, puis « Animation », pour régler son entrée et sa sortie.</p>
        </>
      ) : null}
      <button type="button" className="rg-btn" onClick={() => onPageChange(copyMotionProfile(page, profile, other.id))}>
        <Copy className="rg-icon-sm" aria-hidden="true" />
        Copier vers le profil {other.label}
      </button>
      {page.elements.some((element) => hasMotion(element, profile)) ? (
        <button type="button" className="rg-btn rg-motion-delete" onClick={() => onPageChange({ ...page, elements: page.elements.map((element) => clearMotion(element, profile)) })}>
          <Trash2 className="rg-icon-sm" aria-hidden="true" />
          Supprimer toutes les animations
        </button>
      ) : null}
      <p className="rg-hint">La copie remplace les animations de l’autre profil. Copie et suppression valent pour tous les onglets ; Ctrl+Z annule.</p>
    </Section>
  )
}
