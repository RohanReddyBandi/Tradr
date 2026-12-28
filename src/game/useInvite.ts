import { useEffect, useState } from 'react'
import { challengeCard, challengeInPath, decodeChallenge, type Challenge } from '../lib/challenge'
import { isSharedLink } from '../lib/place'
import { loadRealWindows } from '../lib/realCards'
import type { ChartCard } from '../types'

// A challenge link somebody followed. A real chart takes a moment to load;
// a link can also be cut off, or be from before the charts last changed.
export type Invite =
  | { state: 'loading'; challenge: Challenge }
  | { state: 'ready'; challenge: Challenge; card: ChartCard }
  | { state: 'old' | 'broken' | 'missing' | 'offline' }

export function readInvite(path: string): Invite | null {
  const code = challengeInPath(path)
  if (!code) return null
  const decoded = decodeChallenge(code)
  if (!decoded.ok) return { state: decoded.why }
  const { challenge } = decoded
  if (challenge.origin.kind === 'real') return { state: 'loading', challenge }
  const card = challengeCard(challenge, [])
  return card ? { state: 'ready', challenge, card } : { state: 'missing' }
}

export function useInvite() {
  const [invite, setInvite] = useState(() => readInvite(location.pathname))

  useEffect(() => {
    if (invite?.state !== 'loading') return
    let current = true
    const { challenge } = invite
    loadRealWindows().then(
      (windows) => {
        if (!current) return
        const card = challengeCard(challenge, windows)
        setInvite(card ? { state: 'ready', challenge, card } : { state: 'missing' })
      },
      () => current && setInvite({ state: 'offline' }),
    )
    return () => {
      current = false
    }
  }, [invite])

  return { invite, open: (path: string) => setInvite(readInvite(path)), close: () => setInvite(null) }
}

// Once a friend's chart has been played (or its link turned out not to work),
// the address goes back to the front page, so a reload doesn't bring it back.
export function forgetLink() {
  if (isSharedLink(location.pathname)) history.replaceState(null, '', '/')
}
