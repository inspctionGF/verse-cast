import { memo, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  AlignCenter,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignJustify,
  AlignLeft,
  AlignRight,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  AlignVerticalSpaceAround,
  ArrowDownToLine,
  ArrowUpToLine,
  Copy,
  ImagePlus,
  Italic,
  Paintbrush,
  PaintRoller,
  Play,
  Trash2,
  Underline,
  type LucideIcon,
} from 'lucide-react'
import {
  alignElements,
  CAMERA_SHARES,
  cameraArea,
  CANVAS_TEMPLATES,
  DEFAULT_CAMERA_SPACE,
  withCameraSpace,
  withPageBackground,
  type CanvasTemplate,
  CANVAS_VARIABLES,
  copyLayout,
  createCanvasText,
  DEFAULT_CANVAS_FOLLOW,
  DEFAULT_CANVAS_SHADOW,
  DEFAULT_LONG_FROM,
  DEFAULT_THEME,
  distributeElements,
  FONT_PRESET_OPTIONS,
  layoutElements,
  reorderElements,
  unknownVariables,
  withLayout,
  type CanvasAlignment,
  type CanvasBlend,
  type CanvasDesign,
  type CanvasElement,
  type CanvasFill,
  type CanvasLayout,
  type CanvasShadow,
  type CanvasText,
  type CanvasWhen,
  type ContentKind,
  type ThemeConfig,
} from '@verse-cast/shared'
import { Combobox } from '../Combobox'
import { MediaThumb } from '../MediaThumb'
import { PreviewStage } from '../PreviewStage'
import { CANVAS_SHAPES } from './canvas-shapes'
import { BackdropBlurField, ColorField, Section, SegmentField, SliderField, SwitchField } from './fields'
import { EdgeFadeFields } from './EdgeFadeFields'
import { FontField } from './FontField'
import { ImageAdjustFields } from './ImageAdjustFields'
import { ImageBlurFields } from './ImageBlurFields'
import { ObjectMotionFields, PageMotionFields, type MotionSettings } from './MotionFields'
import { layoutLabel, layoutsFor, sampleState } from './samples'
import { useDialogs } from '../dialogs/DialogsProvider'

interface CanvasInspectorProps {
  /** La page, avec les seuls objets de l'onglet ouvert. */
  design: CanvasDesign
  /** Tous les onglets. */
  page: CanvasDesign
  layout: CanvasLayout
  selected: CanvasElement[]
  style: ThemeConfig
  kind: ContentKind
  pageSettings: ReactNode
  onUpdate: (ids: string[], change: (element: CanvasElement) => CanvasElement, burst?: string) => void
  onSetElements: (elements: CanvasElement[]) => void
  onDuplicate: () => void
  onRemove: () => void
  onDesignChange: (design: CanvasDesign, burst?: string) => void
  onPageChange: (page: CanvasDesign, burst?: string) => void
  onStyleChange: (patch: Partial<ThemeConfig>, burst?: string) => void
  onPlayTransition: () => void
  motion: MotionSettings
  /** Valeurs à l'instant choisi, au-dessus des onglets. */
  keyframe: ReactNode
  /** La sortie laisse voir la caméra ; sinon, de quoi l'y autoriser. */
  transparent: boolean
  onMakeTransparent: () => void
}

type Tab = 'shape' | 'text' | 'when' | 'motion'

/** Ce qui se lit d'un coup d'œil sur grand écran. */
const DEFAULT_LINE_LENGTH = 36

const TABS = [
  { value: 'shape', label: 'Forme' },
  { value: 'text', label: 'Texte' },
  { value: 'when', label: 'Affichage' },
  { value: 'motion', label: 'Animation' },
] as const

const ALIGN: Array<{ to: CanvasAlignment; label: string; Icon: LucideIcon }> = [
  { to: 'left', label: 'Aligner à gauche', Icon: AlignStartVertical },
  { to: 'center', label: 'Centrer horizontalement', Icon: AlignCenterVertical },
  { to: 'right', label: 'Aligner à droite', Icon: AlignEndVertical },
  { to: 'top', label: 'Aligner en haut', Icon: AlignStartHorizontal },
  { to: 'middle', label: 'Centrer verticalement', Icon: AlignCenterHorizontal },
  { to: 'bottom', label: 'Aligner en bas', Icon: AlignEndHorizontal },
]

