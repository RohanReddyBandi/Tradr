// On a small screen, what comes next can land past the edge. This slides the page
// just far enough to show `element` (its top, if it's too tall to show all of it),
// and does nothing when it's in view already.
// (scrollIntoView would move the whole page too, up under the phone's clock.)
export function bringIntoView(element: Element | null) {
  const box = element?.closest('[data-scrolls]')
  if (!element || !box) return
  const [e, b] = [element.getBoundingClientRect(), box.getBoundingClientRect()]
  const top = e.top - 16 - b.top // below 0: the top is out of view
  const bottom = e.bottom + 16 - b.bottom // above 0: the bottom is
  const by = top < 0 ? top : Math.min(top, Math.max(0, bottom))
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (by) box.scrollBy({ top: by, behavior: still ? 'auto' : 'smooth' })
}
