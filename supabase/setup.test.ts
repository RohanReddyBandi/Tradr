import { beforeAll, describe, expect, it } from 'vitest'
import { openDatabase, setup } from '../scripts/lib/accounts-db.mjs'

// Checks the rules in setup.sql against a real Postgres database: what each
// person can reach, and everything they can't.

const CARD = '1~3~148~72~4~31~12480~18~0a3f~20261227~Rohan'
const save = (n: number) => JSON.stringify({ n })

let base: Awaited<ReturnType<typeof openDatabase>>
let ana: string
let ben: string

beforeAll(async () => {
  base = await openDatabase()
  ana = await base.addUser('ana@example.com')
  ben = await base.addUser('ben@example.com')
}, 60_000)

const load = async (who: string, seen = 0) => (await base.as(who, 'select * from load_save($1)', [seen]))[0]
const store = async (who: string, n: number, seen: number, card = CARD) => (await base.as(who, 'select store_save($1, $2, $3) as rev', [save(n), seen, card]))[0].rev
const claim = async (who: string, name: string) => (await base.as(who, 'select claim_username($1, $2) as answer', [name, CARD]))[0].answer
const look = async (name: string, who: string | null = null) => (await base.as(who, 'select public_profile($1) as card', [name]))[0].card

describe('saved progress', () => {
  it('starts empty, then comes back as it was saved', async () => {
    expect(await load(ana)).toEqual({ rev: null, data: null, username: null, shared: null })
    expect(await store(ana, 1, 0)).toBe(1)
    expect(await load(ana)).toMatchObject({ rev: 1, data: { n: 1 } })
  })

  it("isn't sent again to a device that already has it", async () => {
    expect(await load(ana, 1)).toMatchObject({ rev: 1, data: null })
  })

  it('refuses a save from a device that has fallen behind', async () => {
    expect(await store(ana, 2, 1)).toBe(2)
    expect(await store(ana, 99, 1)).toBeNull() // thinks it's still at 1
    expect(await store(ana, 99, 0)).toBeNull() // thinks there isn't one
    expect(await load(ana)).toMatchObject({ rev: 2, data: { n: 2 } })
  })

  it("can't be read or changed by anyone else", async () => {
    expect(await load(ben)).toMatchObject({ rev: null, data: null })
    expect(await base.as(ben, 'select * from saves')).toEqual([])
    expect(await base.as(ben, "update saves set data = '{}' returning rev")).toEqual([])
    await expect(base.as(ben, "insert into saves (user_id, data) values ($1, '{}')", [ana])).rejects.toThrow(/row-level security/)
    await expect(base.as(ben, 'delete from saves')).rejects.toThrow(/permission denied/)
    expect(await load(ana)).toMatchObject({ rev: 2, data: { n: 2 } })
  })

  it('has a size limit', async () => {
    await expect(base.as(ana, 'select store_save($1, 2, $2)', [JSON.stringify({ x: 'a'.repeat(1_600_000) }), CARD])).rejects.toThrow(/saves_size/)
  })
})

