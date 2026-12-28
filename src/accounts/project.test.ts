import { describe, expect, it } from 'vitest'
import manifest from '../../ios/App/App/PrivacyInfo.xcprivacy?raw'
import vercel from '../../vercel.json'
import project from './project.json'
import { mayBePublic, withCollected, withProject } from '../../scripts/lib/accounts-project.mjs'

const rules = vercel.headers[0].headers.find((h) => h.key === 'Content-Security-Policy')!.value

describe('the project behind accounts', () => {
  it('is either not set up, or has an address and a key that can be public', () => {
    if (!project.url) return expect(project.key).toBe('')
    expect(project.url).toMatch(/^https:\/\/[a-z0-9-]+\.supabase\.co$/)
    expect(mayBePublic(project.key)).toBe(true)
  })

  it('is the only other place the site can talk to', () => {
    expect(rules).toContain(`connect-src 'self'${project.url && ` ${project.url}`};`)
  })
})

describe("the phone app's privacy file", () => {
  it('says what accounts collect while they are on, and nothing while they are off', () => {
    expect(withCollected(manifest, !!project.url)).toBe(manifest)
  })

  it('can go back and forth without leaving anything behind', () => {
    const [off, on] = [withCollected(manifest, false), withCollected(manifest, true)]
    expect(off).toMatch(/<key>NSPrivacyCollectedDataTypes<\/key>\n\t<array\/>/)
    expect([...on.matchAll(/<string>NSPrivacyCollectedDataType(\w+)<\/string>\n\t\t\t<key>NSPrivacyCollectedDataTypeLinked<\/key>\n\t\t\t<true\/>/g)].map((m) => m[1])).toEqual(['Name', 'EmailAddress', 'UserID', 'GameplayContent'])
    expect(on.match(/<true\/>/g)).toHaveLength(4) // linked to you, and never for tracking
    expect(withCollected(on, true)).toBe(on)
    expect(withCollected(on, false)).toBe(off)
  })
})

const token = (role: string) => `eyJhbGciOiJIUzI1NiJ9.${btoa(JSON.stringify({ role }))}.x`

describe('keys', () => {
  it('that open everything are never allowed on the site', () => {
    expect(mayBePublic('sb_publishable_abcDEF123_xyz')).toBe(true)
    expect(mayBePublic(token('anon'))).toBe(true)
    for (const bad of ['sb_secret_abcDEF123', token('service_role'), 'hello', '', 'eyJ.not-json.x']) expect(mayBePublic(bad)).toBe(false)
  })
})

describe('setting the project', () => {
  it('lets the site reach it and nothing else, however many times it changes', () => {
    const one = withProject(rules, 'https://one.supabase.co')
    expect(one).toContain("connect-src 'self' https://one.supabase.co;")
    expect(withProject(one, 'https://two.supabase.co')).toBe(one.replace('one', 'two'))
    expect(withProject(one, '')).toContain("connect-src 'self';")
  })
})