const WHEN: Array<{ value: CanvasWhen; label: string; description: string }> = [
  { value: 'content', label: 'Sur chaque diapositive', description: 'Dans cet onglet seulement' },
  { value: 'first', label: 'Première diapositive', description: 'Début du chant' },
  { value: 'last', label: 'Dernière diapositive', description: 'Fin du chant' },
]

/** Noms de Photoshop en français. */
const BLENDS: Array<{ value: CanvasBlend; label: string; description: string }> = [
  { value: 'normal', label: 'Normal', description: 'Sans mélange' },
  { value: 'multiply', label: 'Produit', description: 'Assombrit, efface le blanc' },
  { value: 'screen', label: 'Superposition', description: 'Éclaircit, efface le noir' },
  { value: 'overlay', label: 'Incrustation', description: 'Renforce le contraste du fond' },
  { value: 'soft-light', label: 'Lumière tamisée', description: 'Contraste doux' },
  { value: 'hard-light', label: 'Lumière crue', description: 'Contraste fort' },
  { value: 'darken', label: 'Obscurcir', description: 'Garde le plus sombre' },
  { value: 'lighten', label: 'Éclaircir', description: 'Garde le plus clair' },
  { value: 'color-burn', label: 'Densité couleur +', description: 'Assombrit et sature' },
  { value: 'color-dodge', label: 'Densité couleur -', description: 'Éclaircit et sature' },
  { value: 'color', label: 'Couleur', description: 'Teinte le fond' },
  { value: 'luminosity', label: 'Luminosité', description: 'Garde les couleurs du fond' },
]

const TEXT_ALIGN: Array<{ value: CanvasText['align']; label: string; Icon: LucideIcon }> = [
  { value: 'left', label: 'Texte à gauche', Icon: AlignLeft },
  { value: 'center', label: 'Texte centré', Icon: AlignCenter },
  { value: 'right', label: 'Texte à droite', Icon: AlignRight },
  { value: 'justify', label: 'Texte justifié', Icon: AlignJustify },
]
const TEXT_VALIGN: Array<{ value: CanvasText['valign']; label: string; Icon: LucideIcon }> = [
  { value: 'top', label: 'Texte en haut', Icon: AlignVerticalJustifyStart },
  { value: 'middle', label: 'Texte au milieu', Icon: AlignVerticalJustifyCenter },
  { value: 'bottom', label: 'Texte en bas', Icon: AlignVerticalJustifyEnd },
]

/** Animer se fait objet après objet : l'onglet reste ouvert d'une sélection à l'autre. */
let animating = false

/** Style copié, conservé d'un thème à l'autre. */
let copiedStyle: CanvasElement | null = null

export function CanvasInspector(props: CanvasInspectorProps) {
  const { selected } = props
  return (
    <aside className="rg-panel rg-design-style" aria-label="Réglages">
      {selected.length === 0 ? <PagePanel {...props} /> : <ObjectPanel key={selected[0]!.text ? 'texte' : 'forme'} {...props} />}
    </aside>
  )
}

// --- Page -----------------------------------------------------------------------------------

