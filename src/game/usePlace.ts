import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { isSharedLink, pathOf, placeIn, titleOf, type Place } from '../lib/place'

// The parts of a screen that scroll. They're inside the page, so the browser
// doesn't know to put them back where they were when you go Back.
const scrollers = () => [...document.querySelectorAll<HTMLElement>('[data-scrolls]')]

// Which screen is showing. It follows the address, so Back, Forward and a
// reload all do what people expect.
export function usePlace() {
  const [place, setPlace] = useState(() => placeIn(location.pathname))
  const leftAt = useRef<number[] | null>(null) // how far down it was, on the way back to a screen

  useEffect(() => {
    const follow = (event: PopStateEvent) => {
      leftAt.current = event.state?.scrolled ?? null
      setPlace(placeIn(location.pathname))
    }
    addEventListener('popstate', follow)
    return () => removeEventListener('popstate', follow)
  }, [])

  // (A page's own effects have already run by now, so this has the last word.)
  useLayoutEffect(() => {
    const places = leftAt.current
    leftAt.current = null
    if (places) scrollers().forEach((element, k) => (element.scrollTop = places[k] ?? 0))
  }, [place])

  // The title follows along, except on a friend's link, which has its own.
  useEffect(() => {
    if (!isSharedLink(location.pathname)) document.title = titleOf(place)
  }, [place])

  // Go somewhere. `instead` swaps this screen for the next one, so paging
  // through patterns doesn't leave Back with every one of them to undo.
  const go = useCallback((next: Place, { instead = false } = {}) => {
    const path = pathOf(next)
    if (path !== pathOf(placeIn(location.pathname))) {
      if (instead) history.replaceState(history.state, '', path)
      else {
        history.replaceState({ ...history.state, scrolled: scrollers().map((element) => element.scrollTop) }, '')
        history.pushState({ from: location.pathname }, '', path)
      }
    }
    setPlace(next)
  }, [])

  // Up a level. If you came from there, that's the same as Back.
  const up = useCallback(
    (next: Place) => {
      if (history.state?.from === pathOf(next)) history.back()
      else go(next)
    },
    [go],
  )

  return { place, go, up }
}

export type Moves = ReturnType<typeof usePlace>
