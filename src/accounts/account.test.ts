import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { openDatabase } from '../../scripts/lib/accounts-db.mjs'
import { NEW_GAME, type SavedGame } from '../game/useGame'
import type { TradeRecord } from '../lib/stats'
import { createAccount, type AccountStore, type Server } from './account'
import { AccountProblem, type Why } from './problems'
import { contents, freshSave, type SaveFile } from './saveFile'

// Phones and laptops signing in, playing and saving, against the real rules in
// supabase/setup.sql.

let base: Awaited<ReturnType<typeof openDatabase>>
beforeAll(async () => {
  base = await openDatabase()
}, 60_000)

// A browser's storage, one for each device.
const storage = () => {
  const kept = new Map<string, string>()
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }
}

const page = (save: SaveFile) => `1~0~${save.game.history.length}~${save.profile.name}`
let clock = 1000

class Phone {
  storage = storage()
  save: SaveFile = freshSave()
  user: string | null = null
  online = true
  beforeStore: (() => unknown) | null = null // something that happens just as this device saves
  calls = 0
  account: AccountStore = this.open()

  // The app starting on this device.
  open(): AccountStore {
    vi.stubGlobal('localStorage', this.storage)
    const ask = async (me: string, sql: string, values: unknown[] = []) => {
      this.calls++
      if (!this.online) throw new AccountProblem('unreachable')
      if (!this.user || this.user !== me) throw new AccountProblem('expired')
      return (await base.as(this.user, sql, values).catch((e: Error) => Promise.reject(new AccountProblem(/foreign key/.test(e.message) ? 'expired' : 'failed'))))[0] as Record<string, never>
    }
    const server: Server = {
      sendCode: async () => {},
      enterCode: async (email, code) => {
        if (code !== '123456') throw new AccountProblem('code')
        const found = (await base.db.query('select id from auth.users where email = $1', [email])).rows[0] as { id: string } | undefined
        this.user = found?.id ?? ((await base.addUser(email)) as string)
        return { id: this.user, email }
      },
      signOut: async () => void (this.user = null),
      load: async (me, seen) => (await ask(me, 'select * from load_save($1)', [seen])) as never,
      store: async (me, save, seen, card) => {
        const first = this.beforeStore
        this.beforeStore = null
        await first?.()
        return (await ask(me, 'select store_save($1, $2, $3) as rev', [JSON.stringify(save), seen, card])).rev
      },
      claimUsername: async (me, name, card) => (await ask(me, 'select claim_username($1, $2) as answer', [name, card])).answer,
      sharePage: async (me, on) => void (await ask(me, 'select share_page($1)', [on])),
      deleteAccount: async (me) => void (await ask(me, 'select delete_account()')),
    }
    this.account = createAccount(async () => server, page)
    this.account.start({ read: () => this.save, write: (save) => void (this.save = save) })
    return this.account
  }

  // Everything it does reads and writes its own storage.
  async do(what: (account: AccountStore) => unknown) {
    vi.stubGlobal('localStorage', this.storage)
    await what(this.account)
  }
  signIn = (email: string) => this.do((a) => a.enterCode(email, '123456'))
  sync = () => this.do((a) => a.syncNow())

  play(...results: number[]) {
    for (const pnl of results) {
      const { game } = this.save
      const balance = Math.round((game.balance + pnl) * 100) / 100
      const at = clock++
      const record: TradeRecord = { id: `card-${at}`, cardNumber: 1, setupName: 'Flag', ticker: null, difficulty: 'easy', decision: 'buy', grade: 'good-read', outcome: 'win', pnl, r: 1, missedPnl: null, balanceAfter: balance, patterns: [], at }
      this.save = { ...this.save, game: { ...game, balance, history: [record, ...game.history] } }
    }
    return this
  }
  get game(): SavedGame {
    return this.save.game
  }
  get status() {
    return this.account.state()?.status
  }
}

const problem = async (doing: Promise<unknown>): Promise<Why | 'none'> =>
  doing.then(
    () => 'none' as const,
    (e: AccountProblem) => e.why,
  )

let n = 0
let email = ''
beforeEach(() => {
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }))
  vi.stubGlobal('window', new EventTarget())
  email = `player${n++}@example.com`
})
afterEach(() => vi.unstubAllGlobals())

