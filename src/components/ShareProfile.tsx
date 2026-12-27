import { useMemo } from 'react'
import { pageLink } from '../accounts/names'
import type { Profile } from '../game/useProfile'
import { profileLink, publicProfile } from '../lib/profileLink'
import type { Stats } from '../lib/stats'
import { profileReel } from '../reel/profile'
import { ShareSheet } from './ShareSheet'

interface Props {
  stats: Stats
  balance: number
  mastered: number
  profile: Profile
  onProfile: (profile: Profile) => void
  username: string | null // they have a page of their own to share
  onClose: () => void
}

// Today, where you are, as YYYY-MM-DD.
const today = () => new Date().toLocaleDateString('en-CA')

// Sharing how you're doing: a link to your page (or, without an account, to
// your profile as it is today), or a picture of it for a story.
export default function ShareProfile({ stats, balance, mastered, profile, onProfile, username, onClose }: Props) {
  const snapshot = useMemo(() => publicProfile(profile, stats, balance, mastered, today()), [profile, stats, balance, mastered])
  const reel = useMemo(() => profileReel(snapshot), [snapshot])
  return (
    <ShareSheet
      title="Share your profile"
      reel={reel}
      preview="A preview of your profile as a picture"
      file="tradr-profile"
      video
      link={{
        url: username ? pageLink(username) : profileLink(snapshot),
        text: 'See how I trade. Think you can do better?',
        button: 'Send your profile',
        note: username ? 'Anyone with the link sees your page, and it stays up to date.' : 'Anyone with the link sees your profile as it is today.',
      }}
      profile={profile}
      onProfile={onProfile}
      onClose={onClose}
    />
  )
}
