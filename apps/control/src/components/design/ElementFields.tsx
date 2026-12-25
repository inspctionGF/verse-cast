import { useRef, useState } from 'react'
import { Eye, EyeOff, ImagePlus, Languages, Trash2, Type, type LucideIcon } from 'lucide-react'
import {
  createEmptyContentPane,
  DEFAULT_REFERENCE_BOX,
  getOverlayContentPanes,
  verseContentBoxWithoutLayout,
  type ContentPane,
  type ContentPaneType,
  type ThemeConfig,
} from '@verse-cast/shared'
import { uploadImage } from '../../lib/upload-image'
import { BoxFields, LayoutFields, SliderField, SwitchField } from './fields'

interface ElementFieldsProps {
  theme: ThemeConfig
  onChange: (patch: Partial<ThemeConfig>, burst?: string) => void
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void
}

const NAMES: Partial<Record<ContentPaneType, string>> = {
  'static-text': 'Texte',
  'translation-badge': 'Traduction',
  watermark: 'Logo',
}

/** Textes et logo posés sur la scène, indépendants du texte affiché. */
export function ElementFields({ theme, onChange, notify }: ElementFieldsProps) {
  const panes = getOverlayContentPanes(theme.contentPanes)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const selected = panes.find((pane) => pane.id === selectedId) ?? null
  const box = selected?.box ?? { ...DEFAULT_REFERENCE_BOX, enabled: false }
  const has = (type: ContentPaneType) => panes.some((pane) => pane.type === type)

  const update = (id: string, patch: Partial<ContentPane>, burst?: string) =>
    onChange({ contentPanes: panes.map((pane) => (pane.id === id ? { ...pane, ...patch } : pane)) }, burst && `${id}:${burst}`)

  function add(type: ContentPaneType, extra: Partial<ThemeConfig> = {}) {
    const pane = { ...createEmptyContentPane(type, panes.length), name: NAMES[type] ?? 'Élément' }
    if (type === 'translation-badge') pane.layout = { ...pane.layout, top: 90, left: 82 }
    if (type === 'watermark') pane.layout = { ...pane.layout, top: 5, left: 4, width: 12, height: 14 }
    onChange({ ...extra, contentPanes: [...panes, pane] })
    setSelectedId(pane.id)
  }

  async function addLogo(file: File | undefined) {
    if (!file) return
    try {
      const watermarkUrl = await uploadImage(file)
      if (has('watermark')) onChange({ watermarkUrl })
      else add('watermark', { watermarkUrl, watermarkOpacity: 1 })
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Envoi du logo impossible.', 'error')
    }
  }

  const addButton = (label: string, Icon: LucideIcon, run: () => void, disabled = false) => (
    <button type="button" className="rg-btn" disabled={disabled} onClick={run}>
      <Icon className="rg-icon-sm" aria-hidden="true" />
      {label}
    </button>
  )

  return (
    <>
      <div className="rg-design-row">
        {addButton('Texte', Type, () => add('static-text'))}
        {addButton('Logo', ImagePlus, () => fileRef.current?.click())}
        {addButton('Traduction', Languages, () => add('translation-badge'), has('translation-badge'))}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            void addLogo(event.target.files?.[0])
            event.target.value = ''
          }}
        />
      </div>

      {panes.length > 0 ? (
        <ul className="rg-design-elements">
          {panes.map((pane) => (
            <li key={pane.id} data-selected={pane.id === selectedId || undefined}>
              <button type="button" aria-expanded={pane.id === selectedId} onClick={() => setSelectedId(pane.id === selectedId ? null : pane.id)}>
                {pane.type === 'static-text' ? pane.staticText || 'Texte vide' : (NAMES[pane.type] ?? pane.name)}
              </button>
              <button
                type="button"
                className="rg-btn rg-btn-icon rg-btn-quiet"
                aria-label={pane.visible ? `Masquer ${pane.name}` : `Afficher ${pane.name}`}
                onClick={() => update(pane.id, { visible: !pane.visible })}
              >
                {pane.visible ? <Eye className="rg-icon-sm" /> : <EyeOff className="rg-icon-sm" />}
              </button>
              <button
                type="button"
                className="rg-btn rg-btn-icon rg-btn-quiet"
                aria-label={`Supprimer ${pane.name}`}
                onClick={() => onChange({ contentPanes: panes.filter((item) => item.id !== pane.id) })}
              >
                <Trash2 className="rg-icon-sm" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rg-hint">Aucun élément.</p>
      )}

      {selected ? (
        <>
          {selected.type === 'static-text' ? (
            <div className="rg-field">
              <input
                value={selected.staticText ?? ''}
                maxLength={200}
                placeholder="Nom de l'église"
                aria-label="Texte de l'élément"
                onChange={(event) => update(selected.id, { staticText: event.target.value }, 'texte')}
              />
            </div>
          ) : null}
          <LayoutFields layout={selected.layout} onChange={(layout) => update(selected.id, { layout }, 'position')} />
          {selected.type === 'watermark' ? (
            <>
              <SliderField label="Hauteur maximale" value={selected.layout.height} min={3} max={60} unit="%" onChange={(height) => update(selected.id, { layout: { ...selected.layout, height } }, 'position')} />
              <SliderField label="Opacité" value={theme.watermarkOpacity ?? 0.35} min={0.05} max={1} step={0.05} unit="%" onChange={(watermarkOpacity) => onChange({ watermarkOpacity }, 'logo')} />
            </>
          ) : (
            <>
              <SliderField
                label="Taille du texte"
                value={selected.style?.fontSize ?? (selected.type === 'static-text' ? theme.fontSize : Math.round((theme.fontSize * 18) / 56))}
                min={12}
                max={120}
                unit="px"
                onChange={(fontSize) => update(selected.id, { style: { ...selected.style, fontSize } }, 'taille')}
              />
              <SwitchField
                label="Cadre coloré"
                checked={Boolean(box.enabled)}
                onChange={(enabled) => update(selected.id, { box: { ...verseContentBoxWithoutLayout(DEFAULT_REFERENCE_BOX), ...box, enabled } })}
              />
              {box.enabled ? <BoxFields box={box} onChange={(patch) => update(selected.id, { box: { ...box, ...patch } }, 'cadre')} /> : null}
            </>
          )}
        </>
      ) : null}
    </>
  )
}
