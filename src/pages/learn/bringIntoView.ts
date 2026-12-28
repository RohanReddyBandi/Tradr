// On a small screen, what comes next can land past the edge. This slides the page
// just far enough to show `first` down to `last` (as much as fits, from the top),
// and does nothing when it's in view already. A button pinned over the bottom of
// the page takes up `pinned` of the room.
// (scrollIntoView would move the whole page too, up under the phone's clock.)
export function bringIntoView(first: Element | null, last = first, pinned = 0) {
  const box = first?.closest('[data-scrolls]')
  if (!first || !last || !box) return
  const b = box.getBoundingClientRect()
  const top = first.getBoundingClientRect().top - 16 - b.top // below 0: the top is out of view
  const bottom = last.getBoundingClientRect().bottom + 16 + pinned - b.bottom // above 0: the bottom is
  let by = top < 0 ? top : Math.min(top, Math.max(0, bottom))
  if (by < 0 && box.scrollTop + by < 64) by = -box.scrollTop // nearly at the top: all the way, or the title is left cut in half
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (by) box.scrollBy({ top: by, behavior: still ? 'auto' : 'smooth' })
}
