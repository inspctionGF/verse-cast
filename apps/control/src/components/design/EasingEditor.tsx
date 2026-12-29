import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { ChevronDown, Play, Save, X } from 'lucide-react'
import { BEZIER_Y_RANGE, easeAt, EASING_PRESETS, MAX_SAVED_CURVES, sameEasing, type BezierEasing, type Easing, type MotionDirection, type SavedCurve } from '@verse-cast/shared'
import { useAppPreferences } from '../../hooks/useAppPreferences'
import { FieldPopover } from './FieldPopover'

const POINTS = 80
const WIDTH = 200
const UNIT = 110
const PAD = 10
/** Un geste reste dans le cadre ; les champs acceptent davantage. */
const REACH = [-0.5, 1.5] as const

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const tidy = (value: number) => Math.round(value * 100) / 100

const curvePath = (easing: Easing, direction: MotionDirection, x: (value: number) => number, y: (value: number) => number, points = POINTS) =>
  Array.from({ length: points + 1 }, (_, index) => {
    const time = index / points
    return `${index === 0 ? 'M' : 'L'}${x(time).toFixed(2)} ${y(easeAt(easing, time, direction)).toFixed(2)}`
  }).join('')

function CurveIcon({ easing, direction }: { easing: Easing; direction: MotionDirection }) {
  return (
    <svg className="rg-curve-icon" viewBox="0 0 28 28" aria-hidden="true">
      <path d={curvePath(easing, direction, (value) => 4 + value * 20, (value) => 22 - value * 16, 32)} />
    </svg>
  )
}

interface EasingFieldProps {
  label?: string
  easing: Easing
  direction: MotionDirection
  /** Durée réelle, reprise par l'aperçu. */
  duration: number
  /** Élastique et rebond : interdits à un fondu ou à un flou. */
  physics: boolean
  onChange: (easing: Easing, burst?: string) => void
}

export function EasingField({ label = 'Courbe', easing, direction, duration, physics, onChange }: EasingFieldProps) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const name = EASING_PRESETS.find((preset) => sameEasing(preset.easing, easing))?.label ?? 'Personnalisée'
  return (
    <>
      <div className="rg-form-row">
        <span>{label}</span>
        <button ref={triggerRef} type="button" className="rg-field-trigger rg-curve-trigger" aria-haspopup="dialog" aria-expanded={open} aria-label={`${label} : ${name}`} onClick={() => setOpen(!open)}>
          <CurveIcon easing={easing} direction={direction} />
          <span>{name}</span>
          <ChevronDown className="rg-icon-sm rg-field-trigger-chevron" aria-hidden="true" />
        </button>
      </div>
      <FieldPopover open={open} anchor={triggerRef.current} label={label} onClose={() => setOpen(false)} className="rg-curve-popover">
        <EasingEditor easing={easing} direction={direction} duration={duration} physics={physics} onChange={onChange} />
      </FieldPopover>
    </>
  )
}