describe('signing in', () => {
  it('adds what you did before you had an account', async () => {
    const phone = new Phone().play(100, -20)
    await phone.signIn(email)
    expect(phone.account.state()).toMatchObject({ email, username: null, status: 'saved' })
    expect(phone.game.balance).toBe(10_080) // nothing changes here

    const laptop = new Phone().play(5)
    await laptop.signIn(email)
    expect(laptop.game.balance).toBe(10_085)
    await phone.sync()
    expect(contents(phone.save.game)).toBe(contents(laptop.save.game))
  })

  it('says so when the code is wrong, and changes nothing', async () => {
    const phone = new Phone().play(1)
    expect(await problem(phone.do((a) => a.enterCode(email, '000000')))).toBe('code')
    expect(phone.account.state()).toBeNull()
    expect(phone.game.history).toHaveLength(1)
  })

  it('is still there after closing the app', async () => {
    const phone = new Phone().play(1)
    await phone.signIn(email)
    await phone.do((a) => a.claimUsername(`Player_${n}`))
    phone.open()
    expect(phone.account.state()).toMatchObject({ email, username: `player_${n}` })
    await phone.sync()
    expect(phone.status).toBe('saved')
  })

  it("doesn't mix one person's progress into another's", async () => {
    const shared = new Phone().play(500)
    await shared.signIn(email)
    shared.user = null // their sign-in runs out
    await shared.sync()
    expect(shared.status).toBe('expired')
    await shared.signIn(`other-${email}`)
    expect(shared.game).toEqual(NEW_GAME)
    const theirs = new Phone()
    await theirs.signIn(email)
    expect(theirs.game.balance).toBe(10_500)
  })
})

describe('keeping devices level', () => {
  async function pair() {
    const [phone, laptop] = [new Phone().play(10), new Phone()]
    await phone.signIn(email)
    await laptop.signIn(email)
    return [phone, laptop] as const
  }

  it('takes turns', async () => {
    const [phone, laptop] = await pair()
    await laptop.play(20).sync()
    await phone.sync()
    await phone.play(30).sync()
    await laptop.sync()
    for (const device of [phone, laptop]) expect(device.game.balance).toBe(10_060)
  })

  it('sorts it out when both save at the same moment', async () => {
    const [phone, laptop] = await pair()
    laptop.play(-7)
    phone.play(3)
    phone.beforeStore = () => laptop.sync() // the laptop gets there first
    await phone.do((a) => a.syncNow())
    expect(phone.status).toBe('saved')
    expect(phone.game.balance).toBe(10_006)
    await laptop.sync()
    expect(contents(laptop.save.game)).toBe(contents(phone.save.game))
  })

  it('keeps a card played while it was saving', async () => {
    const [phone, laptop] = await pair()
    await laptop.play(40).sync()
    phone.play(1)
    phone.beforeStore = () => void phone.play(2)
    await phone.sync()
    expect(phone.game.balance).toBe(10_053)
    expect(phone.status).toBe('saved')
    await laptop.sync()
    expect(laptop.game.balance).toBe(10_053)
  })

  it('carries on without a connection, and catches up after', async () => {
    const [phone, laptop] = await pair()
    phone.online = false
    await phone.play(5).sync()
    expect(phone.status).toBe('unreachable')
    expect(phone.game.balance).toBe(10_015)
    await laptop.play(100).sync()
    phone.online = true
    await phone.sync()
    expect(phone.game.balance).toBe(10_115)
  })

  it("doesn't worry you about the connection when there's nothing to save", async () => {
    const [phone] = await pair()
    phone.online = false
    await phone.sync()
    expect(phone.status).toBe('saved')
  })

  it('starting over reaches every device', async () => {
    const [phone, laptop] = await pair()
    phone.save = { ...phone.save, game: { ...NEW_GAME, startedAt: clock++ } }
    await phone.sync()
    await laptop.sync()
    expect(laptop.game).toMatchObject({ balance: 10_000, history: [] })
    await laptop.play(9).sync()
    await phone.sync()
    expect(phone.game.balance).toBe(10_009)
  })

  it('asks for very little when nothing has changed', async () => {
    const [phone] = await pair()
    await phone.sync()
    phone.calls = 0
    await phone.sync()
    expect(phone.calls).toBe(1)
  })

  it('leaves a save from a newer Tradr alone', async () => {
    const [phone, laptop] = await pair()
    await base.db.query(`update saves set data = data || '{"format": 2}', rev = rev + 1 where user_id = $1`, [phone.user])
    await phone.play(1).sync()
    expect(phone.status).toBe('outdated')
    expect(phone.game.history).toHaveLength(2) // still playable
    const rows = (await base.db.query('select data from saves where user_id = $1', [laptop.user])).rows as { data: { format: number } }[]
    expect(rows[0].data.format).toBe(2)
  })
})

