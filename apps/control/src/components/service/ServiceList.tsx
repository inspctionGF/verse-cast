import { useRef, useState } from 'react'
import { Copy, FileUp, LayoutTemplate, Play, Plus, Trash2 } from 'lucide-react'
import { SERVICE_TEMPLATES, type ServiceAgendaSummary } from '@verse-cast/shared'
import { useDialogs } from '../dialogs/DialogsProvider'
import { useServiceFile } from '../dialogs/ServiceFileProvider'

/** Point de départ d'un nouveau service : rien, un modèle fourni, ou un service existant. */
export type ServiceSource = { type: 'blank' } | { type: 'builtin'; id: string } | { type: 'agenda'; id: string }

interface ServiceListProps {
  services: ServiceAgendaSummary[]
  openId: string | null
  busy: boolean
  onOpen: (id: string) => void
  /** En Direct : charge le service dans le déroulé. */
  onLoad?: (service: ServiceAgendaSummary) => void
  onCreate: (source: ServiceSource, name: string) => void
  onToggleTemplate: (service: ServiceAgendaSummary) => void
  onDelete: (id: string) => void
}

const describe = ({ itemCount, startsAt, updatedAt }: ServiceAgendaSummary) =>
  [
    `${itemCount} élément${itemCount > 1 ? 's' : ''}`,
    startsAt ? `début ${startsAt}` : '',
    `modifié le ${new Date(updatedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`,
  ]
    .filter(Boolean)
    .join(', ')

export function ServiceList({ services, openId, busy, onOpen, onLoad, onCreate, onToggleTemplate, onDelete }: ServiceListProps) {
  const { confirm } = useDialogs()
  const openFile = useServiceFile()
  const fileRef = useRef<HTMLInputElement>(null)
  const [creating, setCreating] = useState(false)
  const templates = services.filter((service) => service.template)
  const planned = services.filter((service) => !service.template)

  const create = (source: ServiceSource, name: string) => {
    setCreating(false)
    onCreate(source, name)
  }

  const row = (service: ServiceAgendaSummary) => (
    <li key={service.id} className="rg-service-entry" data-open={openId === service.id || undefined}>
      <button type="button" className="rg-service-entry-main" aria-current={openId === service.id || undefined} disabled={busy} onClick={() => onOpen(service.id)}>
        <strong>{service.name}</strong>
        <span>{describe(service)}</span>
      </button>
      {onLoad && !service.template ? (
        <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" data-tip="Charger dans le déroulé" aria-label={`Charger ${service.name} dans le déroulé`} disabled={busy || service.itemCount === 0} onClick={() => onLoad(service)}>
          <Play className="rg-icon-sm" />
        </button>
      ) : null}
      <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" data-tip="Dupliquer" aria-label={`Dupliquer ${service.name}`} disabled={busy} onClick={() => create({ type: 'agenda', id: service.id }, service.name)}>
        <Copy className="rg-icon-sm" />
      </button>
      <button
        type="button"
        className="rg-btn rg-btn-icon rg-btn-quiet"
        data-tip={service.template ? 'Ne plus utiliser comme modèle' : 'Utiliser comme modèle'}
        aria-label={`${service.name} : modèle`}
        aria-pressed={Boolean(service.template)}
        disabled={busy}
        onClick={() => onToggleTemplate(service)}
      >
        <LayoutTemplate className="rg-icon-sm" />
      </button>
      <button
        type="button"
        className="rg-btn rg-btn-icon rg-btn-quiet"
        data-tip="Supprimer"
        aria-label={`Supprimer ${service.name}`}
        disabled={busy}
        onClick={() =>
          void confirm({ title: `Supprimer « ${service.name} » ?`, message: 'Les chants, les médias et le déroulé en cours ne changent pas.', confirmLabel: 'Supprimer', danger: true }).then(
            (accepted) => accepted && onDelete(service.id),
          )
        }
      >
        <Trash2 className="rg-icon-sm" />
      </button>
    </li>
  )

  return (
    <>
      <div className="rg-nav-tools">
        <div className="rg-song-tools">
          <button type="button" className="rg-btn" aria-expanded={creating} disabled={busy} onClick={() => setCreating(!creating)}>
            <Plus className="rg-icon-sm" aria-hidden="true" />
            Nouveau
          </button>
          <button type="button" className="rg-btn" disabled={busy} data-tip="Fichier de service .vsct, ou ancien agenda .json" onClick={() => fileRef.current?.click()}>
            <FileUp className="rg-icon-sm" aria-hidden="true" />
            Ouvrir un fichier
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".vsct,.json"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) void openFile(file)
            }}
          />
        </div>
        {creating ? (
          <ul className="rg-service-new" aria-label="Point de départ">
            <li>
              <button type="button" onClick={() => create({ type: 'blank' }, 'Nouveau service')}>
                Service vide
              </button>
            </li>
            {templates.map((service) => (
              <li key={service.id}>
                <button type="button" onClick={() => create({ type: 'agenda', id: service.id }, service.name)}>
                  {service.name}
                  <span>Votre modèle</span>
                </button>
              </li>
            ))}
            {SERVICE_TEMPLATES.map(({ id, name }) => (
              <li key={id}>
                <button type="button" onClick={() => create({ type: 'builtin', id }, name)}>
                  {name}
                  <span>Modèle fourni</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className="rg-books vc-scroll">
        {planned.length > 0 ? <ul>{planned.map(row)}</ul> : <p className="rg-empty">Aucun service préparé. Commencez par « Nouveau ».</p>}
        {templates.length > 0 ? (
          <>
            <h3 className="rg-label rg-service-group">Modèles</h3>
            <ul>{templates.map(row)}</ul>
          </>
        ) : null}
      </div>
    </>
  )
}