export function EasingEditor({ easing, direction, duration, physics, onChange }: Omit<EasingFieldProps, 'label'>) {
  const { preferences, error, save } = useAppPreferences()
  const [name, setName] = useState('')
  const curves = preferences?.motionCurves ?? []
  const presets = EASING_PRESETS.filter((preset) => physics || preset.easing.type === 'bezier')
  const full = curves.length >= MAX_SAVED_CURVES

  const keep = () => {
    const title = name.trim()
    if (!title || easing.type !== 'bezier') return
    // Le même nom remplace la courbe : pas de doublon à trier.
    save({ motionCurves: [...curves.filter((curve) => curve.name.toLocaleLowerCase('fr') !== title.toLocaleLowerCase('fr')), { name: title, easing }].slice(-MAX_SAVED_CURVES) })
    setName('')
  }

  return (
    <>
      <Preview easing={easing} direction={direction} duration={duration} />
      <Plot easing={easing} direction={direction} onChange={onChange} />
      {easing.type === 'bezier' ? <CurveNumbers easing={easing} onChange={onChange} /> : <p className="rg-hint">Cette courbe est calculée : elle n’a pas de points à déplacer.</p>}
      <div className="rg-curve-presets" role="group" aria-label="Courbes prêtes à l'emploi">
        {presets.map((preset) => (
          <button key={preset.id} type="button" aria-pressed={sameEasing(preset.easing, easing)} onClick={() => onChange(preset.easing)}>
            <CurveIcon easing={preset.easing} direction={direction} />
            <span>{preset.label}</span>
          </button>
        ))}
      </div>
      {curves.length > 0 ? <SavedCurves curves={curves} easing={easing} direction={direction} onPick={(curve) => onChange(curve.easing)} onRemove={(curve) => save({ motionCurves: curves.filter((item) => item !== curve) })} /> : null}
      {easing.type === 'bezier' && preferences ? (
        <div className="rg-curve-save">
          <input
            value={name}
            maxLength={40}
            placeholder="Nom de la courbe"
            aria-label="Nom de la courbe à enregistrer"
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') keep()
            }}
          />
          <button type="button" className="rg-btn" disabled={!name.trim() || full} onClick={keep}>
            <Save className="rg-icon-sm" aria-hidden="true" />
            Enregistrer
          </button>
        </div>
      ) : null}
      {full ? <p className="rg-hint">{MAX_SAVED_CURVES} courbes au plus. Supprimez-en une pour en ajouter.</p> : null}
      {error ? (
        <p className="rg-hint" role="alert">
          {error}
        </p>
      ) : null}
    </>
  )
}

interface SavedCurvesProps {
  curves: SavedCurve[]
  easing: Easing
  direction: MotionDirection
  onPick: (curve: SavedCurve) => void
  onRemove: (curve: SavedCurve) => void
}

