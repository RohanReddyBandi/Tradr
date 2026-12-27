import { useEffect, useState } from 'react'
import { AVATARS } from '../lib/avatars'
import { isClean, tidyName } from '../lib/names'

// Who you are to other people: the name and picture on anything you share.
// Saved in this browser.
export interface Profile {
  name: string // '' until you choose one
  avatar: number // which of lib/avatars.ts
}

const KEY = 'tradr:profile:v1'

// Reads a saved profile, fixing or refusing anything that isn't right.
export function parseProfile(raw: string | null): Profile | null {
  if (!raw) return null
  try {
    const saved = JSON.parse(raw) as Partial<Profile> | null
    if (typeof saved?.name !== 'string' || !Number.isInteger(saved.avatar)) return null
    const name = tidyName(saved.name)
    return { name: isClean(name) ? name : '', avatar: AVATARS[saved.avatar!] ? saved.avatar! : 0 }
  } catch {
    return null
  }
}

function load(): Profile {
  try {
    const saved = parseProfile(localStorage.getItem(KEY))
    if (saved) return saved
  } catch {
    // Storage is blocked: carry on with a fresh one.
  }
  return { name: '', avatar: Math.floor(Math.random() * AVATARS.length) }
}

export function useProfile() {
  const [profile, setProfile] = useState(load)
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(profile))
    } catch {
      // Storage is full or blocked: it lasts until the page closes.
    }
  }, [profile])
  return { profile, setProfile }
}

export type ProfileState = ReturnType<typeof useProfile>
