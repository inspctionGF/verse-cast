import { ChevronRight, ListPlus, Palette, SlidersHorizontal, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { withThemeBackground, type StageConfig, type ThemePreset, type VersePayload } from '@verse-cast/shared'
import { Combobox } from '../Combobox'
import { ShortcutKeys } from './ShortcutKeys'
import { Switch } from './Switch'
import { SHORTCUTS } from './shortcuts'

export interface InspectorContent {
  translation: string
  dual: boolean
  secondaryTranslation: string
}

interface InspectorProps {
  reference: string | null
  /** L'aperçu est un chant : les traductions bibliques ne s'appliquent pas. */
  isSong: boolean
  /** Annonce ou média : ni traduction, ni double langue. */
  isCard: boolean
  /** Où va l'élément ajouté : le déroulé du Direct, ou le service en préparation. */
  destination: 'déroulé' | 'service'
  verses: VersePayload[]
  loading: boolean
  error: string | null
  content: InspectorContent
  inQueue: boolean
  /** Passage découpé en plusieurs écrans, dont l'aperçu montre le numéro `page`. */
  passage: { reference: string; page: number; pages: number } | null
  busy: boolean
  translations: Array<{ code: string; name: string }>
  stage: StageConfig | undefined
  themePresets: ThemePreset[]
  onContentChange: (patch: Partial<InspectorContent>) => void
  onQueue: () => void
  onClear: () => void
  onUpdateStage: (stageId: string, patch: Partial<StageConfig>) => void
  onCustomizeStage: (stageId: string) => void
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="rg-section" open>
      <summary className="rg-label">
        <ChevronRight className="rg-icon-sm rg-chevron" aria-hidden="true" />
        {title}
      </summary>
      <div className="rg-section-body">{children}</div>
    </details>
  )
}

export function Inspector({
  reference,
  isSong,
  isCard,
  destination,
  verses,
  loading,
  error,
  content,
  inQueue,
  passage,
  busy,
  translations,
  stage,
  themePresets,
  onContentChange,
  onQueue,
  onClear,
  onUpdateStage,
  onCustomizeStage,
}: InspectorProps) {
  const translationOptions = translations.map((item) => ({
    value: item.code,
    label: item.code,
    description: item.name,
  }))
  const secondaryOptions = translationOptions.filter((item) => item.value !== content.translation)

  return (
    <div className="rg-panel rg-inspector">
      <header className="rg-panel-head">
        <SlidersHorizontal className="rg-icon-sm" aria-hidden="true" />
        <h2 className="rg-label">Inspecteur</h2>
      </header>
      <div className="rg-inspector-body vc-scroll">
        {reference ? (
          <div className="rg-inspector-verse">
            <div className="rg-inspector-title">
              <h3>{reference}</h3>
              <button
                type="button"
                className="rg-btn rg-btn-icon rg-btn-quiet"
                aria-label="Retirer de l'aperçu"
                data-tip="Retirer de l'aperçu"
                onClick={onClear}
              >
                <X className="rg-icon-sm" />
              </button>
            </div>
            {passage ? (
              <p className="rg-hint">
                Passage {passage.reference} · écran {passage.page} sur {passage.pages}
              </p>
            ) : null}
            {error ? <p className="rg-error-text">{error}</p> : null}
            <div className="rg-reading" data-song={isSong || undefined} data-loading={loading || undefined}>
              {verses.map((verse, index) => (
                <p key={`${verse.translationCode}-${verse.verse}-${index}`}>{verse.text}</p>
              ))}
            </div>
            <button
              type="button"
              className="rg-btn"
              disabled={busy || (inQueue && Boolean(passage)) || Boolean(error)}
              onClick={onQueue}
            >
              <ListPlus className="rg-icon-sm" aria-hidden="true" />
              {inQueue ? (passage ? 'Déjà dans le déroulé' : 'Ajouter encore au déroulé') : passage ? `Ajouter les ${passage.pages} écrans au ${destination}` : `Ajouter au ${destination}`}
              {inQueue ? null : <kbd>Q</kbd>}
            </button>
          </div>
        ) : (
          <p className="rg-inspector-hint">
            Rien en aperçu. Tapez une référence ou cliquez une diapositive.
          </p>
        )}

        {isCard ? null : <Section title="Traduction">
          {isSong ? null : (
            <div className="rg-form-row">
              <span>Principale</span>
              <Combobox
                value={content.translation}
                options={translationOptions}
                ariaLabel="Traduction principale"
                onChange={(translation) => onContentChange({ translation })}
              />
            </div>
          )}
          <div className="rg-form-row">
            <span>{isSong ? 'Afficher la traduction' : 'Double langue'}</span>
            <Switch
              checked={content.dual}
              label={isSong ? 'Afficher la traduction des paroles' : 'Afficher deux traductions'}
              onChange={(dual) => onContentChange({ dual })}
            />
          </div>
          {content.dual && !isSong ? (
            <div className="rg-form-row">
              <span>Seconde</span>
              <Combobox
                value={content.secondaryTranslation === content.translation ? '' : content.secondaryTranslation}
                options={secondaryOptions}
                ariaLabel="Seconde traduction"
                onChange={(secondaryTranslation) => onContentChange({ secondaryTranslation })}
              />
            </div>
          ) : null}
        </Section>}

        {stage ? (
          <Section title={`Sortie : ${stage.name}`}>
            <div className="rg-form-row">
              <span>Thème</span>
              <Combobox
                value={stage.themeId}
                options={themePresets.map((preset) => ({ value: preset.id, label: preset.name }))}
                ariaLabel={`Thème de ${stage.name}`}
                onChange={(themeId) => onUpdateStage(stage.id, { themeId })}
              />
            </div>
            {stage.screen && stage.screen.background.mode !== 'theme' && !stage.output.transparent ? (
              <div className="rg-form-row">
                <span>Le fond du thème est remplacé</span>
                <button type="button" className="rg-btn" data-tip="Retirer le fond réglé dans Sorties" onClick={() => onUpdateStage(stage.id, { screen: withThemeBackground(stage.screen!) })}>
                  Rétablir
                </button>
              </div>
            ) : null}
            <div className="rg-form-row">
              <span>Fond transparent</span>
              <Switch
                checked={stage.output.transparent}
                label={`Fond transparent pour ${stage.name}`}
                onChange={(transparent) => onUpdateStage(stage.id, { output: { ...stage.output, transparent } })}
              />
            </div>
            <button type="button" className="rg-btn" onClick={() => onCustomizeStage(stage.id)}>
              <Palette className="rg-icon-sm" aria-hidden="true" />
              Modifier dans Design
            </button>
          </Section>
        ) : null}

        {reference ? null : (
          <Section title="Raccourcis">
            <dl className="rg-shortcuts">
              {SHORTCUTS.slice(0, 7).map((item) => (
                <div key={item.label}>
                  <dt>{item.label}</dt>
                  <dd>
                    <ShortcutKeys keys={item.keys} />
                  </dd>
                </div>
              ))}
            </dl>
          </Section>
        )}
      </div>
    </div>
  )
}
