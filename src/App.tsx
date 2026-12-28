import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { Analytics, type BeforeSendEvent } from '@vercel/analytics/react'
import { usernameInPath } from './accounts/names'
import { useAccount } from './accounts/useAccount'
import { InviteSheet } from './components/InviteSheet'
import { Page } from './components/Page'
import { TabBar, TopBar } from './components/TabBar'
import { Walkthrough } from './components/Walkthrough'
import { useGame } from './game/useGame'
import { forgetLink, useInvite } from './game/useInvite'
import { useLearn } from './game/useLearn'
import { usePractice } from './game/usePractice'
import { usePlace } from './game/usePlace'
import { useProfile } from './game/useProfile'
import { walkthroughSeen } from './game/walkthrough'
import { later } from './later'
import { findEntry } from './lib/library'
import { isSharedLink, LEARN, placeIn, placeOf, titleOf } from './lib/place'
import { decodeProfile, profileInPath } from './lib/profileLink'
import { SwipePage } from './pages/SwipePage'

const LearnPage = later(() => import('./pages/LearnPage').then((m) => m.LearnPage))
const ProfilePage = later(() => import('./pages/ProfilePage').then((m) => m.ProfilePage))
const ProfileView = later(() => import('./pages/ProfileView').then((m) => m.ProfileView))
const PublicPage = later(() => import('./accounts/PublicPage').then((m) => m.PublicPage))

// Shared links have people's names in them, so visits are counted without them.
const withoutNames = (event: BeforeSendEvent) => ({ ...event, url: event.url.replace(/\/([cpu])\/[^?#]+/, '/$1/link') })

// Somebody's profile, from a link to their page or one that carries it all.
type Visit = { username: string } | { code: string }
function visitIn(path: string): Visit | null {
  const username = usernameInPath(path)
  if (username !== null) return __ACCOUNTS__ ? { username } : { code: '' }
  const code = profileInPath(path)
  return code === null ? null : { code }
}

// A friend's link has done its job, so the address and title go back to the app's own.
function leaveLink() {
  forgetLink()
  document.title = titleOf(placeIn(location.pathname))
}

export default function App() {
  const { place, go, up } = usePlace()
  const { tab } = place
  const game = useGame()
  const practice = usePractice()
  const learn = useLearn()
  const you = useProfile()
  const account = useAccount({ game, practice, learn, you })
  // Arriving from a link: a chart a friend sent, or somebody's profile.
  const { invite, open: openInvite, close: closeInvite } = useInvite()
  const [visiting, setVisiting] = useState(() => visitIn(location.pathname))
  // New players get a short walkthrough on their first visit to the deck
  // (unless a friend's chart is waiting; that comes with its own few words).
  const [showIntro, setShowIntro] = useState(() => game.history.length === 0 && !walkthroughSeen() && !invite)

  // In the phone app, those links arrive while it's running too. A new one takes
  // the place of whatever the last one opened.
  const followLink = useRef((path: string) => {
    if (!isSharedLink(path)) {
      setVisiting(null)
      closeInvite()
      return go(placeIn(path))
    }
    setVisiting(visitIn(path))
    openInvite(path)
  })
  useEffect(() => {
    if (!__IN_APP__) return
    let stop: (() => void) | null = null
    let gone = false
    void import('./native/start').then((phone) => {
      if (!gone) stop = phone.onLink(followLink.current)
    })
    return () => {
      gone = true
      stop?.()
    }
  }, [])

  // Open a pattern in Learn by the name it goes by, or one of its lessons.
  function openLearn(name: string) {
    const entry = findEntry(name)
    go(entry ? placeOf(entry.name) : name === LEARN.exits ? { tab: 'learn', at: name } : { tab: 'learn' })
  }

  function endVisit() {
    setVisiting(null)
    leaveLink()
  }

  function startChallenge() {
    if (invite?.state !== 'ready') return
    game.playChallenge(invite.card)
    closeInvite()
    go({ tab: 'swipe' })
  }

  // Once the friend's chart has played out, the link has done its job.
  const challengeDone = !!game.review?.card.challenge && game.review.settled
  useEffect(() => {
    if (challengeDone) leaveLink()
  }, [challengeDone])

  return (
    // reducedMotion="user": if the device asks for less motion, skip the
    // sliding and scaling animations.
    <MotionConfig reducedMotion="user">
      <div className="flex h-[calc(100dvh-var(--keyboard,0px))] flex-col pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
        <TopBar active={tab} onGo={go} balance={game.balance} />

        {/* Phones: one column. Tablets: a slightly wider column with edges.
            Desktop (and a phone on its side): the full width, laid out by each page. */}
        <div className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col md:max-w-lg md:border-x md:border-edge lg:max-w-none lg:border-x-0 sideways:max-w-none sideways:border-x-0">
          <main className="min-h-0 flex-1">
            {tab === 'swipe' && <SwipePage game={game} you={you} onLearn={openLearn} onHowItWorks={() => setShowIntro(true)} />}
            <Page>
              {tab === 'learn' && <LearnPage history={game.history} place={place} go={go} up={up} practice={practice} learn={learn} />}
              {tab === 'profile' && <ProfilePage game={game} you={you} practice={practice.progress} learn={learn.progress} account={account} onVisit={(username) => setVisiting({ username })} onPlay={() => go({ tab: 'swipe' })} onLearn={openLearn} />}
            </Page>
          </main>
          {/* The trade setup is a focused step with its own back button, so the phone tabs step
              aside. They wait for the screen before it to fade, so it doesn't jump. */}
          <AnimatePresence initial={false}>
            {!(tab === 'swipe' && game.pending) && (
              <motion.div
                className="shrink-0 overflow-hidden lg:hidden"
                initial={{ height: 0 }}
                animate={{ height: 'auto', transition: { delay: 0.25, duration: 0 } }}
                exit={{ height: 0, transition: { delay: 0.15, duration: 0 } }}
              >
                <TabBar active={tab} onGo={go} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      {invite ? (
        <InviteSheet
          invite={invite}
          firstTime={game.history.length === 0}
          onStart={startChallenge}
          onClose={() => {
            closeInvite()
            leaveLink()
          }}
        />
      ) : __ACCOUNTS__ && visiting && 'username' in visiting ? (
        <Page cover>
          <PublicPage key={visiting.username} username={visiting.username} onPlay={endVisit} />
        </Page>
      ) : visiting && 'code' in visiting ? (
        <Page cover>
          <ProfileView profile={decodeProfile(visiting.code)} onPlay={endVisit} />
        </Page>
      ) : (
        tab === 'swipe' && showIntro && !game.pending && !game.review && <Walkthrough onDone={() => setShowIntro(false)} />
      )}
      {/* Vercel Web Analytics: counts visits (no cookies) once it's switched on in
          the Vercel dashboard. It does nothing when running locally, and the
          phone app doesn't have it. */}
      {!__IN_APP__ && <Analytics beforeSend={withoutNames} />}
    </MotionConfig>
  )
}
