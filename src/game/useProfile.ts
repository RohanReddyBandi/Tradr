import { useCallback, useEffect, useState } from 'react'
import { AVATARS } from '../lib/avatars'
import { isClean, tidyName } from '../lib/names'
import { isNumber, readSaved, writeSaved } from './saved'

// Who you are to other people: the name and picture on anything you share.
export interface Profile {
  name: string // '' until you choose one
  avatar: number // which of lib/avatars.ts
  at?: number // when you last changed either one
}

const KEY = 'tradr:profile:v1'

// Reads a saved profile, fixing or refusing anything that isn't right.
export function readProfile(value: unknown): Profile | null {
  const saved = value as Partial<Profile> | null
  if (typeof saved?.name !== 'string' || !Number.isInteger(saved.avatar)) return null
  const name = tidyName(saved.name)
  return { name: isClean(name) ? name : '', avatar: AVATARS[saved.avatar!] ? saved.avatar! : 0, ...(isNumber(saved.at) && { at: saved.at }) }
}

export const newProfile = (): Profile => ({ name: '', avatar: Math.floor(Math.random() * AVATARS.length) })

export function useProfile() {
  const [profile, adopt] = useState(() => readProfile(readSaved(KEY)) ?? newProfile())
  useEffect(() => writeSaved(KEY, profile), [profile])
  const setProfile = useCallback((p: Profile) => adopt({ ...p, at: Date.now() }), [])
  return { profile, setProfile, adopt }
}

export type ProfileState = ReturnType<typeof useProfile>
