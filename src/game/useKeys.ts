import { useEffect, useRef } from 'react'

// A screen's keyboard shortcuts. `onKey` gets every key pressed for the screen
// itself, and says whether it used it.
export function useKeys(onKey: (key: string) => boolean) {
  // The latest onKey, so there's one listener for as long as the screen is up.
  const latest = useRef(onKey)
  useEffect(() => {
    latest.current = onKey
  })
  useEffect(() => {
    let mouse = false // used since the last Tab
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Tab') mouse = false
      if (isForTheScreen(event, mouse) && latest.current(event.key)) event.preventDefault()
    }
    const onPointerDown = () => {
      mouse = true
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('pointerdown', onPointerDown)
    }
  }, [])
}

export function isForTheScreen({ key, target, metaKey, ctrlKey, altKey, repeat, defaultPrevented }: KeyboardEvent, mouse: boolean): boolean {
  // The browser's own (Cmd+← goes back), a key still held down from the screen before, or already used.
  if (metaKey || ctrlKey || altKey || repeat || defaultPrevented) return false
  if (document.querySelector('[aria-modal="true"]')) return false // a panel is open
  if (key === 'Escape' || !(target instanceof Element)) return true
  if (target.matches('input, textarea, select')) return false // typing
  // Enter and Space press the button you've tabbed to, but not one you only clicked.
  return mouse || !((key === 'Enter' || key === ' ') && target.matches('a, button, [role]'))
}
