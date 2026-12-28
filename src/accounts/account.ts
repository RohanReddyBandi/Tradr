import { forgetSaved, isNumber, isText, readSaved, writeSaved } from '../game/saved'
import { AccountProblem, whyOf } from './problems'
import type { Claimed } from './server'
import { contents, forAccount, freshSave, mergeSaves, type SaveFile } from './saveFile'
import { sync, type Copies } from './sync'

// Your account on this device: whether you're signed in, and keeping its copy
// of your progress up to date. The game never waits for any of it.

export type Status = 'saved' | 'saving' | 'unreachable' | 'expired' | 'outdated'

export interface AccountState {
  email: string
  username: string | null
  shared: boolean // is their page on?
  status: Status
}

// What this needs from server.ts (the tests have one of their own). `me` is who
// this device thinks is signed in: it does nothing if that's no longer true.
export interface Server {
  sendCode(email: string): Promise<void>
  enterCode(email: string, code: string): Promise<{ id: string; email: string }>
  signOut(): Promise<void>
  load(me: string, seen: number): Promise<{ rev: number | null; data: unknown; username: string | null; shared: boolean | null }>
  store(me: string, save: SaveFile, seen: number, page: string): Promise<number | null>
  claimUsername(me: string, wanted: string, page: string): Promise<Claimed>
  sharePage(me: string, visible: boolean): Promise<void>
  deleteAccount(me: string): Promise<void>
}

// The progress on this device.
export interface Device {
  read(): SaveFile
  write(save: SaveFile): void
}

// Remembered between visits.
interface Remembered {
  id: string
  email: string
  username: string | null
  shared: boolean
  rev: number // the copy this device last had
  had: string // a fingerprint of it, to tell whether anything has changed since
}

const KEY = 'tradr:account:v1'
const PAUSE = 3000 // wait this long after a change, so a burst of them is saved once

function readRemembered(): Remembered | null {
  const saved = readSaved(KEY) as Partial<Remembered> | null
  if (!saved || !isText(saved.id) || !isText(saved.email) || !isNumber(saved.rev) || !isText(saved.had)) return null
  return { id: saved.id, email: saved.email, username: isText(saved.username) ? saved.username : null, shared: saved.shared !== false, rev: saved.rev, had: saved.had }
}

