import { Copy, ImagePlus, SlidersHorizontal, Trash2 } from 'lucide-react'
import {
  cardLabel,
  MAX_CARD_TEXT,
  MAX_CARD_TITLE,
  serviceItemKind,
  type AgendaVerseItem,
  type SlideCard,
  type StageConfig,
  type Translation,
} from '@verse-cast/shared'
import { Combobox } from '../Combobox'
import { MediaThumb } from '../MediaThumb'
import { Switch } from '../regie/Switch'

interface ServiceItemPanelProps {
  item: AgendaVerseItem
  problem?: string
  stages: StageConfig[]
  translations: Array<Pick<Translation, 'code' | 'name'>>
  onChange: (patch: Partial<AgendaVerseItem>) => void
  onPickMedia: () => Promise<string | null>
  onDuplicate: () => void
  onRemove: () => void
}

const TITLES = { section: 'Partie', step: 'Temps', card: 'Annonce', song: 'Chant', verse: 'Verset' } as const

/** Réglages de l'élément choisi dans le service. */
export function ServiceItemPanel({ item, problem, stages, translations, onChange, onPickMedia, onDuplicate, onRemove }: ServiceItemPanelProps) {
  const kind = serviceItemKind(item)
  const { card } = item

  // Le nom affiché dans la liste suit le titre de l'annonce.
  const changeCard = (patch: Partial<SlideCard>) => {
    const next = { ...card!, ...patch }
    onChange({ card: next, reference: cardLabel(next) })
  }

  const toggleStage = (id: string) => {
    const chosen = item.stageIds?.length ? item.stageIds : stages.map((stage) => stage.id)
    const next = chosen.includes(id) ? chosen.filter((stageId) => stageId !== id) : [...chosen, id]
    if (next.length === 0) return
    onChange({ stageIds: next.length === stages.length ? undefined : next })
  }

  const versions = translations.map(({ code, name }) => ({ value: code, label: code, description: name }))
  const otherVersions = versions.filter(({ value }) => value !== item.translation)

  return (
    <div className="rg-panel rg-inspector">
      <header className="rg-panel-head">
        <SlidersHorizontal className="rg-icon-sm" aria-hidden="true" />
        <h2 className="rg-label">{card?.media ? 'Média' : TITLES[kind]}</h2>
        <span className="rg-spacer" />
        <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" data-tip="Dupliquer" aria-label="Dupliquer cet élément" onClick={onDuplicate}>
          <Copy className="rg-icon-sm" />
        </button>
        <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" data-tip="Retirer du service (Suppr)" aria-label="Retirer cet élément du service" onClick={onRemove}>
          <Trash2 className="rg-icon-sm" />
        </button>
      </header>
      <div className="rg-inspector-body vc-scroll">
        <div className="rg-service-form">
          {problem ? <p className="rg-error-text">{problem}</p> : null}

          {item.kind ? (
            <label>
              <span>{item.kind === 'section' ? 'Nom de la partie' : 'Nom'}</span>
              <input value={item.reference} maxLength={120} onChange={(event) => event.target.value && onChange({ reference: event.target.value })} />
            </label>
          ) : card ? (
            <label>
              <span>{card.media ? 'Nom' : 'Titre'}</span>
              <input value={card.title} maxLength={MAX_CARD_TITLE} onChange={(event) => changeCard({ title: event.target.value })} />
            </label>
          ) : (
            <h3>{item.reference}</h3>
          )}

          {card && !card.media ? (
            <label>
              <span>Texte affiché</span>
              <textarea value={card.text} rows={5} maxLength={MAX_CARD_TEXT} placeholder="Dimanche prochain après le culte" onChange={(event) => changeCard({ text: event.target.value })} />
            </label>
          ) : null}

          {card?.media ? (
            <>
              <div className="rg-service-media">
                <MediaThumb url={card.media.url} />
              </div>
              <button type="button" className="rg-btn" onClick={() => void onPickMedia().then((url) => url && changeCard({ media: { ...card.media!, url } }))}>
                <ImagePlus className="rg-icon-sm" aria-hidden="true" />
                Changer de fichier
              </button>
              <div className="rg-form-row">
                <span>Remplir l’écran, quitte à rogner</span>
                <Switch checked={card.media.fit === 'cover'} label="Remplir l’écran" onChange={(cover) => changeCard({ media: { ...card.media!, fit: cover ? 'cover' : 'contain' } })} />
              </div>
              <p className="rg-hint">Une vidéo passe en boucle et sans son.</p>
            </>
          ) : null}

          {kind === 'verse' ? (
            <>
              <div className="rg-form-row">
                <span>Traduction</span>
                <Combobox value={item.translation} options={versions} ariaLabel="Traduction du verset" onChange={(translation) => onChange({ translation })} />
              </div>
              <div className="rg-form-row">
                <span>Double langue</span>
                <Switch
                  checked={item.dual}
                  label="Double langue"
                  disabled={otherVersions.length === 0}
                  onChange={(dual) => onChange({ dual, secondaryTranslation: dual ? (item.secondaryTranslation ?? otherVersions[0]!.value) : undefined })}
                />
              </div>
              {item.dual ? (
                <div className="rg-form-row">
                  <span>Seconde</span>
                  <Combobox value={item.secondaryTranslation ?? ''} options={otherVersions} ariaLabel="Seconde traduction" onChange={(secondaryTranslation) => onChange({ secondaryTranslation })} />
                </div>
              ) : null}
            </>
          ) : null}
          {kind === 'song' ? (
            <div className="rg-form-row">
              <span>Avec traduction</span>
              <Switch checked={item.dual} label="Avec traduction" onChange={(dual) => onChange({ dual })} />
            </div>
          ) : null}

          {item.kind === 'section' ? null : (
            <label>
              <span>Note pour l’opérateur, jamais projetée</span>
              <textarea value={item.note ?? ''} rows={2} maxLength={500} placeholder="Assemblée debout, enchaîner sans pause…" onChange={(event) => onChange({ note: event.target.value || undefined })} />
            </label>
          )}

          {!item.kind && stages.length > 1 ? (
            <fieldset>
              <legend>Écrans</legend>
              <div className="rg-service-stages">
                {stages.map((stage) => (
                  <button key={stage.id} type="button" className="rg-btn" aria-pressed={!item.stageIds?.length || item.stageIds.includes(stage.id)} onClick={() => toggleStage(stage.id)}>
                    {stage.name}
                  </button>
                ))}
              </div>
            </fieldset>
          ) : null}
        </div>
      </div>
    </div>
  )
}