function PagePanel({ design, page, layout, style, kind, pageSettings, onDesignChange, onPageChange, onStyleChange, onPlayTransition, motion, transparent, onMakeTransparent }: CanvasInspectorProps) {
  const [scope, setScope] = useState<'layout' | 'page'>('layout')
  const label = layoutLabel(layout)
  const { camera } = page
  const applyTemplate = ({ create, wholePage }: CanvasTemplate) => {
    const template = create()
    if (scope === 'page' || wholePage) onPageChange(template)
    // Un modèle pleine page se serre à côté de la caméra, comme les autres onglets.
    else onPageChange(withLayout(page, layout, layoutElements(camera ? withCameraSpace({ ...template, background: page.background }, camera) : template, layout)))
  }
  const area = camera && cameraArea(camera)
  return (
    <>
      <header className="rg-panel-head">
        <h2 className="rg-label">Page</h2>
      </header>
      <div className="rg-inspector-body vc-scroll">
        {pageSettings}
        <Section title={`Onglet « ${label} »`} open>
          <p className="rg-hint">Ses objets et leur place n’appartiennent qu’à lui. Le fond de la page est commun à tous les onglets.</p>
          {layout === 'short' || layout === 'long' ? (
            <>
              <SliderField
                label="Texte long à partir de"
                value={page.longFrom ?? DEFAULT_LONG_FROM}
                min={60}
                max={800}
                step={10}
                unit=" car."
                onChange={(longFrom) => onDesignChange({ ...design, longFrom }, 'page:longFrom')}
              />
              <p className="rg-hint">En dessous, l’écran utilise « Court ». Dans un chant, une ligne compte pour au moins 40 caractères.</p>
            </>
          ) : null}
          <div className="rg-form-row">
            <span>Reprendre les objets de</span>
            <Combobox
              fullWidth
              ariaLabel={`Reprendre dans « ${label} » les objets d'un autre onglet`}
              placeholder="Choisir…"
              value=""
              options={layoutsFor(kind).filter(({ value }) => value !== layout)}
              onChange={(from) => onPageChange(copyLayout(page, from as CanvasLayout, layout))}
            />
          </div>
        </Section>
        <Section title="Espace caméra" open>
          <SegmentField
            label="Côté de la caméra"
            value={camera?.side ?? 'none'}
            options={[
              { value: 'none', label: 'Aucun' },
              { value: 'left', label: 'À gauche' },
              { value: 'right', label: 'À droite' },
            ]}
            onChange={(side) => onPageChange(withCameraSpace(page, side === 'none' ? null : { ...(camera ?? DEFAULT_CAMERA_SPACE), side }))}
          />
          {camera && area ? (
            <>
              <SegmentField label="Largeur de la caméra" value={camera.share} options={CAMERA_SHARES.map(({ id, label: name }) => ({ value: id, label: name }))} onChange={(share) => onPageChange(withCameraSpace(page, { ...camera, share }))} />
              <p className="rg-hint">
                Dans OBS ou vMix, placez la caméra sous VerseCast : X {area.x}, Y {area.y}, {area.width} × {area.height} px sur une image de 1920 × 1080.
              </p>
              {transparent ? null : (
                <div className="rg-camera-warning">
                  <p>Cette sortie est opaque : le fond de la page cacherait la caméra.</p>
                  <button type="button" className="rg-btn" onClick={onMakeTransparent}>
                    Rendre la sortie transparente
                  </button>
                </div>
              )}
            </>
          ) : (
            <p className="rg-hint">Serre le texte d’un côté et laisse l’autre transparent pour la caméra, dans tous les onglets.</p>
          )}
        </Section>
        <Section title="Partir d'un modèle" open>
          <SegmentField
            label="Où appliquer le modèle"
            value={scope}
            options={[
              { value: 'layout', label: 'Cet onglet' },
              { value: 'page', label: 'Tous, avec le fond' },
            ]}
            onChange={setScope}
          />
          <ul className="rg-canvas-templates">
            {CANVAS_TEMPLATES.map((template) => (
              <li key={template.id}>
                <button type="button" data-tip={template.wholePage ? 'S’applique à tous les onglets, avec le fond' : undefined} onClick={() => applyTemplate(template)}>
                  <TemplateThumbnail id={template.id} kind={kind} layout={scope === 'layout' ? layout : undefined} />
                  <span>{template.name}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="rg-hint">{scope === 'layout' ? `Remplace les objets de « ${label} » et garde le fond.` : 'Remplace tous les onglets et le fond.'} Ctrl+Z annule.</p>
        </Section>
        <Section title="Fond de la page" open>
          <FillFields fill={design.background} allowNone={false} onChange={(background, burst) => onPageChange(withPageBackground(page, background), burst && `page:${burst}`)} />
          <p className="rg-hint">Une sortie transparente (OBS, NDI) ignore ce fond, mais garde les objets.</p>
        </Section>
        <Section title="Transition" open>
          <SegmentField
            label="Type de transition"
            value={style.transitionType ?? 'fade'}
            options={[
              { value: 'fade', label: 'Fondu' },
              { value: 'slide', label: 'Glissement' },
            ]}
            onChange={(transitionType) => onStyleChange({ transitionType })}
          />
          <SliderField label="Durée" value={style.transitionMs} min={0} max={1500} step={50} unit="ms" onChange={(transitionMs) => onStyleChange({ transitionMs }, 'transitionMs')} />
          <button type="button" className="rg-btn" onClick={onPlayTransition}>
            <Play className="rg-icon-sm" aria-hidden="true" />
            Voir la transition
          </button>
        </Section>
        <PageMotionFields design={design} page={page} style={style} {...motion} onDesignChange={onDesignChange} onPageChange={onPageChange} />
      </div>
    </>
  )
}

const TemplateThumbnail = memo(function TemplateThumbnail({ id, kind, layout }: { id: string; kind: ContentKind; layout?: CanvasLayout }) {
  const state = useMemo(() => {
    const canvas = CANVAS_TEMPLATES.find((template) => template.id === id)!.create()
    return sampleState({ ...DEFAULT_THEME, canvas }, kind, layout ?? (id === 'accueil' || id === 'horloge' ? 'empty' : id === 'colonnes' ? 'dual' : 'short'))
  }, [id, kind, layout])
  return (
    <span className="rg-tile-screen" aria-hidden="true">
      <PreviewStage state={state} />
    </span>
  )
})

// --- Objet ----------------------------------------------------------------------------------

function ObjectPanel({ design, page, layout, kind, selected, motion, keyframe, onUpdate, onSetElements, onDesignChange, onPageChange, onDuplicate, onRemove }: CanvasInspectorProps) {
  const first = selected[0]!
  const [tab, setTab] = useState<Tab>(animating ? 'motion' : first.text ? 'text' : 'shape')
  const openTab = (next: Tab) => {
    animating = next === 'motion'
    setTab(next)
  }
  const [, refresh] = useState(0)
  const single = selected.length === 1
  const ids = selected.map((element) => element.id)
  const unlocked = selected.filter((element) => !element.locked)

  const patch = (change: Partial<CanvasElement>, burst?: string) => onUpdate(ids, (element) => ({ ...element, ...change }), burst)
  const place = (positions: Record<string, { x: number; y: number }>) =>
    onUpdate(Object.keys(positions), (element) => ({ ...element, x: Math.round(positions[element.id]!.x), y: Math.round(positions[element.id]!.y) }))
  const order = (to: 'front' | 'back') => onSetElements(reorderElements(design.elements, ids, to))
  const pasteStyle = () => {
    const source = copiedStyle
    if (!source) return
    onUpdate(ids, (element) => ({
      ...element,
      fill: source.fill,
      stroke: source.stroke,
      radius: source.radius,
      shadow: source.shadow,
      blur: source.blur,
      edgeFade: source.edgeFade,
      opacity: source.opacity,
      blend: source.blend,
      text: element.text && source.text ? { ...source.text, content: element.text.content } : element.text,
    }))
  }

  const button = (label: string, Icon: LucideIcon, run: () => void, disabled = false) => (
    <button key={label} type="button" className="rg-btn rg-btn-icon rg-btn-quiet" data-tip={label} aria-label={label} disabled={disabled} onClick={run}>
      <Icon className="rg-icon-sm" />
    </button>
  )

  return (
    <>
      <header className="rg-panel-head">
        <h2 className="rg-label">{single ? first.name : `${selected.length} objets`}</h2>
        <span className="rg-spacer" />
        {button('Copier le style', Paintbrush, () => {
          copiedStyle = structuredClone(first)
          refresh((value) => value + 1)
        })}
        {button('Coller le style', PaintRoller, pasteStyle, !copiedStyle)}
        {button('Dupliquer (Ctrl+D)', Copy, onDuplicate)}
        {button('Supprimer (Suppr)', Trash2, onRemove, unlocked.length === 0)}
      </header>
      {keyframe}
      <div className="rg-canvas-tabs">
        <SegmentField label="Réglages de l'objet" value={tab} options={TABS} onChange={openTab} />
      </div>
      <div className="rg-inspector-body vc-scroll">
        {tab === 'shape' ? (
          <>
            <Section title="Disposition" open>
              <div className="rg-canvas-align" role="group" aria-label={single ? 'Aligner sur la page' : 'Aligner les objets entre eux'}>
                {ALIGN.map(({ to, label, Icon }) => button(label, Icon, () => place(alignElements(unlocked, to)), unlocked.length === 0))}
                {button('Espacer également en largeur', AlignHorizontalSpaceAround, () => place(distributeElements(unlocked, 'x')), unlocked.length < 3)}
                {button('Espacer également en hauteur', AlignVerticalSpaceAround, () => place(distributeElements(unlocked, 'y')), unlocked.length < 3)}
                {button('Premier plan (Ctrl+Maj+])', ArrowUpToLine, () => order('front'))}
                {button('Arrière-plan (Ctrl+Maj+[)', ArrowDownToLine, () => order('back'))}
              </div>
              {single ? (
                <div className="rg-canvas-numbers">
                  <NumberField label="X" value={first.x} min={-4000} max={6000} onChange={(x) => patch({ x }, 'x')} />
                  <NumberField label="Y" value={first.y} min={-4000} max={6000} onChange={(y) => patch({ y }, 'y')} />
                  <NumberField label="Largeur" value={first.width} min={8} max={6000} onChange={(width) => patch({ width }, 'width')} />
                  <NumberField label="Hauteur" value={first.height} min={8} max={6000} onChange={(height) => patch({ height }, 'height')} />
                  <NumberField label="Rotation" value={first.rotation} min={-360} max={360} onChange={(rotation) => patch({ rotation }, 'rotation')} />
                </div>
              ) : null}
              <SliderField label="Opacité" value={first.opacity} min={0} max={1} step={0.05} unit="%" onChange={(opacity) => patch({ opacity }, 'opacity')} />
              <div className="rg-form-row">
                <span>Mode de fusion</span>
                <Combobox fullWidth ariaLabel="Mode de fusion" value={first.blend ?? 'normal'} options={BLENDS} onChange={(blend) => patch({ blend: blend as CanvasBlend })} />
              </div>
              {first.blend && first.blend !== 'normal' ? (
                <p className="rg-hint">Se mélange au fond et aux objets placés dessous. Pour la caméra, voir le guide OBS.</p>
              ) : null}
            </Section>
            <Section title="Forme" open>
              <div className="rg-segment rg-segment-sm" role="group" aria-label="Forme de l'objet">
                {CANVAS_SHAPES.map(({ shape, label, Icon }) => (
                  <button key={shape} type="button" data-tip={label} aria-label={label} aria-pressed={first.shape === shape} onClick={() => patch({ shape })}>
                    <Icon className="rg-icon-sm" />
                  </button>
                ))}
              </div>
              {first.shape === 'rect' ? (
                <SliderField label="Arrondi" value={first.radius} min={0} max={200} unit="px" onChange={(radius) => patch({ radius }, 'radius')} />
              ) : null}
            </Section>
            <Section title="Remplissage" open>
              <FillFields fill={first.fill} onChange={(fill, burst) => patch({ fill }, burst)} />
              <BackdropBlurField value={first.blur} max={40} onChange={(blur) => patch({ blur }, 'blur')} />
            </Section>
            <Section title="Fondu des bords">
              <EdgeFadeFields fade={first.edgeFade} onChange={(edgeFade, burst) => patch({ edgeFade }, burst)} />
            </Section>
            <Section title="Contour">
              <SliderField label="Épaisseur" value={first.stroke.width} min={0} max={40} unit="px" onChange={(width) => patch({ stroke: { ...first.stroke, width } }, 'stroke')} />
              <ColorField label="Couleur" value={first.stroke.color} onChange={(color) => patch({ stroke: { ...first.stroke, color } }, 'stroke')} />
            </Section>
            <Section title="Ombre">
              <ShadowFields shadow={first.shadow} onChange={(shadow, burst) => patch({ shadow }, burst)} />
            </Section>
          </>
        ) : tab === 'text' ? (
          <TextFields key={ids.join()} selected={selected} onUpdate={onUpdate} />
        ) : tab === 'motion' ? (
          <ObjectMotionFields design={design} page={page} selected={selected} {...motion} onDesignChange={onDesignChange} onPageChange={onPageChange} />
        ) : (
          <Section title="Quand l'afficher" open>
            <p className="rg-hint">Seulement dans « {layoutLabel(layout)} ». Pour l’avoir ailleurs : Ctrl+C, ouvrez l’autre onglet, puis Ctrl+V.</p>
            {kind === 'song' ? (
              <Combobox
                fullWidth
                ariaLabel="Diapositives où l'objet s'affiche"
                value={first.when === 'first' || first.when === 'last' ? first.when : 'content'}
                options={WHEN}
                onChange={(when) => patch({ when: when as CanvasWhen })}
              />
            ) : null}
            <SwitchField label="Masquer si la variable est vide" checked={first.hideWhenEmpty} onChange={(hideWhenEmpty) => patch({ hideWhenEmpty })} />
            <p className="rg-hint">Utile pour un cadre de traduction : il disparaît avec son fond quand le texte n’existe pas.</p>
            <SwitchField label="Visible" checked={first.visible} onChange={(visible) => patch({ visible })} />
            <SwitchField label="Verrouillé" checked={first.locked} onChange={(locked) => patch({ locked })} />
          </Section>
        )}
      </div>
    </>
  )
}

function TextFields({ selected, onUpdate }: Pick<CanvasInspectorProps, 'selected' | 'onUpdate'>) {
  const areaRef = useRef<HTMLTextAreaElement>(null)
  const ids = selected.map((element) => element.id)
  const text = selected.find((element) => element.text)?.text
  const set = (change: Partial<CanvasText>, burst?: string) =>
    onUpdate(ids, (element) => (element.text ? { ...element, text: { ...element.text, ...change } } : element), burst && `texte:${burst}`)

  if (!text) {
    return (
      <div className="rg-canvas-notext">
        <p>Cette forme n’a pas de texte.</p>
        <button type="button" className="rg-btn" onClick={() => onUpdate(ids, (element) => ({ ...element, text: createCanvasText({ size: 48 }) }))}>
          Ajouter un texte
        </button>
      </div>
    )
  }

  const unknown = unknownVariables(text.content)
  const insertVariable = (name: string) => {
    const area = areaRef.current
    const from = area?.selectionStart ?? text.content.length
    const to = area?.selectionEnd ?? from
    const tag = `{{${name}}}`
    set({ content: text.content.slice(0, from) + tag + text.content.slice(to) })
    window.requestAnimationFrame(() => {
      area?.focus()
      area?.setSelectionRange(from + tag.length, from + tag.length)
    })
  }
  const preset = FONT_PRESET_OPTIONS.find((item) => item.family && item.family === text.fontFamily)

  return (
    <>
      <Section title="Contenu" open>
        {selected.length === 1 ? (
          <>
            <textarea
              ref={areaRef}
              className="rg-canvas-content"
              rows={3}
              maxLength={4000}
              value={text.content}
              aria-label="Contenu du texte"
              onChange={(event) => set({ content: event.target.value }, 'contenu')}
            />
            {unknown.length > 0 ? <p className="rg-error-text">Variable inconnue : {unknown.join(', ')}. Elle restera vide.</p> : null}
            <Combobox
              fullWidth
              searchable
              searchPlaceholder="Rechercher une variable…"
              ariaLabel="Insérer une variable"
              placeholder="Insérer une variable…"
              value=""
              options={CANVAS_VARIABLES.map((variable) => ({ value: variable.name, label: variable.label, description: `${variable.group} · ${variable.hint}` }))}
              onChange={insertVariable}
            />
          </>
        ) : (
          <p className="rg-hint">Sélectionnez un seul objet pour modifier son contenu.</p>
        )}
      </Section>
      <Section title="Caractères" open>
        <FontField theme={{ ...DEFAULT_THEME, fontFamily: text.fontFamily, fontPreset: preset?.id ?? 'custom' }} onChange={({ fontFamily }) => set({ fontFamily })} />
        <div className="rg-design-row">
          <button type="button" className="rg-btn rg-btn-icon" aria-pressed={text.italic} aria-label="Italique" data-tip="Italique" onClick={() => set({ italic: !text.italic })}>
            <Italic className="rg-icon-sm" />
          </button>
          <button type="button" className="rg-btn rg-btn-icon" aria-pressed={text.underline} aria-label="Souligné" data-tip="Souligné" onClick={() => set({ underline: !text.underline })}>
            <Underline className="rg-icon-sm" />
          </button>
          <SegmentField
            label="Casse"
            value={text.casing}
            options={[
              { value: 'none', label: 'Normal' },
              { value: 'upper', label: 'AA' },
              { value: 'lower', label: 'aa' },
              { value: 'title', label: 'Aa' },
            ]}
            onChange={(casing) => set({ casing })}
          />
        </div>
        <ColorField label="Couleur" value={text.color} onChange={(color) => set({ color }, 'color')} />
        <SliderField label="Taille" value={text.size} min={12} max={400} unit="px" onChange={(size) => set({ size }, 'size')} />
        <SliderField label="Graisse" value={text.weight} min={300} max={800} step={100} onChange={(weight) => set({ weight }, 'weight')} />
        <SliderField label="Interligne" value={text.lineHeight} min={0.8} max={2.2} step={0.05} onChange={(lineHeight) => set({ lineHeight }, 'lineHeight')} />
        <SliderField label="Espacement" value={text.letterSpacing} min={-0.05} max={0.4} step={0.01} unit="em" onChange={(letterSpacing) => set({ letterSpacing }, 'letterSpacing')} />
      </Section>
      <Section title="Dans le cadre" open>
        <div className="rg-design-row">
          <IconSegment label="Alignement du texte" value={text.align} options={TEXT_ALIGN} onChange={(align) => set({ align })} />
          <IconSegment label="Position du texte dans le cadre" value={text.valign} options={TEXT_VALIGN} onChange={(valign) => set({ valign })} />
        </div>
        <SegmentField
          label="Ajustement du texte"
          value={text.fit}
          options={[
            { value: 'none', label: 'Taille fixe' },
            { value: 'shrink', label: 'Réduire' },
            { value: 'fill', label: 'Remplir' },
          ]}
          onChange={(fit) => set({ fit })}
        />
        <p className="rg-hint">
          {text.fit === 'none' ? 'Un texte trop long dépasse du cadre.' : text.fit === 'shrink' ? 'Un texte trop long rapetisse pour tenir.' : 'Le texte prend toute la place du cadre.'}
        </p>
        <SliderField label="Marge interne" value={text.padding} min={0} max={120} unit="px" onChange={(padding) => set({ padding }, 'padding')} />
        <SwitchField label="Limiter la longueur des lignes" checked={Boolean(text.lineLength)} onChange={(on) => set({ lineLength: on ? DEFAULT_LINE_LENGTH : null })} />
        {text.lineLength ? (
          <SliderField label="Caractères par ligne" value={text.lineLength} min={12} max={80} onChange={(lineLength) => set({ lineLength }, 'lineLength')} />
        ) : null}
      </Section>
      <Section title="Suite sous le texte">
        <SwitchField label="Annoncer la suite" checked={Boolean(text.follow)} onChange={(on) => set({ follow: on ? DEFAULT_CANVAS_FOLLOW : null })} />
        {text.follow ? (
          <>
            <ColorField label="Couleur" value={text.follow.color} onChange={(color) => set({ follow: { ...text.follow!, color } }, 'suite')} />
            <ColorField label="Chevron" value={text.follow.mark} onChange={(mark) => set({ follow: { ...text.follow!, mark } }, 'suite')} />
            <SliderField label="Taille" value={text.follow.scale} min={0.3} max={1} step={0.05} unit="%" onChange={(scale) => set({ follow: { ...text.follow!, scale } }, 'suite')} />
          </>
        ) : null}
        <p className="rg-hint">Pour l’équipe : la suite d’un chant sur toute sortie, celle d’un verset sur un retour scène.</p>
      </Section>
      <Section title="Contour du texte">
        <SliderField label="Épaisseur" value={text.outlineWidth} min={0} max={12} step={0.5} unit="px" onChange={(outlineWidth) => set({ outlineWidth }, 'outline')} />
        <ColorField label="Couleur" value={text.outlineColor} onChange={(outlineColor) => set({ outlineColor }, 'outline')} />
      </Section>
      <Section title="Ombre du texte">
        <ShadowFields shadow={text.shadow} onChange={(shadow, burst) => set({ shadow }, burst)} />
      </Section>
      <Section title="Fond derrière les lignes">
        <SwitchField label="Surligner chaque ligne" checked={Boolean(text.lineFill)} onChange={(on) => set({ lineFill: on ? { color: '#000000', opacity: 0.7 } : null })} />
        {text.lineFill ? (
          <>
            <ColorField label="Couleur" value={text.lineFill.color} onChange={(color) => set({ lineFill: { ...text.lineFill!, color } }, 'lineFill')} />
            <SliderField label="Opacité" value={text.lineFill.opacity} min={0} max={1} step={0.05} unit="%" onChange={(opacity) => set({ lineFill: { ...text.lineFill!, opacity } }, 'lineFill')} />
          </>
        ) : null}
      </Section>
    </>
  )
}

// --- Champs ---------------------------------------------------------------------------------

interface IconSegmentProps<T extends string> {
  label: string
  value: T
  options: Array<{ value: T; label: string; Icon: LucideIcon }>
  onChange: (value: T) => void
}

function IconSegment<T extends string>({ label, value, options, onChange }: IconSegmentProps<T>) {
  return (
    <div className="rg-segment rg-segment-sm" role="group" aria-label={label}>
      {options.map(({ value: option, label: name, Icon }) => (
        <button key={option} type="button" data-tip={name} aria-label={name} aria-pressed={option === value} onClick={() => onChange(option)}>
          <Icon className="rg-icon-sm" />
        </button>
      ))}
    </div>
  )
}

interface NumberFieldProps {
  label: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
}

function NumberField({ label, value, min, max, onChange }: NumberFieldProps) {
  /** Saisie en cours : « 1 » reste affiché en attendant « 1920 ». */
  const [typed, setTyped] = useState<string | null>(null)
  return (
    <label>
      <span>{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        value={typed ?? Math.round(value)}
        onChange={(event) => {
          setTyped(event.target.value)
          const next = event.target.valueAsNumber
          if (next >= min && next <= max) onChange(next)
        }}
        onBlur={() => setTyped(null)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === 'Escape') event.currentTarget.blur()
        }}
      />
    </label>
  )
}

const FILL_TYPES = [
  { value: 'none', label: 'Aucun' },
  { value: 'solid', label: 'Couleur' },
  { value: 'gradient', label: 'Dégradé' },
  { value: 'image', label: 'Média' },
] as const

interface FillFieldsProps {
  fill: CanvasFill
  allowNone?: boolean
  onChange: (fill: CanvasFill, burst?: string) => void
}

function FillFields({ fill, allowNone = true, onChange }: FillFieldsProps) {
  const opacity = fill.type === 'none' ? 1 : fill.opacity
  const { pickImage } = useDialogs()
  const color = fill.type === 'solid' ? fill.color : fill.type === 'gradient' ? fill.from : '#3b6fb6'

  const pickType = (type: CanvasFill['type']) => {
    if (type === fill.type) return
    if (type === 'image') void chooseImage()
    else if (type === 'none') onChange({ type })
    else if (type === 'solid') onChange({ type, color, opacity })
    else onChange({ type, from: color, to: '#0b1120', angle: 160, opacity })
  }
  const chooseImage = async () => {
    const url = await pickImage()
    if (url) onChange({ ...(fill.type === 'image' ? fill : { type: 'image', fit: 'cover', opacity }), url })
  }

  return (
    <>
      <SegmentField label="Type de remplissage" value={fill.type} options={FILL_TYPES.filter((item) => allowNone || item.value !== 'none')} onChange={pickType} />
      {fill.type === 'solid' ? <ColorField label="Couleur" value={fill.color} onChange={(next) => onChange({ ...fill, color: next }, 'fill')} /> : null}
      {fill.type === 'gradient' ? (
        <>
          <ColorField label="Départ" value={fill.from} onChange={(from) => onChange({ ...fill, from }, 'fill')} />
          <ColorField label="Arrivée" value={fill.to} onChange={(to) => onChange({ ...fill, to }, 'fill')} />
          <SliderField label="Direction" value={fill.angle} min={0} max={360} step={5} unit="°" onChange={(angle) => onChange({ ...fill, angle }, 'fill')} />
        </>
      ) : null}
      {fill.type === 'image' ? (
        <>
          <MediaThumb className="rg-design-image" url={fill.url} />
          <button type="button" className="rg-btn" onClick={() => void chooseImage()}>
            <ImagePlus className="rg-icon-sm" aria-hidden="true" />
            Remplacer
          </button>
          <SegmentField
            label="Ajustement de l'image"
            value={fill.fit}
            options={[
              { value: 'cover', label: 'Remplir' },
              { value: 'contain', label: 'Entière' },
              { value: 'fill', label: 'Étirer' },
            ]}
            onChange={(fit) => onChange({ ...fill, fit })}
          />
        </>
      ) : null}
      {fill.type === 'image' ? <ImageBlurFields url={fill.url} blur={fill.imageBlur} onChange={(imageBlur, burst) => onChange({ ...fill, imageBlur }, burst)} /> : null}
      {fill.type === 'image' ? <ImageAdjustFields adjust={fill.adjust} onChange={(adjust, burst) => onChange({ ...fill, adjust }, burst)} /> : null}
      {fill.type === 'none' ? null : (
        <SliderField label="Opacité du fond" value={fill.opacity} min={0} max={1} step={0.05} unit="%" onChange={(next) => onChange({ ...fill, opacity: next }, 'fill')} />
      )}
    </>
  )
}

function ShadowFields({ shadow, onChange }: { shadow: CanvasShadow | null; onChange: (shadow: CanvasShadow | null, burst?: string) => void }) {
  const set = (change: Partial<CanvasShadow>) => shadow && onChange({ ...shadow, ...change }, 'ombre')
  return (
    <>
      <SwitchField label="Afficher une ombre" checked={Boolean(shadow)} onChange={(on) => onChange(on ? DEFAULT_CANVAS_SHADOW : null)} />
      {shadow ? (
        <>
          <ColorField label="Couleur" value={shadow.color} onChange={(color) => set({ color })} />
          <SliderField label="Opacité" value={shadow.opacity} min={0} max={1} step={0.05} unit="%" onChange={(opacity) => set({ opacity })} />
          <SliderField label="Flou" value={shadow.blur} min={0} max={100} unit="px" onChange={(blur) => set({ blur })} />
          <SliderField label="Horizontal" value={shadow.x} min={-60} max={60} unit="px" onChange={(x) => set({ x })} />
          <SliderField label="Vertical" value={shadow.y} min={-60} max={60} unit="px" onChange={(y) => set({ y })} />
        </>
      ) : null}
    </>
  )
}
