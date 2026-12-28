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

    // Ana's too, for the tests below. The name she had when it was taken down stays
    // blocked until it's taken off the list.
    await base.db.query('update profiles set hidden = false')
    expect(await claim(ana, 'ana_1')).toBe('not allowed')
    await base.db.query("delete from blocked_usernames where username = 'ana_1'")
    expect(await claim(ana, 'ana_1')).toBe('ok')
  })
})

describe('changing name', () => {
  const card = (name: string, balance = 12480) => CARD.replace('Rohan', name).replace('12480', String(balance))
  const edit = (who: string, text: string) => base.as(who, 'update profiles set card = $1', [text])
  const tomorrow = () => base.db.query('update profiles set renamed_on = renamed_on - 1')

  it('works ten times a day, however it’s done', async () => {
    const ivy = await base.addUser('ivy@example.com')
    await claim(ivy, 'ivy')
    for (let k = 1; k <= 5; k++) await edit(ivy, card(`Ivy${k}`))
    for (let k = 1; k <= 4; k++) expect(await base.as(ivy, 'select claim_username($1, $2) as a', [`ivy_${k}`, card('Ivy5')])).toEqual([{ a: 'ok' }])
    for (let k = 6; k <= 9; k++) await edit(ivy, card(`Ivy${k}`))
    expect(await look('ivy_4')).toBe(card('Ivy6'))
    expect(await claim(ivy, 'ivy')).toBe('too often')
    await expect(base.as(ivy, "update profiles set username = 'ivy'")).rejects.toThrow(/too often/)
    await expect(base.as(ivy, 'update profiles set renames = 0')).rejects.toThrow(/permission denied/)

    // Her progress is still saved, and the rest of her page still follows it.
    expect(await store(ivy, 1, 0, card('Ivy9', 15000))).toBe(1)
    expect(await look('ivy_4')).toBe(card('Ivy6'))
    expect(await store(ivy, 2, 1, card('Ivy6', 15000))).toBe(2)
    expect(await look('ivy_4')).toBe(card('Ivy6', 15000))

    await tomorrow()
    expect(await store(ivy, 3, 2, card('Ivy9', 15000))).toBe(3)
    expect(await look('ivy_4')).toBe(card('Ivy9', 15000))
    expect(await claim(ivy, 'ivy')).toBe('ok')
    await base.as(ivy, 'select delete_account()')
  })

  it('counts the same day wherever you say you are', async () => {
    const lea = await base.addUser('lea@example.com')
    await claim(lea, 'lea')
    await tomorrow()
    for (let k = 1; k <= 30; k++) {
      // These two are 26 hours apart, so it's never the same date in both.
      const zone = k <= 10 || k > 20 ? 'Etc/GMT+12' : 'Pacific/Kiritimati'
      await base.db.exec(`set timezone = '${zone}'`)
      await edit(lea, card(`Lea${k}`))
    }
    await base.db.exec('reset timezone')
    expect(await look('lea')).toBe(card('Lea10'))
    await base.as(lea, 'select delete_account()')
  })
})

describe('reports', () => {
  const reports = async () => (await base.db.query<{ reason: string; username: string; name: string; times: number }>('select reason, username, name, times from reports order by reason, name')).rows
  const report = (who: string, why: string, from: string | null = null) => base.as(from, 'select report_profile($1, $2)', [who, why])
  const rename = (who: string, name: string) => base.as(who, 'update profiles set card = $1', [CARD.replace('Rohan', name)])

  it('can come from anyone, and add up on one line', async () => {
    await report('ana_1', 'name')
    await report('ANA_1', 'name', ben)
    await report('ana_1', 'pretending')
    await report('nobody', 'name')
    expect(await reports()).toEqual([
      { reason: 'name', username: 'ana_1', name: 'Rohan', times: 2 },
      { reason: 'pretending', username: 'ana_1', name: 'Rohan', times: 1 },
    ])
  })

  it('remember what the page was called, and can’t be buried', async () => {
    const joe = await base.addUser('joe@example.com')
    await claim(joe, 'joe')
    await rename(joe, 'Something~Awful')
    await report('joe', 'name')
    for (let k = 0; k < 40; k++) {
      await rename(joe, `Harmless${k}`)
      await report('joe', 'name', joe)
    }
    const lines = (await reports()).filter((line) => line.username === 'joe')
    expect(lines).toHaveLength(10)
    expect(lines).toContainEqual({ reason: 'name', username: 'joe', name: 'Something~Awful', times: 1 })
    await base.as(joe, 'select delete_account()')
  })

  it('never block a name by themselves', async () => {
    const [gus, hal] = [await base.addUser('gus@example.com'), await base.addUser('hal@example.com')]
    await claim(gus, 'nice_name')
    await report('nice_name', 'name', gus)
    await claim(gus, 'gus')
    await base.db.query("update profiles set hidden = true where username = 'gus'")
    expect(await claim(hal, 'gus')).toBe('not allowed')
    expect(await claim(hal, 'nice_name')).toBe('ok')
    for (const who of [gus, hal]) await base.as(who, 'select delete_account()')
  })

  it('can end with a name you’ve blocked yourself, which putting a page back up leaves alone', async () => {
    const kim = await base.addUser('kim@example.com')
    await claim(kim, 'kim')
    await base.db.query("insert into blocked_usernames (username) values ('kim'), ('awful_name')")
    await expect(base.db.query("insert into blocked_usernames (username) values ('Awful_Name')")).rejects.toThrow(/lower_case/)
    await base.db.query("update profiles set hidden = true where username = 'kim'")
    await base.db.query("update profiles set hidden = false where username = 'kim'")
    expect(await look('kim')).toBe(CARD)
    expect(await claim(kim, 'awful_name')).toBe('not allowed')
    expect(await claim(kim, 'kim_2')).toBe('ok')
    expect(await claim(kim, 'kim')).toBe('not allowed')
    await base.as(kim, 'select delete_account()')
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
