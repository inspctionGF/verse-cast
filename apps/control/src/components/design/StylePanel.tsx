import { AlignCenter, AlignLeft, AlignRight, CaseUpper, Italic, Link2, Play, Unlink } from 'lucide-react'
import {
  applyTextShadowParams,
  DEFAULT_REFERENCE_BOX,
  DEFAULT_REFERENCE_BOX_LAYOUT,
  DEFAULT_VERSE_CONTAINER,
  DEFAULT_VERSE_CONTAINER_LAYOUT,
  getActiveBackgroundVariant,
  getTextShadowParams,
  getVerseContainerContents,
  updateActiveVariantField,
  verseContentBoxWithoutLayout,
  VERSE_PLACEMENT_OPTIONS,
  type ContentKind,
  type SongCreditsStyle,
  type ThemeConfig,
  type VersePlacement,
} from '@verse-cast/shared'
import { Combobox } from '../Combobox'
import { BackgroundFields } from './BackgroundFields'
import { ElementFields } from './ElementFields'
import { BoxFields, ColorField, LayoutFields, Section, SegmentField, SliderField, SwitchField } from './fields'
import { FontField } from './FontField'

interface StylePanelProps {
  kind: ContentKind
  /** Style complet du contenu modifié. */
  style: ThemeConfig
  songSeparate: boolean
  onChange: (style: ThemeConfig, burst?: string) => void
  onSeparate: () => void
  onFollowVerses: () => void
  onPlayTransition: () => void
}

const PLACEMENT_GRID: VersePlacement[] = [
  'top-left',
  'upper-third',
  'top-right',
  'center',
  'bottom-left',
  'lower-third',
  'bottom-right',
  'lower-bar',
]

const ALIGNMENTS = [
  { value: 'left', label: 'Aligner à gauche', icon: AlignLeft },
  { value: 'center', label: 'Centrer', icon: AlignCenter },
  { value: 'right', label: 'Aligner à droite', icon: AlignRight },
] as const

const READABILITY = [
  { label: 'Aucun', outline: 0, shadow: { offsetX: 0, offsetY: 0, blur: 0, opacity: 0 } },
  { label: 'Doux', outline: 0, shadow: { offsetX: 0, offsetY: 2, blur: 24, opacity: 0.6 } },
  { label: 'Sur vidéo', outline: 0, shadow: { offsetX: 0, offsetY: 4, blur: 32, opacity: 0.85 } },
  { label: 'Contour', outline: 3, shadow: { offsetX: 0, offsetY: 2, blur: 12, opacity: 0.6 } },
] as const

const CREDIT_SLIDES: Array<{ value: SongCreditsStyle['show']; label: string }> = [
  { value: 'off', label: 'Jamais' },
  { value: 'first', label: 'Première diapositive' },
  { value: 'last', label: 'Dernière diapositive' },
  { value: 'both', label: 'Première et dernière' },
  { value: 'always', label: 'Toutes les diapositives' },
]

