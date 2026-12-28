import { useCallback, useEffect, useState } from 'react'
import { isSharedLink, pathOf, placeIn, titleOf, type Place } from '../lib/place'

// Which screen is showing. It follows the address, so Back, Forward and a
// reload all do what people expect.
export function usePlace() {
  const [place, setPlace] = useState(() => placeIn(location.pathname))

  useEffect(() => {
    const follow = () => setPlace(placeIn(location.pathname))
    addEventListener('popstate', follow)
    return () => removeEventListener('popstate', follow)
  }, [])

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
      else history.pushState({ from: location.pathname }, '', path)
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