describe('pages', () => {
  it('belong to whoever takes the name first', async () => {
    expect(await claim(ana, 'Ana_1')).toBe('ok')
    expect(await claim(ben, 'ana_1')).toBe('taken')
    expect(await claim(ben, 'ANA_1')).toBe('taken')
    expect(await load(ana, 2)).toMatchObject({ username: 'ana_1', shared: true })
  })

  it.each(['ab', 'a'.repeat(21), 'has space', 'ana-1', 'ána', '123', '___', '', 'admin', 'tradr', 'the_official_one', 'tradr_help', 'support'])('can’t be called "%s"', async (name) => {
    expect(await claim(ben, name)).toBe('not allowed')
  })

  it('can be opened by anyone with the name, and follow what was last saved', async () => {
    expect(await look('ana_1')).toBe(CARD)
    expect(await look('ANA_1', ben)).toBe(CARD)
    expect(await look('nobody')).toBeNull()
    const better = CARD.replace('12480', '13000')
    expect(await store(ana, 3, 2, better)).toBe(3)
    expect(await look('ana_1')).toBe(better)
  })

  it("can't be listed or edited by anyone else", async () => {
    await expect(base.as(null, 'select * from profiles')).rejects.toThrow(/permission denied/)
    expect(await base.as(ben, 'select username from profiles')).toEqual([])
    expect(await base.as(ben, "update profiles set username = 'mine_now' returning username")).toEqual([])
    expect(await base.as(ben, 'select * from profiles where username like $1', ['%'])).toEqual([])
  })

  it('only hold a profile code', async () => {
    for (const card of ['<script>', 'hello', `1~${'a'.repeat(500)}`, '1~a b', '1~a"b']) {
      await expect(base.as(ana, 'update profiles set card = $1', [card])).rejects.toThrow(/profiles_card/)
    }
  })

  it('can be turned off and on by their owner', async () => {
    await base.as(ben, 'select share_page(false)') // Ben has no page, so this does nothing
    expect(await look('ana_1')).not.toBeNull()
    await base.as(ana, 'select share_page(false)')
    expect(await look('ana_1')).toBeNull()
    await base.as(ana, 'select share_page(true)')
    expect(await look('ana_1')).not.toBeNull()
  })

  it('stay down once Tradr hides them', async () => {
    await base.db.query("update profiles set hidden = true where username = 'ana_1'")
    expect(await look('ana_1')).toBeNull()
    await expect(base.as(ana, 'update profiles set hidden = false')).rejects.toThrow(/permission denied/)
    await base.as(ana, 'select share_page(true)')
    expect(await claim(ana, 'ana_2')).toBe('ok')
    expect(await look('ana_2')).toBeNull()
  })

  it('leave a name nobody can use again', async () => {
    const eve = await base.addUser('eve@example.com')
    expect(await claim(eve, 'ana_1')).toBe('not allowed')
    expect(await claim(eve, 'eve')).toBe('ok')
    expect(await claim(eve, 'ANA_1')).toBe('not allowed')
    expect(await look('eve')).toBe(CARD)

    // Not even by starting again with a new account.
    await base.db.query("update profiles set hidden = true where username = 'eve'")
    await base.as(eve, 'select delete_account()')
    const again = await base.addUser('eve@example.com')
    expect(await claim(again, 'eve')).toBe('not allowed')
    await base.as(again, 'select delete_account()')
  })

  it('can be put back up, name and all', async () => {
    const fay = await base.addUser('fay@example.com')
    await claim(fay, 'fay')
    await base.db.query("update profiles set hidden = true where username = 'fay'")
    expect(await look('fay')).toBeNull()
    await base.db.query("update profiles set hidden = false where username = 'fay'")
    expect(await look('fay')).toBe(CARD)
    expect(await claim(fay, 'fay_2')).toBe('ok')
    expect(await claim(fay, 'fay')).toBe('ok')
    await base.as(fay, 'select delete_account()')

    // Ana's too, for the tests below.
    await base.db.query('update profiles set hidden = false')
    await base.db.query("delete from blocked_usernames where username = 'ana_1'")
    expect(await claim(ana, 'ana_1')).toBe('ok')
  })
})