export function StylePanel({ kind, style, songSeparate, onChange, onSeparate, onFollowVerses, onPlayTransition }: StylePanelProps) {
  const song = kind === 'song'
  const shadow = getTextShadowParams(style)
  const background = getActiveBackgroundVariant(style)
  const referenceBox = style.referenceBox ?? { ...verseContentBoxWithoutLayout(DEFAULT_REFERENCE_BOX), enabled: false }
  const frame = style.verseContainer ?? { ...DEFAULT_VERSE_CONTAINER, enabled: false }
  const frameContents = getVerseContainerContents(frame)
  const credits: SongCreditsStyle = style.songCredits ?? { show: 'off', align: 'center', size: 20 }
  const placement = style.versePlacement ?? 'center'
  const heading = song ? 'Titre du chant' : 'Référence biblique'

  const set = (patch: Partial<ThemeConfig>, burst?: string) => onChange({ ...style, ...patch }, burst)
  /** Curseurs et couleurs : tout le geste ne compte que pour une annulation. */
  const slide = <K extends keyof ThemeConfig>(key: K) => (value: ThemeConfig[K]) =>
    set({ [key]: value } as Partial<ThemeConfig>, key)
  const setBar = (field: 'lowerThirdBar' | 'lowerThirdBarOpacity' | 'lowerThirdBarColor', value: boolean | number | string) =>
    onChange(updateActiveVariantField(style, field, value as never), field)

  return (
    <aside className="rg-panel rg-design-style" aria-label={song ? 'Style des chants' : 'Style des versets'}>
      <header className="rg-panel-head">
        <h2 className="rg-label">{song ? 'Style des chants' : 'Style des versets'}</h2>
      </header>
      <div className="rg-inspector-body vc-scroll">
        {song ? (
          <div className="rg-design-link">
            {songSeparate ? <Unlink className="rg-icon" aria-hidden="true" /> : <Link2 className="rg-icon" aria-hidden="true" />}
            <p>
              {songSeparate
                ? 'Les chants ont leur propre style. Les versets ne changent plus ici.'
                : 'Les chants reprennent le style des versets. Le premier réglage modifié les sépare.'}
            </p>
            <button type="button" className="rg-btn" onClick={songSeparate ? onFollowVerses : onSeparate}>
              {songSeparate ? 'Suivre les versets' : 'Séparer'}
            </button>
          </div>
        ) : null}

        <Section title="Position" open>
          <div className="rg-placement" role="group" aria-label="Position du texte">
            {PLACEMENT_GRID.map((id) => {
              const label = VERSE_PLACEMENT_OPTIONS.find((item) => item.id === id)!.label
              return (
                <button key={id} type="button" data-place={id} data-tip={label} aria-label={label} aria-pressed={placement === id} onClick={() => set({ versePlacement: id })} />
              )
            })}
          </div>
          <div className="rg-design-row">
            <div className="rg-segment rg-segment-sm" role="group" aria-label="Alignement du texte">
              {ALIGNMENTS.map(({ value, label, icon: Icon }) => (
                <button key={value} type="button" data-tip={label} aria-label={label} aria-pressed={(style.textAlign ?? 'center') === value} onClick={() => set({ textAlign: value })}>
                  <Icon className="rg-icon-sm" />
                </button>
              ))}
            </div>
            <span className="rg-hint">{VERSE_PLACEMENT_OPTIONS.find((item) => item.id === placement)?.label}</span>
          </div>
          <SliderField label="Largeur du texte" value={style.contentMaxWidth ?? 88} min={40} max={100} unit="%" onChange={slide('contentMaxWidth')} />
          <SliderField label="Marge des côtés" value={style.safePaddingX ?? 80} min={0} max={200} step={4} unit="px" onChange={slide('safePaddingX')} />
          <SliderField label="Marge haut et bas" value={style.safePaddingY ?? 96} min={0} max={200} step={4} unit="px" onChange={slide('safePaddingY')} />
          {placement === 'lower-third' || placement === 'lower-bar' ? (
            <>
              {placement === 'lower-third' ? (
                <SwitchField label="Bandeau derrière le texte" checked={Boolean(background.lowerThirdBar)} onChange={(value) => setBar('lowerThirdBar', value)} />
              ) : null}
              {placement === 'lower-bar' || background.lowerThirdBar ? (
                <>
                  <ColorField label="Couleur du bandeau" value={background.lowerThirdBarColor ?? '#000000'} onChange={(value) => setBar('lowerThirdBarColor', value)} />
                  <SliderField label="Opacité du bandeau" value={background.lowerThirdBarOpacity ?? 0.55} min={0} max={1} step={0.05} unit="%" onChange={(value) => setBar('lowerThirdBarOpacity', value)} />
                </>
              ) : null}
            </>
          ) : null}
        </Section>

        <Section title="Texte" open>
          <FontField theme={style} onChange={(patch) => set(patch)} />
          <div className="rg-design-row">
            <button type="button" className="rg-btn" aria-pressed={Boolean(style.uppercase)} onClick={() => set({ uppercase: !style.uppercase })}>
              <CaseUpper className="rg-icon-sm" aria-hidden="true" />
              Majuscules
            </button>
            <button type="button" className="rg-btn" aria-pressed={Boolean(style.italic)} onClick={() => set({ italic: !style.italic })}>
              <Italic className="rg-icon-sm" aria-hidden="true" />
              Italique
            </button>
          </div>
          <ColorField label="Couleur" value={style.textColor} onChange={slide('textColor')} />
          <SliderField label="Taille" value={style.fontSize} min={24} max={140} unit="px" onChange={slide('fontSize')} />
          <SliderField label="Graisse" value={style.fontWeight} min={300} max={800} step={100} onChange={slide('fontWeight')} />
          <SliderField label="Interligne" value={style.lineHeight} min={0.9} max={2} step={0.05} onChange={slide('lineHeight')} />
          <SliderField label="Espacement" value={style.letterSpacing ?? 0} min={-0.05} max={0.2} step={0.01} unit="em" onChange={slide('letterSpacing')} />
          <SwitchField label="Réduire si ça dépasse" checked={style.autoFit !== false} onChange={(autoFit) => set({ autoFit })} />
        </Section>

        <Section title="Lisibilité" open>
          <div className="rg-segment rg-segment-sm" role="group" aria-label="Effets prêts à l'emploi">
            {READABILITY.map((preset) => (
              <button
                key={preset.label}
                type="button"
                aria-pressed={
                  (style.outlineWidth ?? 0) === preset.outline &&
                  Object.entries(preset.shadow).every(([key, value]) => shadow[key as keyof typeof preset.shadow] === value)
                }
                onClick={() => onChange({ ...applyTextShadowParams(style, preset.shadow), outlineWidth: preset.outline })}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <SliderField label="Contour" value={style.outlineWidth ?? 0} min={0} max={12} step={0.5} unit="px" onChange={slide('outlineWidth')} />
          {(style.outlineWidth ?? 0) > 0 ? <ColorField label="Couleur du contour" value={style.outlineColor ?? '#000000'} onChange={slide('outlineColor')} /> : null}
          <SliderField label="Ombre" value={shadow.opacity} min={0} max={1} step={0.05} unit="%" onChange={(opacity) => onChange(applyTextShadowParams(style, { opacity }), 'ombre')} />
          {shadow.opacity > 0 ? (
            <>
              <SliderField label="Flou de l'ombre" value={shadow.blur} min={0} max={64} unit="px" onChange={(blur) => onChange(applyTextShadowParams(style, { blur }), 'ombre')} />
              <SliderField label="Décalage horizontal" value={shadow.offsetX} min={-30} max={30} unit="px" onChange={(offsetX) => onChange(applyTextShadowParams(style, { offsetX }), 'ombre')} />
              <SliderField label="Décalage vertical" value={shadow.offsetY} min={-30} max={30} unit="px" onChange={(offsetY) => onChange(applyTextShadowParams(style, { offsetY }), 'ombre')} />
              <ColorField label="Couleur de l'ombre" value={shadow.color} onChange={(color) => onChange(applyTextShadowParams(style, { color }), 'ombre')} />
            </>
          ) : null}
        </Section>

        <Section title="Fond" open>
          <BackgroundFields theme={style} onChange={onChange} />
        </Section>

        <Section title={heading}>
          <SwitchField label={song ? 'Afficher le titre' : 'Afficher la référence'} checked={style.showReference !== false} onChange={(showReference) => set({ showReference })} />
          {style.showReference !== false ? (
            <>
              <ColorField label="Couleur" value={style.referenceColor} onChange={slide('referenceColor')} />
              <SliderField label="Taille" value={style.referenceScale ?? 1} min={0.4} max={1.5} step={0.05} unit="%" onChange={slide('referenceScale')} />
              <SwitchField
                label="Cadre coloré"
                checked={Boolean(referenceBox.enabled)}
                onChange={(enabled) => set({ referenceBox: { ...referenceBox, enabled, layout: enabled ? referenceBox.layout : undefined } })}
              />
              {referenceBox.enabled ? (
                <>
                  <BoxFields box={referenceBox} onChange={(patch) => set({ referenceBox: { ...referenceBox, ...patch } }, 'referenceBox')} />
                  <SwitchField
                    label="Position libre"
                    checked={Boolean(referenceBox.layout)}
                    onChange={(free) => set({ referenceBox: { ...referenceBox, layout: free ? DEFAULT_REFERENCE_BOX_LAYOUT : undefined } })}
                  />
                  {referenceBox.layout ? <LayoutFields layout={referenceBox.layout} onChange={(layout) => set({ referenceBox: { ...referenceBox, layout } }, 'referenceBox')} /> : null}
                </>
              ) : null}
            </>
          ) : null}
          {song ? null : (
            <SwitchField label="Sigle de la traduction" checked={style.showTranslationBadge !== false} onChange={(showTranslationBadge) => set({ showTranslationBadge })} />
          )}
        </Section>

        <Section title="Deuxième langue">
          <SliderField label="Taille" value={style.secondaryScale ?? 1} min={0.4} max={1.5} step={0.05} unit="%" onChange={slide('secondaryScale')} />
          <SwitchField label="Couleur différente" checked={Boolean(style.secondaryColor)} onChange={(own) => set({ secondaryColor: own ? style.referenceColor : null })} />
          {style.secondaryColor ? <ColorField label="Couleur" value={style.secondaryColor} onChange={slide('secondaryColor')} /> : null}
        </Section>

        {song ? (
          <Section title="Crédits et CCLI">
            <div className="rg-form-row">
              <span>Afficher sur</span>
              <Combobox
                fullWidth
                ariaLabel="Diapositives avec les crédits"
                value={credits.show}
                options={CREDIT_SLIDES}
                onChange={(show) => set({ songCredits: { ...credits, show: show as SongCreditsStyle['show'] } })}
              />
            </div>
            {credits.show === 'off' ? null : (
              <>
                <SegmentField
                  label="Alignement des crédits"
                  value={credits.align}
                  options={[
                    { value: 'left', label: 'Gauche' },
                    { value: 'center', label: 'Centre' },
                    { value: 'right', label: 'Droite' },
                  ]}
                  onChange={(align) => set({ songCredits: { ...credits, align } })}
                />
                <SliderField label="Taille" value={credits.size} min={12} max={40} unit="px" onChange={(size) => set({ songCredits: { ...credits, size } }, 'songCredits')} />
                <div className="rg-field">
                  <input
                    value={credits.license ?? ''}
                    maxLength={40}
                    placeholder="N° de licence CCLI de l'église"
                    aria-label="Numéro de licence CCLI de l'église"
                    onChange={(event) => set({ songCredits: { ...credits, license: event.target.value } }, 'songCredits')}
                  />
                </div>
                <p className="rg-hint">Laissez vide pour utiliser la licence des Préférences, onglet Chants.</p>
              </>
            )}
          </Section>
        ) : null}

        <Section title="Cadre du texte">
          <SwitchField label="Afficher un cadre" checked={Boolean(frame.enabled)} onChange={(enabled) => set({ verseContainer: { ...frame, enabled } })} />
          {frame.enabled ? (
            <>
              <SwitchField
                label={song ? 'Titre dans le cadre' : 'Référence dans le cadre'}
                checked={frameContents.includes('reference')}
                onChange={(inside) =>
                  set({ verseContainer: { ...frame, contents: inside ? ['reference', ...frameContents] : frameContents.filter((item) => item !== 'reference') } })
                }
              />
              <BoxFields box={frame} onChange={(patch) => set({ verseContainer: { ...frame, ...patch } }, 'verseContainer')} />
              <SliderField label="Espace interne" value={frame.gap ?? 12} min={0} max={48} step={2} unit="px" onChange={(gap) => set({ verseContainer: { ...frame, gap } }, 'verseContainer')} />
              <SwitchField
                label="Position libre"
                checked={Boolean(frame.layout)}
                onChange={(free) => set({ verseContainer: { ...frame, layout: free ? DEFAULT_VERSE_CONTAINER_LAYOUT : undefined } })}
              />
              {frame.layout ? <LayoutFields layout={frame.layout} onChange={(layout) => set({ verseContainer: { ...frame, layout } }, 'verseContainer')} /> : null}
            </>
          ) : null}
        </Section>

        <Section title="Textes et logo">
          <ElementFields theme={style} onChange={set} />
        </Section>

        <Section title="Transition">
          <SegmentField
            label="Type de transition"
            value={style.transitionType ?? 'fade'}
            options={[
              { value: 'fade', label: 'Fondu' },
              { value: 'slide', label: 'Glissement' },
            ]}
            onChange={(transitionType) => set({ transitionType })}
          />
          <SliderField label="Durée" value={style.transitionMs} min={0} max={1500} step={50} unit="ms" onChange={slide('transitionMs')} />
          <button type="button" className="rg-btn" onClick={onPlayTransition}>
            <Play className="rg-icon-sm" aria-hidden="true" />
            Voir la transition
          </button>
        </Section>
      </div>
    </aside>
  )
}
