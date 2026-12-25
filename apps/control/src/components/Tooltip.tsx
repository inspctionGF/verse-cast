import {
  cloneElement,
  isValidElement,
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'

interface TooltipProps {
  label: string
  children: ReactElement<React.HTMLAttributes<HTMLElement> & React.RefAttributes<HTMLElement>>
  placement?: 'top' | 'bottom'
}

export function Tooltip({ label, children, placement = 'bottom' }: TooltipProps) {
  const [open, setOpen] = useState(false)
  const [coords, setCoords] = useState({ top: 0, left: 0 })
  const anchorRef = useRef<HTMLElement | null>(null)
  const tipRef = useRef<HTMLDivElement | null>(null)
  const tipId = useId()

  const updatePosition = useCallback(() => {
    const el = anchorRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const gap = 7
    const pad = 8
    const centerX = rect.left + rect.width / 2
    const tipWidth = tipRef.current?.offsetWidth ?? 0
    const half = tipWidth / 2
    const left =
      tipWidth > 0
        ? Math.min(Math.max(centerX, pad + half), window.innerWidth - pad - half)
        : centerX
    if (placement === 'top') {
      setCoords({ top: rect.top - gap, left })
    } else {
      setCoords({ top: rect.bottom + gap, left })
    }
  }, [placement])

  useLayoutEffect(() => {
    if (!open) return
    updatePosition()
    const frame = requestAnimationFrame(updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    window.addEventListener('resize', updatePosition)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', updatePosition, true)
      window.removeEventListener('resize', updatePosition)
    }
  }, [open, updatePosition, label])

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

  const tip =
    open && label
      ? createPortal(
          <div
            ref={tipRef}
            id={tipId}
            role="tooltip"
            className={`vc-tip vc-tip-${placement}`}
            style={{ top: coords.top, left: coords.left }}
          >
            <span className="vc-tip-label">{label}</span>
          </div>,
          document.body,
        )
      : null

  return (
    <>
      {child}
      {tip}
    </>
  )
}