describe('reports', () => {
  interface Report {
    reason: string
    times: number
    usernames: string[]
    names: string[]
  }
  const reports = async () => (await base.db.query<Report>('select reason, times, usernames, names from reports order by reason')).rows
  const report = (who: string, why: string, from: string | null = null) => base.as(from, 'select report_profile($1, $2)', [who, why])
  const rename = (name: string) => base.as(ana, 'update profiles set card = $1', [CARD.replace('Rohan', name)])

  it('can come from anyone, and add up on one line', async () => {
    await report('ana_1', 'name')
    await report('ANA_1', 'name', ben)
    await report('ana_1', 'pretending')
    await report('nobody', 'name')
    expect(await reports()).toEqual([
      { reason: 'name', times: 2, usernames: ['ana_1'], names: ['Rohan'] },
      { reason: 'pretending', times: 1, usernames: ['ana_1'], names: ['Rohan'] },
    ])
  })

  it('remember what the page was called, whatever it changes to', async () => {
    await rename('Something~Awful')
    await report('ana_1', 'name')
    await rename('Rohan')
    await report('ana_1', 'name')
    expect((await reports())[0]).toEqual({ reason: 'name', times: 4, usernames: ['ana_1'], names: ['Rohan', 'Something~Awful'] })
  })

  it("can't be crowded out", async () => {
    for (let k = 0; k < 40; k++) {
      await rename(`Harmless${k}`)
      await report('ana_1', 'name', ana) // reporting herself, to use up the space
    }
    await rename('Awful')
    await report('ana_1', 'name')
    const [line, ...others] = await reports()
    expect(others).toHaveLength(1)
    expect(line.times).toBe(45)
    expect(line.names).toHaveLength(30)
    expect(line.names.slice(0, 2)).toEqual(['Rohan', 'Something~Awful'])
    expect(line.names.at(-1)).toBe('Awful')
  })

  it('block the name a page was reported under, even if it changes before you get there', async () => {
    const [gus, hal] = [await base.addUser('gus@example.com'), await base.addUser('hal@example.com')]
    await claim(gus, 'awful_name')
    await report('awful_name', 'name')
    await claim(gus, 'just_gus')
    await claim(gus, 'gus')
    await base.db.query("update profiles set hidden = true where username = 'gus'")
    expect(await claim(hal, 'awful_name')).toBe('not allowed')
    expect(await claim(hal, 'gus')).toBe('not allowed')
    expect(await claim(hal, 'just_gus')).toBe('ok') // nobody complained about that one

    await base.db.query("update profiles set hidden = false where username = 'gus'")
    expect(await claim(hal, 'awful_name')).toBe('ok')
    for (const who of [gus, hal]) await base.as(who, 'select delete_account()')
  })

  it("can't carry a message, and can't be read", async () => {
    await expect(report('ana_1', 'some long rant')).rejects.toThrow(/reports_reason/)
    for (const who of [ana, null]) {
      await expect(base.as(who, 'select * from reports')).rejects.toThrow(/permission denied/)
      await expect(base.as(who, 'select * from blocked_usernames')).rejects.toThrow(/permission denied/)
    }
  })
})

describe('without signing in', () => {
  it.each(['load_save(0)', "store_save('{}', 0, '1~a')", "claim_username('zoe', '1~a')", 'share_page(true)', 'delete_account()'])('%s is refused', async (call) => {
    await expect(base.as(null, `select ${call}`)).rejects.toThrow(/permission denied/)
  })

  it('the tables are closed', async () => {
    for (const table of ['saves', 'profiles', 'reports', 'blocked_usernames', 'auth.users']) await expect(base.as(null, `select * from ${table}`)).rejects.toThrow(/permission denied/)
  })
})

describe('deleting an account', () => {
  const log = async () => (await base.db.query<{ who: string }>("select payload ->> 'actor_username' as who from auth.audit_log_entries order by 1")).rows.map((r) => r.who)
  const signedIn = (id: string, email: string) => base.db.query('insert into auth.audit_log_entries (payload) values ($1)', [JSON.stringify({ actor_id: id, actor_username: email, action: 'login' })])

  it('takes everything of theirs with it, and nobody else’s', async () => {
    await store(ben, 5, 0)
    await claim(ben, 'ben')
    await signedIn(ana, 'ana@example.com')
    await signedIn(ben, 'ben@example.com')
    await base.as(ana, 'select delete_account()')
    expect((await base.db.query('select email from auth.users')).rows).toEqual([{ email: 'ben@example.com' }])
    expect((await base.db.query('select count(*)::int as n from saves')).rows).toEqual([{ n: 1 }])
    expect((await base.db.query('select * from reports')).rows).toEqual([])
    expect(await log()).toEqual(['ben@example.com'])
    expect(await look('ana_1')).toBeNull()
    expect(await look('ben')).toBe(CARD)
  })

  it('leaves the old sign-in useless', async () => {
    await expect(store(ana, 9, 0)).rejects.toThrow(/foreign key/)
  })

  it('still works if the sign-in log is out of reach', async () => {
    const cal = await base.addUser('cal@example.com')
    await base.db.exec('alter table auth.audit_log_entries rename to moved')
    await base.as(cal, 'select delete_account()')
    await base.db.exec('alter table auth.moved rename to audit_log_entries')
    expect((await base.db.query('select email from auth.users')).rows).toEqual([{ email: 'ben@example.com' }])
  })
})

it('can be run again without losing anything', async () => {
  await base.db.exec(setup)
  expect(await look('ben')).toBe(CARD)
  await expect(base.as(null, 'select * from saves')).rejects.toThrow(/permission denied/)
})