// A short fingerprint of a long text (cyrb53): not a secret, just quick to compare.
function fingerprint(text: string): string {
  let a = 0xdeadbeef
  let b = 0x41c6ce57
  for (let k = 0; k < text.length; k++) {
    const c = text.charCodeAt(k)
    a = Math.imul(a ^ c, 2654435761)
    b = Math.imul(b ^ c, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return `${(b >>> 0).toString(36)}${(a >>> 0).toString(36)}`
}
const markOf = (save: SaveFile) => fingerprint(contents(forAccount(save)))

// `download` fetches server.ts, and `pageFor` works out what your page shows.
export function createAccount(download: () => Promise<Server>, pageFor: (save: SaveFile) => string) {
  const connect = () => download().catch(() => Promise.reject(new AccountProblem('unreachable')))
  let remembered = readRemembered()
  let status: Status = 'saved'
  let device: Device | null = null
  let running: Promise<void> | null = null
  let again = false // something changed while a sync was running
  let timer: ReturnType<typeof setTimeout> | undefined

  let state: AccountState | null = null
  const listeners = new Set<() => void>()
  const unsaved = () => !!remembered && !!device && markOf(device.read()) !== remembered.had
  function show() {
    // With nothing waiting to be saved, being out of reach doesn't matter.
    const now = status === 'unreachable' && !unsaved() ? 'saved' : status
    state = remembered && { email: remembered.email, username: remembered.username, shared: remembered.shared, status: now }
    for (const listener of listeners) listener()
  }
  function remember(next: Remembered | null) {
    remembered = next
    if (next) writeSaved(KEY, next)
    else forgetSaved(KEY)
    show()
  }
  show()

  async function syncOnce() {
    if (!remembered || !device) return
    const { id, rev, had } = remembered
    status = 'saving'
    show()
    try {
      const server = await connect()
      const mine = device.read()
      let page = { username: remembered.username, shared: remembered.shared }
      const copies: Copies = {
        load: async (seen) => {
          const found = await server.load(id, seen)
          page = { username: found.username, shared: found.shared !== false }
          return found
        },
        store: (save, seen, card) => server.store(id, save, seen, card),
      }
      const level = await sync(copies, mine, rev, markOf(mine) !== had, pageFor)
      if (remembered?.id !== id) return // signed out meanwhile
      // Cards played while that was going on stay, and go up next time.
      const now = device.read()
      const both = now === mine ? level.save : mergeSaves(now, level.save)
      if (contents(both) !== contents(now)) device.write(both)
      if (now !== mine) again = true
      status = 'saved'
      remember({ ...remembered, ...page, rev: level.rev, had: markOf(level.save) })
    } catch (error) {
      const why = whyOf(error)
      status = why === 'expired' || why === 'outdated' ? why : 'unreachable'
      show()
    }
  }

  // One at a time. Asking during a sync means another one straight after it.
  function syncNow(): Promise<void> {
    clearTimeout(timer)
    if (running) {
      again = true
      return running
    }
    running = (async () => {
      do {
        again = false
        await syncOnce()
      } while (again && status === 'saved')
      running = null
    })()
    return running
  }

  return {
    state: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },

    // Called once the app is up. Catches up now, and again whenever you come back.
    start(on: Device) {
      device = on
      if (remembered) void syncNow()
      const back = () => {
        if (remembered && status !== 'expired' && (!document.hidden || unsaved())) void syncNow()
      }
      // Somebody signed in or out in another tab, so what's saved here is theirs
      // now. This tab lets go of the old account and starts again from that.
      const elsewhere = ({ key }: StorageEvent) => {
        if ((key !== KEY && key !== null) || readRemembered()?.id === remembered?.id) return
        clearTimeout(timer)
        remembered = null
        setTimeout(() => location.reload(), 300) // once the other tab has finished saving
      }
      document.addEventListener('visibilitychange', back)
      window.addEventListener('online', back)
      window.addEventListener('storage', elsewhere)
      return () => {
        document.removeEventListener('visibilitychange', back)
        window.removeEventListener('online', back)
        window.removeEventListener('storage', elsewhere)
        clearTimeout(timer)
      }
    },

    // The progress on this device changed.
    changed() {
      if (!remembered || !device || status === 'expired' || status === 'outdated') return
      if (running) again = true
      else if (unsaved()) {
        clearTimeout(timer)
        timer = setTimeout(() => void syncNow(), PAUSE)
      }
    },

    syncNow,

    sendCode: async (email: string) => (await connect()).sendCode(email),

    // Signs in, and adds what you've done on this device to the account. If that
    // part can't get through yet, it's tried again later like any other save.
    async enterCode(email: string, code: string) {
      const user = await (await connect()).enterCode(email, code)
      // If somebody else was signed in here, what's on this device is theirs, and
      // their account has it. It doesn't get mixed into this one.
      if (remembered && remembered.id !== user.id) device?.write(freshSave())
      await running
      remember({ id: user.id, email: user.email, username: null, shared: true, rev: 0, had: '' })
      await syncNow()
    },

    async claimUsername(wanted: string) {
      if (!remembered || !device) throw new AccountProblem('expired')
      const { id } = remembered
      const answer = await (await connect()).claimUsername(id, wanted, pageFor(device.read()))
      if (answer !== 'ok') throw new AccountProblem(answer === 'taken' ? 'taken' : answer === 'too often' ? 'often' : 'reserved')
      if (remembered?.id === id) remember({ ...remembered, username: wanted.toLowerCase() })
    },

    async sharePage(visible: boolean) {
      if (!remembered) throw new AccountProblem('expired')
      const { id } = remembered
      await (await connect()).sharePage(id, visible)
      if (remembered?.id === id) remember({ ...remembered, shared: visible })
    },

    // Leaves this device as if it were new. Your progress is in your account, so
    // this makes sure of that first (unless you've said to go ahead anyway).
    async signOut(anyway = false) {
      if (!anyway) {
        await syncNow()
        if (unsaved()) throw new AccountProblem('unsaved')
      }
      await (await connect()).signOut()
      remember(null)
      device?.write(freshSave())
    },

    // Deletes the account. What's on this device stays.
    async deleteAccount() {
      if (!remembered) throw new AccountProblem('expired')
      const { id } = remembered
      const server = await connect()
      await server.deleteAccount(id)
      remember(null)
      await server.signOut()
    },
  }
}

export type AccountStore = ReturnType<typeof createAccount>
