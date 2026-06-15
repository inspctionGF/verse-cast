import { useEffect, useMemo, useState } from 'react'
import type { ContentPane, ContentPaneType, ThemeConfig } from '@verse-cast/shared'
import {
  ADDABLE_BADGE_PANE_TYPES,
  CONTENT_PANE_TYPE_LABELS,
  DEFAULT_REFERENCE_BOX,
  activateContentPanesMode,
  createEmptyContentPane,
  deactivateOverlayContentPanes,
  getOverlayContentPanes,
  normalizeOverlayContentPanes,
  usesElementsMode,
  verseContentBoxWithoutLayout,
} from '@verse-cast/shared'
import { LayoutGrid, Plus, Trash2, XCircle } from 'lucide-react'
import { Combobox } from './Combobox'
import { DesignerBadgeControls } from './DesignerBadgeControls'

interface DesignerElementsPanelProps {
  theme: ThemeConfig
  onThemeChange: (theme: ThemeConfig) => void
}

export function DesignerElementsPanel({ theme, onThemeChange }: DesignerElementsPanelProps) {
  useEffect(() => {
    const hasLegacyCorePanes = (theme.contentPanes ?? []).some(
      (pane) => pane.type === 'reference' || pane.type === 'verse-body',
    )
    if (!hasLegacyCorePanes) return
    onThemeChange(normalizeOverlayContentPanes(theme))
  }, [theme.contentPanes, onThemeChange, theme])

  const elementsMode = usesElementsMode(theme)
  const panes = getOverlayContentPanes(theme.contentPanes)
  const [selectedPaneId, setSelectedPaneId] = useState<string | null>(null)

  const selectedPane = useMemo(
    () => panes.find((pane) => pane.id === selectedPaneId) ?? panes[0] ?? null,
    [panes, selectedPaneId],
  )

  function updatePanes(nextPanes: ContentPane[]) {
    onThemeChange({
      ...theme,
      contentPanes: nextPanes.length > 0 ? nextPanes : undefined,
    })
  }

  function updatePane(paneId: string, partial: Partial<ContentPane>) {
    updatePanes(panes.map((pane) => (pane.id === paneId ? { ...pane, ...partial } : pane)))
  }

  function handleActivateElementsMode() {
    const next = activateContentPanesMode(theme)
    onThemeChange(next)
    const firstPane = getOverlayContentPanes(next.contentPanes)[0]
    if (firstPane) setSelectedPaneId(firstPane.id)
  }

  function handleAddBadge(type: ContentPaneType) {
    const pane = createEmptyContentPane(type, panes.length)
    updatePanes([...panes, pane])
    setSelectedPaneId(pane.id)
  }

  function handleRemovePane(paneId: string) {
    const nextPanes = panes.filter((pane) => pane.id !== paneId)
    updatePanes(nextPanes)
    if (selectedPaneId === paneId) {
      setSelectedPaneId(nextPanes[0]?.id ?? null)
    }
  }

  function handleDeactivateElementsMode() {
    onThemeChange(deactivateOverlayContentPanes(theme))
    setSelectedPaneId(null)
  }

  if (!elementsMode) {
    return (
      <>
        <p className="vc-designer-hint">
          Ajoutez des badges superposés (traduction, texte libre) sans modifier la position du
          verset. La référence et le corps du texte restent gérés par les panneaux Position et
          Badge référence.
        </p>
        <button
          type="button"
          className="vc-btn vc-btn-primary text-xs"
          onClick={handleActivateElementsMode}
        >
          <LayoutGrid className="h-3.5 w-3.5" strokeWidth={2} />
          Activer les badges superposés
        </button>
      </>
    )
  }

  const paneBox = selectedPane?.box ?? { ...DEFAULT_REFERENCE_BOX, enabled: false }

  return (
    <>
      <div className="vc-designer-elements-mode-head">
        <p className="vc-designer-hint">
          Badges indépendants positionnés sur la scène. Le verset et la référence conservent leur
          placement habituel.
        </p>
        <button
          type="button"
          className="vc-btn vc-btn-ghost text-xs"
          onClick={handleDeactivateElementsMode}
        >
          <XCircle className="h-3.5 w-3.5" strokeWidth={2} />
          Désactiver les badges superposés
        </button>
      </div>

      <div className="vc-designer-elements-toolbar">
        <Combobox
          fullWidth
          value={selectedPane?.id ?? ''}
          onChange={(paneId) => setSelectedPaneId(paneId)}
          ariaLabel="Badge sélectionné"
          placeholder="Choisir un badge"
          options={panes.map((pane) => ({
            value: pane.id,
            label: `${pane.name}${pane.visible ? '' : ' (masqué)'}`,
          }))}
        />
        <div className="vc-designer-elements-actions">
          <Combobox
            value=""
            onChange={(type) => {
              if (!type) return
              handleAddBadge(type as ContentPaneType)
            }}
            ariaLabel="Ajouter un badge"
            placeholder="Ajouter…"
            options={ADDABLE_BADGE_PANE_TYPES.map((type) => ({
              value: type,
              label: CONTENT_PANE_TYPE_LABELS[type],
            }))}
          />
          <button
            type="button"
            className="vc-btn vc-btn-ghost vc-btn-icon"
            title="Ajouter un badge"
            onClick={() => handleAddBadge('translation-badge')}
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        </div>
      </div>

      {selectedPane ? (
        <div className="vc-designer-elements-editor">
          <div className="vc-designer-elements-head">
            <label className="vc-designer-field">
              <span>Nom affiché</span>
              <input
                value={selectedPane.name}
                onChange={(event) => updatePane(selectedPane.id, { name: event.target.value })}
                className="vc-input py-2 text-xs"
              />
            </label>
            <label className="vc-designer-check">
              <input
                type="checkbox"
                checked={selectedPane.visible}
                onChange={(event) => updatePane(selectedPane.id, { visible: event.target.checked })}
              />
              <span>Visible à l&apos;antenne</span>
            </label>
          </div>

          {selectedPane.type === 'static-text' ? (
            <label className="vc-designer-field">
              <span>Texte du badge</span>
              <input
                value={selectedPane.staticText ?? ''}
                onChange={(event) =>
                  updatePane(selectedPane.id, { staticText: event.target.value })
                }
                className="vc-input py-2 text-xs"
                placeholder="Église du Christ"
              />
            </label>
          ) : null}

          <DesignerBadgeControls
            box={paneBox}
            enabled={Boolean(paneBox.enabled)}
            onEnabledChange={(enabled) => {
              updatePane(selectedPane.id, {
                box: enabled
                  ? {
                      ...verseContentBoxWithoutLayout(DEFAULT_REFERENCE_BOX),
                      ...paneBox,
                      enabled: true,
                    }
                  : { ...paneBox, enabled: false },
              })
            }}
            onChange={(partial) =>
              updatePane(selectedPane.id, {
                box: { ...paneBox, ...partial, enabled: paneBox.enabled ?? true },
              })
            }
            previewLabel={
              selectedPane.type === 'translation-badge'
                ? 'LSG'
                : selectedPane.staticText || 'Texte'
            }
            previewTextStyle={{
              color: theme.textColor,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.14em',
              fontSize: '0.75rem',
            }}
            showPosition
            layout={selectedPane.layout}
            onLayoutChange={(layout) => updatePane(selectedPane.id, { layout })}
          />

          <button
            type="button"
            className="vc-btn vc-btn-ghost text-xs vc-designer-elements-remove"
            onClick={() => handleRemovePane(selectedPane.id)}
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
            Supprimer ce badge
          </button>
        </div>
      ) : null}
    </>
  )
}
