import { useEffect, useState } from 'react'
import { Sheet } from '../components/Sheet'
import { isTextList, readSaved, writeSaved } from '../game/saved'
import { decodeProfile, type PublicProfile } from '../lib/profileLink'
import { ProfileView } from '../pages/ProfileView'
import { isFine, isUsername } from './names'
import { messageOf, whyOf } from './problems'
import type { ReportReason } from './server'

// Pages you've reported don't come up again on this device.
const REPORTED = 'tradr:reported:v1'
const reported = () => {
  const names = readSaved(REPORTED)
  return isTextList(names) ? names : []
}

const REASONS: { why: ReportReason; label: string }[] = [
  { why: 'name', label: 'The name is offensive' },
  { why: 'pretending', label: 'They’re pretending to be someone else' },
  { why: 'other', label: 'Something else' },
]

const TROUBLE = {
  missing: { title: 'There’s nobody here', body: 'This page may have been renamed or turned off. Check the link, or play some cards of your own.' },
  unreachable: { title: 'The page didn’t load', body: 'Check your connection, then open the link again.' },
  reported: { title: 'You reported this page', body: 'It won’t be shown to you again.' },
}

type State = { at: 'waiting' | keyof typeof TROUBLE } | { at: 'here'; profile: PublicProfile }

// Somebody's page: tradr-ebon.vercel.app/u/ and their username.
export function PublicPage({ username: asked, onPlay }: { username: string; onPlay: () => void }) {
  const username = asked.toLowerCase()
  const [state, setState] = useState<State>(() => ({
    at: !isUsername(username) || !isFine(username) ? 'missing' : reported().includes(username) ? 'reported' : 'waiting',
  }))
  const [reporting, setReporting] = useState(false)
  const [problem, setProblem] = useState('')

  useEffect(() => {
    if (state.at !== 'waiting') return
    let current = true
    import('./server')
      .then(({ publicProfile }) => publicProfile(username))
      .then(
        (card) => {
          const profile = card && decodeProfile(card)
          if (current) setState(profile ? { at: 'here', profile } : { at: 'missing' })
        },
        () => current && setState({ at: 'unreachable' }),
      )
    return () => {
      current = false
    }
  }, [state.at, username])

  async function report(why: ReportReason) {
    setProblem('')
    try {
      await (await import('./server')).reportProfile(username, why)
      writeSaved(REPORTED, [...reported(), username])
      setReporting(false)
      setState({ at: 'reported' })
    } catch (error) {
      setProblem(whyOf(error) === 'unreachable' ? 'That didn’t send. Check your connection and try again.' : messageOf(error))
    }
  }

  return (
    <>
      <ProfileView
        profile={state.at === 'here' ? state.profile : null}
        username={username}
        waiting={state.at === 'waiting'}
        trouble={state.at === 'here' || state.at === 'waiting' ? undefined : TROUBLE[state.at]}
        onPlay={onPlay}
      >
        {state.at === 'here' && (
          <div className="mt-3 flex justify-center">
            <button type="button" onClick={() => setReporting(true)} className="h-11 rounded-xl px-3 text-[14px] text-muted transition-colors hover:text-white">
              Report this page
            </button>
          </div>
        )}
      </ProfileView>
      {reporting && (
        <Sheet title={<div className="text-[17px] font-semibold tracking-tight">What&rsquo;s wrong with it?</div>} onClose={() => setReporting(false)}>
          <div className="flex flex-col gap-2.5">
            {REASONS.map(({ why, label }) => (
              <button
                key={why}
                type="button"
                onClick={() => void report(why)}
                className="min-h-13 rounded-2xl border border-neutral-800 px-4 text-left text-[16px] transition-colors hover:border-neutral-600"
              >
                {label}
              </button>
            ))}
            <p className="mt-1 text-[14px] leading-relaxed text-muted">We&rsquo;ll take a look, and you won&rsquo;t see this page again. They aren&rsquo;t told who reported it.</p>
            {problem && (
              <p role="alert" className="text-[14px] text-amber">
                {problem}
              </p>
            )}
          </div>
        </Sheet>
      )}
    </>
  )
}
