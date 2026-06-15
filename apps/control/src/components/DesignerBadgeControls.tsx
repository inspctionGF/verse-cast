import type { CSSProperties } from 'react'
import type { ContentPaneLayout, VerseContentBoxStyle } from '@verse-cast/shared'
import { DEFAULT_REFERENCE_BOX } from '@verse-cast/shared'
import { buildRgbaColor, parseColorAlpha } from './designer-badge-utils'

function DesignerSlider({
  label,
  value,
  min,
  max,
  step,
  unit = '',
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  unit?: string
  onChange: (value: number) => void
}) {
  return (
    <label className="vc-designer-slider">
      <div className="vc-designer-slider-head">
        <span>{label}</span>
        <span className="vc-designer-slider-value">
          {Number.isInteger(step) ? value : value.toFixed(2)}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="vc-designer-range"
      />
    </label>
  )
}

export interface DesignerBadgeControlsProps {
  box: VerseContentBoxStyle
  enabled: boolean
  onEnabledChange: (enabled: boolean) => void
  onChange: (partial: Partial<VerseContentBoxStyle>) => void
  previewLabel: string
  previewTextStyle?: CSSProperties
  showPosition?: boolean
  layout?: ContentPaneLayout
  onLayoutChange?: (layout: ContentPaneLayout) => void
}

