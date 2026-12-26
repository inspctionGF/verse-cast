import { Check, ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

export interface ComboboxOption {
  value: string
  label: string
  description?: string
  disabled?: boolean
}

interface ComboboxProps {
  value: string
  options: ComboboxOption[]
  onChange: (value: string) => void
  ariaLabel: string
  id?: string
  placeholder?: string
  disabled?: boolean
  className?: string
  fullWidth?: boolean
  leadingIcon?: ReactNode
  searchable?: boolean
  searchPlaceholder?: string
  maxVisibleOptions?: number
}

export function Combobox({
  value,
  options,
  onChange,
  ariaLabel,
  id,
  placeholder = 'Choisir…',
  disabled = false,
  className = '',
  fullWidth = false,
  leadingIcon,
  searchable = false,
  searchPlaceholder = 'Rechercher…',
  maxVisibleOptions = 100,
}: ComboboxProps) {
  const generatedId = useId()
  const comboboxId = id ?? generatedId
  const listboxId = `${comboboxId}-listbox`
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [searchQuery, setSearchQuery] = useState('')
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [menuStyle, setMenuStyle] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 0,
  })

  const selectedOption = options.find((option) => option.value === value)

  const filteredOptions = useMemo(() => {
    if (!searchable || !searchQuery.trim()) return options
    const query = searchQuery.trim().toLowerCase()
    return options.filter(
      (option) =>
        option.label.toLowerCase().includes(query) ||
        option.description?.toLowerCase().includes(query),
    )
  }, [options, searchable, searchQuery])

  const visibleOptions = useMemo(() => {
    const limit = maxVisibleOptions
    const sliced = filteredOptions.slice(0, limit)
    if (
      selectedOption &&
      !searchQuery.trim() &&
      !sliced.some((option) => option.value === selectedOption.value) &&
      !selectedOption.disabled
    ) {
      return [selectedOption, ...sliced].slice(0, limit)
    }
    return sliced
  }, [filteredOptions, maxVisibleOptions, searchQuery, selectedOption])

  const enabledOptions = visibleOptions.filter((option) => !option.disabled)

  const close = useCallback(() => {
    setOpen(false)
    setActiveIndex(-1)
    setSearchQuery('')
  }, [])

  const selectOption = useCallback(
    (option: ComboboxOption) => {
      if (option.disabled) return
      onChange(option.value)
      close()
      triggerRef.current?.focus()
    },
    [close, onChange],
  )

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const gap = 4
    const menuHeightEstimate = Math.min(enabledOptions.length * 36 + 8, 240)
    const spaceBelow = window.innerHeight - rect.bottom
    const openUp = spaceBelow < menuHeightEstimate && rect.top > menuHeightEstimate
    setMenuStyle({
      top: openUp ? rect.top - menuHeightEstimate - gap : rect.bottom + gap,
      left: rect.left,
      width: rect.width,
    })
  }, [enabledOptions.length])

  useLayoutEffect(() => {
    if (!open) return
    updateMenuPosition()
    window.addEventListener('resize', updateMenuPosition)
    window.addEventListener('scroll', updateMenuPosition, true)
    return () => {
      window.removeEventListener('resize', updateMenuPosition)
      window.removeEventListener('scroll', updateMenuPosition, true)
    }
  }, [open, updateMenuPosition])

  useEffect(() => {
    if (!open || !searchable) return
    searchInputRef.current?.focus()
  }, [open, searchable])

  useEffect(() => {
    if (!open) return
    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return
      close()
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [close, open])

  useEffect(() => {
    if (!open) return
    const selectedIndex = enabledOptions.findIndex((option) => option.value === value)
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0)
  }, [enabledOptions, open, value])

  function handleTriggerKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault()
        if (!open) {
          setOpen(true)
          return
        }
        setActiveIndex((current) => {
          if (enabledOptions.length === 0) return -1
          const delta = event.key === 'ArrowDown' ? 1 : -1
          const next = (current + delta + enabledOptions.length) % enabledOptions.length
          return next
        })
        break
      case 'Enter':
      case ' ':
        event.preventDefault()
        if (open && activeIndex >= 0) {
          const option = enabledOptions[activeIndex]
          if (option) selectOption(option)
        } else {
          setOpen(true)
        }
        break
      case 'Escape':
        event.preventDefault()
        close()
        break
      case 'Home':
        if (!open) return
        event.preventDefault()
        setActiveIndex(0)
        break
      case 'End':
        if (!open) return
        event.preventDefault()
        setActiveIndex(enabledOptions.length - 1)
        break
      default:
        break
    }
  }

  function handleMenuKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        setActiveIndex((current) => {
          if (enabledOptions.length === 0) return -1
          return (current + 1) % enabledOptions.length
        })
        break
      case 'ArrowUp':
        event.preventDefault()
        setActiveIndex((current) => {
          if (enabledOptions.length === 0) return -1
          return (current - 1 + enabledOptions.length) % enabledOptions.length
        })
        break
      case 'Enter':
      case ' ':
        event.preventDefault()
        if (activeIndex >= 0) {
          const option = enabledOptions[activeIndex]
          if (option) selectOption(option)
        }
        break
      case 'Escape':
        event.preventDefault()
        close()
        triggerRef.current?.focus()
        break
      case 'Tab':
        close()
        break
      default:
        break
    }
  }

  const menu =
    open && !disabled
      ? createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            className="vc-combobox-menu vc-scroll"
            style={{
              top: menuStyle.top,
              left: menuStyle.left,
              width: Math.max(menuStyle.width, 140),
            }}
            onKeyDown={handleMenuKeyDown}
          >
            {searchable ? (
              <div className="vc-combobox-search-wrap">
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(event) => {
                    setSearchQuery(event.target.value)
                    setActiveIndex(0)
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      event.preventDefault()
                      close()
                      triggerRef.current?.focus()
                    }
                  }}
                  placeholder={searchPlaceholder}
                  className="vc-combobox-search"
                  aria-label={searchPlaceholder}
                />
              </div>
            ) : null}
            {visibleOptions.length === 0 ? (
              <p className="vc-combobox-empty">
                {searchable && searchQuery.trim()
                  ? 'Aucun résultat.'
                  : 'Aucune option disponible.'}
              </p>
            ) : (
              visibleOptions.map((option) => {
                const enabledIndex = enabledOptions.indexOf(option)
                const isActive = enabledIndex === activeIndex
                const isSelected = option.value === value
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={option.disabled}
                    className={`vc-combobox-option${
                      isSelected ? ' vc-combobox-option-selected' : ''
                    }${isActive ? ' vc-combobox-option-active' : ''}`}
                    onMouseEnter={() => {
                      if (option.disabled || enabledIndex < 0) return
                      setActiveIndex(enabledIndex)
                    }}
                    onClick={() => selectOption(option)}
                  >
                    <span className="vc-combobox-option-body">
                      <span className="vc-combobox-option-label">{option.label}</span>
                      {option.description ? (
                        <span className="vc-combobox-option-desc">{option.description}</span>
                      ) : null}
                    </span>
                    {isSelected ? (
                      <Check className="vc-combobox-option-check" strokeWidth={2} aria-hidden="true" />
                    ) : null}
                  </button>
                )
              })
            )}
          </div>,
          // Un modal rend inerte tout ce qui est hors de lui : le menu doit s'ouvrir dedans.
          triggerRef.current?.closest('dialog') ?? document.body,
        )
      : null

  return (
    <div
      className={`vc-combobox${fullWidth ? ' vc-combobox-full' : ''}${leadingIcon ? ' vc-combobox-has-leading' : ''} ${className}`.trim()}
    >
      <button
        ref={triggerRef}
        id={comboboxId}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listboxId : undefined}
        disabled={disabled}
        className="vc-combobox-trigger"
        onClick={() => {
          if (disabled) return
          setOpen((current) => !current)
        }}
        onKeyDown={handleTriggerKeyDown}
      >
        {leadingIcon ? (
          <span className="vc-combobox-leading-icon" aria-hidden="true">
            {leadingIcon}
          </span>
        ) : null}
        <span className={`vc-combobox-value${selectedOption ? '' : ' vc-combobox-value-placeholder'}`}>
          {selectedOption?.label ?? placeholder}
        </span>
        <ChevronDown
          className={`vc-combobox-chevron${open ? ' vc-combobox-chevron-open' : ''}`}
          strokeWidth={2}
          aria-hidden="true"
        />
      </button>
      {menu}
    </div>
  )
}