function SavedCurves({ curves, easing, direction, onPick, onRemove }: SavedCurvesProps) {
  return (
    <ul className="rg-curve-saved vc-scroll" aria-label="Courbes enregistrées">
      {curves.map((curve) => (
        <li key={curve.name}>
          <button type="button" aria-pressed={sameEasing(curve.easing, easing)} onClick={() => onPick(curve)}>
            <CurveIcon easing={curve.easing} direction={direction} />
            <span>{curve.name}</span>
          </button>
          <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label={`Supprimer la courbe ${curve.name}`} data-tip="Supprimer" onClick={() => onRemove(curve)}>
            <X className="rg-icon-sm" />
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Un point suit la courbe, une fois par changement : aucun mouvement continu. */
function Preview({ easing, direction, duration }: Pick<EasingFieldProps, 'easing' | 'direction' | 'duration'>) {
  const dotRef = useRef<HTMLSpanElement>(null)
  const [turn, setTurn] = useState(0)
  const key = JSON.stringify(easing)
  useEffect(() => {
    const dot = dotRef.current
    if (!dot || (turn === 0 && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return
    const curve = JSON.parse(key) as Easing
    const reach = dot.parentElement!.clientWidth - dot.offsetWidth
    const frames = Array.from({ length: POINTS + 1 }, (_, index) => ({ transform: `translateX(${easeAt(curve, index / POINTS, direction) * reach}px)` }))
    const animation = dot.animate(frames, { duration: Math.max(200, duration), delay: 120, fill: 'both' })
    return () => animation.cancel()
  }, [key, direction, duration, turn])
  return (
    <div className="rg-curve-preview">
      <span className="rg-curve-rail">
        <span ref={dotRef} />
      </span>
      <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label="Rejouer la courbe" data-tip="Rejouer" onClick={() => setTurn(turn + 1)}>
        <Play className="rg-icon-sm" />
      </button>
    </div>
  )
}

function Plot({ easing, direction, onChange }: Pick<EasingFieldProps, 'easing' | 'direction' | 'onChange'>) {
  const svgRef = useRef<SVGSVGElement>(null)
  const heights = easing.type === 'bezier' ? [easing.y1, easing.y2] : []
  const low = Math.min(REACH[0], ...heights)
  const high = Math.max(REACH[1], ...heights)
  const height = (high - low) * UNIT + PAD * 2
  const x = (value: number) => PAD + value * WIDTH
  const y = (value: number) => PAD + (high - value) * UNIT

  const move = (point: 1 | 2, toX: number, toY: number, range: readonly [number, number] = [low, high]) => {
    if (easing.type !== 'bezier') return
    onChange({ ...easing, [`x${point}`]: tidy(clamp(toX, 0, 1)), [`y${point}`]: tidy(clamp(toY, range[0], range[1])) }, 'courbe')
  }
  const drag = (event: PointerEvent<SVGGElement>, point: 1 | 2) => {
    const box = svgRef.current?.getBoundingClientRect()
    if (!box || !event.currentTarget.hasPointerCapture(event.pointerId)) return
    const zoom = box.width / (WIDTH + PAD * 2)
    move(point, ((event.clientX - box.left) / zoom - PAD) / WIDTH, high - ((event.clientY - box.top) / zoom - PAD) / UNIT)
  }
  const nudge = (event: KeyboardEvent, point: 1 | 2, atX: number, atY: number) => {
    const step = event.shiftKey ? 0.1 : 0.01
    const shift = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[event.key]
    if (!shift) return
    event.preventDefault()
    move(point, atX + shift[0]!, atY + shift[1]!, BEZIER_Y_RANGE)
  }

  const handle = (point: 1 | 2, atX: number, atY: number, from: 0 | 1) => (
    <g
      className="rg-curve-handle"
      role="slider"
      tabIndex={0}
      aria-label={`Point ${point} de la courbe`}
      aria-valuemin={0}
      aria-valuemax={1}
      aria-valuenow={atX}
      aria-valuetext={`Temps ${atX.toLocaleString('fr-FR')}, avancement ${atY.toLocaleString('fr-FR')}`}
      onPointerDown={(event) => {
        event.preventDefault()
        event.currentTarget.setPointerCapture(event.pointerId)
        event.currentTarget.focus()
      }}
      onPointerMove={(event) => drag(event, point)}
      onKeyDown={(event) => nudge(event, point, atX, atY)}
    >
      <line x1={x(from)} y1={y(from)} x2={x(atX)} y2={y(atY)} />
      <circle className="rg-curve-grab" cx={x(atX)} cy={y(atY)} r={14} />
      <circle cx={x(atX)} cy={y(atY)} r={6} />
    </g>
  )

  return (
    <svg ref={svgRef} className="rg-curve-plot" viewBox={`0 0 ${WIDTH + PAD * 2} ${height}`} role="group" aria-label="Courbe : le temps de gauche à droite, l'avancement de bas en haut">
      <rect x={x(0)} y={y(1)} width={WIDTH} height={UNIT} />
      <path d={curvePath(easing, direction, x, y)} />
      {easing.type === 'bezier' ? (
        <>
          {handle(1, easing.x1, easing.y1, 0)}
          {handle(2, easing.x2, easing.y2, 1)}
        </>
      ) : null}
    </svg>
  )
}

function CurveNumbers({ easing, onChange }: { easing: BezierEasing; onChange: EasingFieldProps['onChange'] }) {
  return (
    <div className="rg-curve-numbers">
      {(['x1', 'y1', 'x2', 'y2'] as const).map((name) => (
        <CurveNumber key={name} name={name} value={easing[name]} range={name.startsWith('x') ? [0, 1] : BEZIER_Y_RANGE} onChange={(value) => onChange({ ...easing, [name]: value }, 'courbe')} />
      ))}
    </div>
  )
}

function CurveNumber({ name, value, range: [min, max], onChange }: { name: string; value: number; range: readonly [number, number]; onChange: (value: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null)
  return (
    <label>
      <span>{name.toUpperCase()}</span>
      <input
        type="number"
        min={min}
        max={max}
        step={0.01}
        value={typed ?? value}
        onChange={(event) => {
          setTyped(event.target.value)
          const next = event.target.valueAsNumber
          if (Number.isFinite(next) && next >= min && next <= max) onChange(tidy(next))
        }}
        onBlur={() => setTyped(null)}
      />
    </label>
  )
}