describe('your page', () => {
  const look = async (name: string) => ((await base.as(null, 'select public_profile($1) as card', [name]))[0] as { card: string | null }).card

  it('takes a free name, and follows what you do', async () => {
    const [phone, other] = [new Phone().play(1), new Phone()]
    await phone.signIn(email)
    await other.signIn(`other-${email}`)
    const name = `trader_${n}`
    expect(await problem(phone.do((a) => a.claimUsername('tradr')))).toBe('reserved')
    await phone.do((a) => a.claimUsername(name))
    expect(await problem(other.do((a) => a.claimUsername(name.toUpperCase())))).toBe('taken')
    expect(await look(name)).toBe('1~0~1~')
    await phone.play(1).sync()
    expect(await look(name)).toBe('1~0~2~')
    await phone.do((a) => a.sharePage(false))
    expect(await look(name)).toBeNull()
    expect(phone.account.state()).toMatchObject({ username: name, shared: false })
    // Another device hears about both.
    const laptop = new Phone()
    await laptop.signIn(email)
    expect(laptop.account.state()).toMatchObject({ username: name, shared: false })
  })
})

describe('leaving', () => {
  it('signing out leaves the device as new, with everything in the account', async () => {
    const phone = new Phone()
    await phone.signIn(email)
    phone.play(77) // not saved yet: signing out does that first
    await phone.do((a) => a.signOut())
    expect(phone.account.state()).toBeNull()
    expect(phone.game).toEqual(NEW_GAME)
    await phone.signIn(email)
    expect(phone.game.balance).toBe(10_077)
  })

  it('warns you if something would be lost', async () => {
    const phone = new Phone()
    await phone.signIn(email)
    phone.online = false
    phone.play(77)
    expect(await problem(phone.do((a) => a.signOut()))).toBe('unsaved')
    expect(phone.game.balance).toBe(10_077)
    expect(phone.account.state()).not.toBeNull()
    await phone.do((a) => a.signOut(true))
    expect(phone.account.state()).toBeNull()
  })

  it('deleting the account keeps what is on this device', async () => {
    const [phone, laptop] = [new Phone().play(12), new Phone()]
    await phone.signIn(email)
    await laptop.signIn(email)
    await phone.do((a) => a.deleteAccount())
    expect(phone.account.state()).toBeNull()
    expect(phone.game.balance).toBe(10_012)
    expect((await base.db.query('select 1 from auth.users where email = $1', [email])).rows).toEqual([])
    // The other device finds out, and can't bring it back.
    await laptop.play(1).sync()
    expect(laptop.status).toBe('expired')
  })
})

describe('two tabs in one browser', () => {
  const KEY = 'tradr:account:v1'
  const tellOtherTabs = (key: string | null) => window.dispatchEvent(Object.assign(new Event('storage'), { key }))

  it("never puts one person's progress in another's account, or deletes the wrong one", async () => {
    const ben = new Phone().play(500)
    await ben.signIn(`ben-${email}`)

    const tab = new Phone().play(12)
    await tab.signIn(email)
    tab.user = ben.user // Ben signs in from another tab, and this one hasn't noticed
    await tab.play(1).sync()
    expect(tab.status).toBe('expired')
    expect(await problem(tab.do((a) => a.deleteAccount()))).toBe('expired')
    expect(await problem(tab.do((a) => a.claimUsername(`x${n}y`)))).toBe('expired')
    expect(await problem(tab.do((a) => a.sharePage(false)))).toBe('expired')

    await ben.sync()
    expect(ben.game.history).toHaveLength(1)
    expect(ben.game.balance).toBe(10_500)
  })

  it('starts again when somebody signs in or out in the other one', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { reload })
    const tab = new Phone()
    await tab.signIn(email)
    const mine = tab.storage.getItem(KEY)!
    vi.useFakeTimers()
    try {
      // The other tab saving as usual is nothing to worry about.
      tab.storage.setItem(KEY, JSON.stringify({ ...JSON.parse(mine), rev: 9 }))
      tellOtherTabs(KEY)
      tellOtherTabs('tradr:v1')
      vi.advanceTimersByTime(1000)
      expect(reload).not.toHaveBeenCalled()

      tab.storage.removeItem(KEY) // signed out over there
      tellOtherTabs(KEY)
      const { calls } = tab
      tab.play(5)
      tab.account.changed()
      vi.advanceTimersByTime(5000)
      expect(reload).toHaveBeenCalledOnce()
      expect(tab.calls).toBe(calls) // and it leaves the account alone until then
    } finally {
      vi.useRealTimers()
    }
  })
})
