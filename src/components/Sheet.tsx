import { useEffect, useId, useRef, type ReactNode } from 'react'
import { motion } from 'motion/react'

interface Props {
  title: ReactNode
  onClose: () => void
  footer?: ReactNode // buttons that stay in view while the rest scrolls
  children: ReactNode
}

// Room at the bottom for the phone's home bar (gone while the keyboard is up).
const HOME_BAR = 'pb-[max(1.25rem,env(safe-area-inset-bottom))] typing:pb-5'

// A panel over the page: it slides up from the bottom on phones and sits in
// the middle on desktop. Escape or a tap outside closes it.
export function Sheet({ title, onClose, footer, children }: Props) {
  const panel = useRef<HTMLDivElement>(null)
  const name = useId()
  // The latest onClose, so the effect below runs once rather than on every render.
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    panel.current?.focus()
    // Capture phase, and stopped there, so the page's own Escape (like
    // "back to the card") doesn't fire as well.
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Tab') keepInside(event, panel.current!)
      if (event.key !== 'Escape') return
      event.stopPropagation()
      close.current()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      previous?.focus?.()
    }
  }, [])

  return (
    <div className="fixed inset-x-0 top-0 bottom-[var(--keyboard,0px)] z-50 flex items-end justify-center pt-[env(safe-area-inset-top)] lg:items-center lg:p-6">
      <motion.div
        className="fixed inset-0 bg-black/70"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.15 }}
        aria-hidden="true"
      />
      <motion.div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={name}
        tabIndex={-1}
        className="relative flex max-h-[min(88dvh,100%)] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-edge bg-card outline-none sideways:max-h-[min(96dvh,100%)] sideways:max-w-2xl lg:max-h-[80vh] lg:rounded-3xl"
        // iPhone Safari colors its toolbar from whatever is at the bottom edge as this appears.
        // So the panel is solid from the start, moves less than its own bottom margin, and
        // only what's on it fades in.
        initial={{ y: 16 }}
        animate={{ y: 0 }}
        transition={{ type: 'spring', stiffness: 420, damping: 36 }}
      >
        <motion.div className="flex min-h-0 flex-col" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>
          <div className="flex items-start justify-between gap-3 border-b border-edge px-5 pt-4 pb-3">
            <div id={name} className="min-w-0 pt-1.5">
              {title}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full text-soft transition-colors hover:bg-neutral-900 hover:text-white"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M4 4l10 10M14 4L4 14" />
              </svg>
            </button>
          </div>
          <div className={`overflow-y-auto px-5 pt-4 ${footer ? 'pb-4' : HOME_BAR}`}>{children}</div>
          {footer && (
            <div className={`relative shrink-0 px-5 pt-2 ${HOME_BAR}`}>
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-full h-4 bg-linear-to-t from-card to-transparent" />
              {footer}
            </div>
          )}
        </motion.div>
      </motion.div>
    </div>
  )
}

// Tab goes round inside the panel, not out to the page behind it.
function keepInside(event: KeyboardEvent, panel: HTMLElement) {
  const stops = [...panel.querySelectorAll<HTMLElement>('a[href], button:enabled, input:enabled, textarea:enabled, [tabindex="0"]')].filter((el) => el.offsetParent)
  const [first, last] = event.shiftKey ? [stops[stops.length - 1], stops[0]] : [stops[0], stops[stops.length - 1]]
  const at = document.activeElement
  if (at !== last && at !== panel && panel.contains(at)) return
  event.preventDefault()
  first?.focus()
}