export function DesignerBadgeControls({
  box,
  enabled,
  onEnabledChange,
  onChange,
  previewLabel,
  previewTextStyle,
  showPosition = false,
  layout,
  onLayoutChange,
}: DesignerBadgeControlsProps) {
  const background = parseColorAlpha(
    box.backgroundColor ?? DEFAULT_REFERENCE_BOX.backgroundColor ?? '#000000',
    '#000000',
    box.backgroundOpacity ?? DEFAULT_REFERENCE_BOX.backgroundOpacity ?? 0.55,
  )
  const border = parseColorAlpha(
    box.borderColor ?? DEFAULT_REFERENCE_BOX.borderColor ?? 'rgba(255,255,255,0.12)',
    '#ffffff',
    0.12,
  )

  const previewStyle = enabled
    ? {
        display: 'inline-flex' as const,
        alignItems: 'center' as const,
        justifyContent: 'center' as const,
        backgroundColor: buildRgbaColor(background.hex, background.alpha),
        border:
          (box.borderWidth ?? 0) > 0
            ? `${box.borderWidth}px solid ${buildRgbaColor(border.hex, border.alpha)}`
            : undefined,
        borderRadius: `${box.borderRadius ?? DEFAULT_REFERENCE_BOX.borderRadius ?? 12}px`,
        padding: `${box.paddingY ?? DEFAULT_REFERENCE_BOX.paddingY ?? 8}px ${box.paddingX ?? DEFAULT_REFERENCE_BOX.paddingX ?? 16}px`,
        backdropFilter:
          (box.backdropBlur ?? 0) > 0 ? `blur(${box.backdropBlur}px)` : undefined,
      }
    : undefined

  return (
    <>
      <label className="vc-designer-check">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => onEnabledChange(event.target.checked)}
        />
        <span>Activer le style badge</span>
      </label>

      {enabled ? (
        <>
          <div className="vc-designer-shadow-row">
            <div className="vc-designer-shadow-preview vc-designer-ref-badge-preview-wrap">
              <span className="vc-designer-ref-badge-preview" style={previewStyle}>
                <span style={previewTextStyle}>{previewLabel}</span>
              </span>
            </div>
          </div>

          <div className="vc-designer-preset-row">
            <button
              type="button"
              className="vc-designer-preset-btn"
              onClick={() =>
                onChange({
                  backgroundColor: '#7f1d1d',
                  backgroundOpacity: 0.92,
                  borderColor: 'rgba(255,255,255,0.14)',
                  borderWidth: 0,
                  borderRadius: 999,
                  paddingX: 18,
                  paddingY: 8,
                  backdropBlur: 0,
                })
              }
            >
              Pilule
            </button>
            <button
              type="button"
              className="vc-designer-preset-btn"
              onClick={() =>
                onChange({
                  backgroundColor: '#000000',
                  backgroundOpacity: 0.45,
                  borderColor: 'rgba(255,255,255,0.18)',
                  borderWidth: 1,
                  borderRadius: 12,
                  paddingX: 16,
                  paddingY: 10,
                  backdropBlur: 12,
                })
              }
            >
              Verre
            </button>
            <button
              type="button"
              className="vc-designer-preset-btn"
              onClick={() =>
                onChange({
                  backgroundColor: '#000000',
                  backgroundOpacity: 0,
                  borderColor: 'rgba(255,255,255,0.55)',
                  borderWidth: 2,
                  borderRadius: 8,
                  paddingX: 14,
                  paddingY: 8,
                  backdropBlur: 0,
                })
              }
            >
              Contour
            </button>
            <button
              type="button"
              className="vc-designer-preset-btn"
              onClick={() =>
                onChange({
                  backgroundColor: '#c4b5fd',
                  backgroundOpacity: 1,
                  borderColor: 'rgba(255,255,255,0.2)',
                  borderWidth: 0,
                  borderRadius: 6,
                  paddingX: 16,
                  paddingY: 8,
                  backdropBlur: 0,
                })
              }
            >
              Solide
            </button>
          </div>

          <div className="vc-designer-grid-compact vc-designer-grid-compact-2">
            <label className="vc-designer-field">
              <span>Couleur de fond</span>
              <input
                type="color"
                value={background.hex}
                onChange={(event) =>
                  onChange({
                    backgroundColor: event.target.value,
                    backgroundOpacity: background.alpha,
                  })
                }
                className="vc-designer-color"
              />
            </label>
            <DesignerSlider
              label="Opacité du fond"
              value={background.alpha}
              min={0}
              max={1}
              step={0.05}
              onChange={(value) =>
                onChange({
                  backgroundColor: background.hex,
                  backgroundOpacity: value,
                })
              }
            />
            <label className="vc-designer-field">
              <span>Couleur de bordure</span>
              <input
                type="color"
                value={border.hex}
                onChange={(event) =>
                  onChange({
                    borderColor: buildRgbaColor(event.target.value, border.alpha),
                  })
                }
                className="vc-designer-color"
              />
            </label>
            <DesignerSlider
              label="Opacité bordure"
              value={border.alpha}
              min={0}
              max={1}
              step={0.05}
              onChange={(value) =>
                onChange({
                  borderColor: buildRgbaColor(border.hex, value),
                })
              }
            />
          </div>

          <div className="vc-designer-grid-compact vc-designer-grid-compact-3">
            <DesignerSlider
              label="Épaisseur bordure"
              value={box.borderWidth ?? 0}
              min={0}
              max={8}
              step={1}
              unit="px"
              onChange={(value) => onChange({ borderWidth: value })}
            />
            <DesignerSlider
              label="Rayon des coins"
              value={Math.min(box.borderRadius ?? DEFAULT_REFERENCE_BOX.borderRadius ?? 12, 999)}
              min={0}
              max={999}
              step={1}
              unit="px"
              onChange={(value) => onChange({ borderRadius: value })}
            />
            <DesignerSlider
              label="Flou d'arrière-plan"
              value={box.backdropBlur ?? 0}
              min={0}
              max={40}
              step={1}
              unit="px"
              onChange={(value) => onChange({ backdropBlur: value })}
            />
            <DesignerSlider
              label="Padding horizontal"
              value={box.paddingX ?? DEFAULT_REFERENCE_BOX.paddingX ?? 16}
              min={0}
              max={80}
              step={2}
              unit="px"
              onChange={(value) => onChange({ paddingX: value })}
            />
            <DesignerSlider
              label="Padding vertical"
              value={box.paddingY ?? DEFAULT_REFERENCE_BOX.paddingY ?? 8}
              min={0}
              max={60}
              step={2}
              unit="px"
              onChange={(value) => onChange({ paddingY: value })}
            />
          </div>

          {showPosition && layout && onLayoutChange ? (
            <div className="vc-designer-grid-compact vc-designer-grid-compact-3">
              <DesignerSlider
                label="Position haut"
                value={layout.top}
                min={0}
                max={90}
                step={1}
                unit="%"
                onChange={(value) => onLayoutChange({ ...layout, top: value })}
              />
              <DesignerSlider
                label="Position gauche"
                value={layout.left}
                min={0}
                max={90}
                step={1}
                unit="%"
                onChange={(value) => onLayoutChange({ ...layout, left: value })}
              />
              <DesignerSlider
                label="Largeur max."
                value={layout.width}
                min={10}
                max={100}
                step={1}
                unit="%"
                onChange={(value) => onLayoutChange({ ...layout, width: value })}
              />
            </div>
          ) : null}
        </>
      ) : null}
    </>
  )
}
