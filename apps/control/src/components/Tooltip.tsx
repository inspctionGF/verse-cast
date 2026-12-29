import {
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { tooltipsEnabled } from '../lib/tooltips'

type Placement = 'top' | 'bottom'

/** Bulle positionnée sous (ou sur) son ancre, dans un portail. */
function TooltipBubble({ id, label, anchor, placement }: { id?: string; label: string; anchor: HTMLElement; placement: Placement }) {
  const tipRef = useRef<HTMLDivElement | null>(null)
  const [coords, setCoords] = useState<{ top: number; left: number; placement: Placement }>({
    top: 0,
    left: 0,
    placement,
  })

  const updatePosition = useCallback(() => {
    const rect = anchor.getBoundingClientRect()
    const gap = 7
    const pad = 8
    const tip = tipRef.current
    const tipWidth = tip?.offsetWidth ?? 0
    const tipHeight = tip?.offsetHeight ?? 0
    const centerX = rect.left + rect.width / 2
    const half = tipWidth / 2
    const left = tipWidth > 0 ? Math.min(Math.max(centerX, pad + half), window.innerWidth - pad - half) : centerX
    const below = window.innerHeight - rect.bottom - gap - pad
    const above = rect.top - gap - pad
    let actual: Placement = placement
    if (placement === 'bottom' && below < tipHeight && above > below) actual = 'top'
    else if (placement === 'top' && above < tipHeight && below > above) actual = 'bottom'
    let top = actual === 'top' ? rect.top - gap : rect.bottom + gap
    if (tipHeight > 0) {
      // Le placement « top » est décalé vers le haut par le CSS : garder la bulle dans l'écran.
      const minTop = actual === 'top' ? pad + tipHeight : pad
      const maxTop = actual === 'top' ? window.innerHeight - pad : window.innerHeight - pad - tipHeight
      top = Math.min(Math.max(top, minTop), maxTop)
    }
    setCoords({ top, left, placement: actual })
  }, [anchor, placement])

  useLayoutEffect(() => {
    updatePosition()
    const frame = requestAnimationFrame(updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    window.addEventListener('resize', updatePosition)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', updatePosition, true)
      window.removeEventListener('resize', updatePosition)
    }
  }, [updatePosition, label])

  return createPortal(
    <div id={id} ref={tipRef} role="tooltip" className={`vc-tip vc-tip-${coords.placement}`} style={{ top: coords.top, left: coords.left }}>
      <span className="vc-tip-label">{label}</span>
    </div>,
    document.body,
  )
}

interface TooltipProps {
  label: string
  children: ReactElement<React.HTMLAttributes<HTMLElement> & React.RefAttributes<HTMLElement>>
  placement?: Placement
}

export function Tooltip({ label, children, placement = 'bottom' }: TooltipProps) {
  const [open, setOpen] = useState(false)
  const anchorRef = useRef<HTMLElement | null>(null)
  const tipId = useId()

  if (!isValidElement(children)) {
    return children as ReactNode
  }

  const childRef = children.props.ref

  const child = cloneElement(children, {
    ref: (node: HTMLElement | null) => {
      anchorRef.current = node
      if (typeof childRef === 'function') {
        childRef(node)
      } else if (childRef && typeof childRef === 'object') {
        ;(childRef as React.MutableRefObject<HTMLElement | null>).current = node
      }
    },
    'aria-describedby': open ? tipId : undefined,
    onMouseEnter: (event: React.MouseEvent<HTMLElement>) => {
      children.props.onMouseEnter?.(event)
      setOpen(true)
    },
    onMouseLeave: (event: React.MouseEvent<HTMLElement>) => {
      children.props.onMouseLeave?.(event)
      setOpen(false)
    },
    onFocus: (event: React.FocusEvent<HTMLElement>) => {
      children.props.onFocus?.(event)
      setOpen(true)
    },
    onBlur: (event: React.FocusEvent<HTMLElement>) => {
      children.props.onBlur?.(event)
      setOpen(false)
    },
  })

  return (
    <>
      {child}
      {open && label && anchorRef.current ? (
        <TooltipBubble id={tipId} label={label} anchor={anchorRef.current} placement={placement} />
      ) : null}
    </>
  )
}

interface ActiveTip {
  anchor: HTMLElement
  label: string
  placement: Placement
}

function readTip(target: EventTarget | null): ActiveTip | null {
  if (!tooltipsEnabled() || !(target instanceof Element)) return null
  const anchor = target.closest<HTMLElement>('[data-tip]')
  const label = anchor?.dataset.tip?.trim()
  if (!anchor || !label) return null
  const placement = anchor.dataset.tipPlacement === 'top' ? 'top' : 'bottom'
  return { anchor, label, placement }
}

/** Une infobulle unique pour tout élément portant `data-tip`, montée une fois pour toute l'application. */
export function TooltipLayer() {
  const [active, setActive] = useState<ActiveTip | null>(null)

  useEffect(() => {
    const show = (event: MouseEvent | FocusEvent) => {
      const next = readTip(event.target)
      // Un tap tactile focusse le bouton : ne montrer la bulle au focus qu'au clavier.
      if (next && event.type === 'focusin' && !(event.target instanceof Element && event.target.matches(':focus-visible'))) return
      setActive((current) =>
        current && next && current.anchor === next.anchor && current.label === next.label ? current : next,
      )
    }
    const hide = (event: MouseEvent | FocusEvent) => {
      setActive((current) => {
        if (!current || !(event.target instanceof Element) || !current.anchor.contains(event.target)) return current
        if (event.relatedTarget instanceof Element && current.anchor.contains(event.relatedTarget)) return current
        return null
      })
    }
    const clear = () => setActive(null)

    document.addEventListener('mouseover', show)
    document.addEventListener('focusin', show)
    document.addEventListener('mouseout', hide)
    document.addEventListener('focusout', hide)
    window.addEventListener('pointerdown', clear)
    document.addEventListener('dragstart', clear)
    return () => {
      document.removeEventListener('mouseover', show)
      document.removeEventListener('focusin', show)
      document.removeEventListener('mouseout', hide)
      document.removeEventListener('focusout', hide)
      window.removeEventListener('pointerdown', clear)
      document.removeEventListener('dragstart', clear)
    }
  }, [])

  return active ? <TooltipBubble label={active.label} anchor={active.anchor} placement={active.placement} /> : null
}
