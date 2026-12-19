import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'

type Choices = {
  label: string
  options: readonly (string | readonly [value: string, text: string])[]
  name?: string
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  required?: boolean
  disabled?: boolean
}

// The menu lives in the top layer so dialogs and scrollable panels cannot crop it.
function position(button: HTMLElement, menu: HTMLElement, close: () => void) {
  const box = button.getBoundingClientRect()
  if (box.bottom <= 0 || box.top >= innerHeight || button.matches(':disabled')) return close()
  const scale = button.currentCSSZoom || 1
  const gap = 6
  const width = Math.min(innerWidth - 2 * gap, Math.max(box.width, 200 * scale))
  const left = Math.max(gap, Math.min(box.left, innerWidth - gap - width))
  const below = innerHeight - box.bottom
  const up = below < 260 * scale && below < box.top
  const available = Math.max(0, (up ? box.top : below) - 2 * gap)
  Object.assign(menu.style, {
    width: `${width / scale}px`, left: `${left / scale}px`,
    maxHeight: `min(18rem, ${available / scale}px)`,
    top: up ? 'auto' : `${(box.bottom + gap) / scale}px`,
    bottom: up ? `${(innerHeight - box.top + gap) / scale}px` : 'auto',
  })
}

export function Dropdown({ label, name, options, value, defaultValue, onChange, required, disabled }: Choices) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const popup = useRef<HTMLDivElement>(null)
  const typed = useRef({ text: '', time: 0 })
  const [local, save] = useState(defaultValue)
  const [invalid, warn] = useState(false)
  const [cursor, move] = useState<number>()
  const items = options.map(option => typeof option === 'string' ? [option, option] : option)
  const current = Math.max(0, items.findIndex(([key]) => key === (value ?? local)))
  const active = cursor === undefined ? current : Math.min(cursor, items.length - 1)
  const open = cursor !== undefined && !disabled && items.length > 0

  function close() {
    typed.current.text = ''
    move(undefined)
  }
  function choose(index: number) {
    if (!items[index] || trigger.current?.matches(':disabled')) return
    close()
    trigger.current?.focus({ preventScroll: true })
    const key = items[index][0]
    if (key) warn(false)
    if (current === index) return
    save(key)
    onChange?.(key)
  }
  function keys(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.metaKey || e.ctrlKey || e.nativeEvent.isComposing) return
    if (e.key === 'Tab') return close()
    if (e.key === 'Escape' && !open) return
    const last = items.length - 1
    switch (e.key) {
      case 'Enter':
      case ' ': open ? choose(active) : move(current); break
      case 'Escape': e.stopPropagation(); close(); break
      case 'Home': move(0); break
      case 'End': move(last); break
      case 'ArrowDown': move(open ? Math.min(last, active + 1) : current); break
      case 'ArrowUp': move(open ? Math.max(0, active - 1) : current); break
      default: {
        if (e.key.length !== 1 || e.altKey) return
        const now = performance.now()
        const key = e.key.toLocaleLowerCase()
        const prefix = now - typed.current.time < 700 ? typed.current.text : ''
        const text = prefix === key ? key : prefix + key
        typed.current = { time: now, text }
        for (let i = 0; i < items.length; i++) {
          const index = (active + i + (text.length === 1 ? 1 : 0)) % items.length
          if (items[index][1].toLocaleLowerCase().startsWith(text)) { move(index); break }
        }
      }
    }
    e.preventDefault()
  }
  useLayoutEffect(() => {
    if (!open) return
    const button = trigger.current!, menu = popup.current!
    const place = () => position(button, menu, close)
    const outside = (e: PointerEvent) => {
      if (!button.parentElement?.contains(e.target as Node)) close()
    }
    button.focus({ preventScroll: true })
    menu.showPopover?.()
    place()
    const resize = new ResizeObserver(place)
    resize.observe(button)
    const listeners = new AbortController()
    const { signal } = listeners
    window.addEventListener('resize', place, { signal })
    window.addEventListener('scroll', e => { if (e.target !== menu) place() }, { capture: true, signal })
    window.addEventListener('blur', close, { signal })
    document.addEventListener('visibilitychange', close, { signal })
    document.addEventListener('pointerdown', outside, { capture: true, signal })
    return () => {
      listeners.abort()
      resize.disconnect()
      menu.hidePopover?.()
    }
  }, [open])
  useLayoutEffect(() => {
    if (open) popup.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [open, active])
  return (
    <div className="dropdown">
      <label id={`${id}-label`} htmlFor={id}>{label}</label>
      <button id={id} ref={trigger} type="button" role="combobox" className="dropdown-trigger"
        aria-labelledby={`${id}-label`} aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-menu`}
        aria-activedescendant={open ? `${id}-${active}` : undefined} aria-required={required}
        aria-invalid={invalid} aria-describedby={invalid ? `${id}-error` : undefined}
        disabled={disabled || !items.length} onKeyDown={keys} onBlur={close}
        onClick={() => open ? close() : move(current)}>
        <bdi>{items[current]?.[1]}</bdi>
        <svg aria-hidden="true" viewBox="0 0 24 16" fill="currentColor">
          <path d="M1 2h5l6 7 6-7h5L12 14zM8 1h8l-4 5z"/>
        </svg>
      </button>
      <div ref={popup} id={`${id}-menu`} className="dropdown-menu" popover="manual" hidden={!open}
        role="listbox" aria-labelledby={`${id}-label`} onMouseDown={e => e.preventDefault()}>
        {open && items.map(([key, text], i) =>
          <div id={`${id}-${i}`} key={key} role="option" aria-selected={current === i}
            data-active={active === i} onClick={() => choose(i)}
            onPointerMove={e => { if (e.pointerType === 'mouse') move(i) }}>
            <bdi>{text}</bdi>
            {current === i && <svg aria-hidden="true" viewBox="0 0 20 16">
              <path d="m2 8 5 5L18 2" stroke="currentColor" strokeWidth="3" fill="none"/>
            </svg>}
          </div>)}
      </div>
      {/* Keep native form submission and required-field checks, with focus on the visible control. */}
      {name && <select hidden name={name} value={items[current]?.[0]} disabled={disabled} required={required}
        onChange={e => choose(e.target.selectedIndex)}
        onInvalid={e => { e.preventDefault(); warn(true); trigger.current?.focus() }}>
        {items.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>}
      {invalid && <p id={`${id}-error`} role="alert">Choose an option to continue.</p>}
    </div>
  )
}
