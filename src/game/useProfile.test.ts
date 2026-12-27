import { describe, expect, it } from 'vitest'
import { AVATARS } from '../lib/avatars'
import { parseProfile } from './useProfile'

const saved = (value: unknown) => JSON.stringify(value)

describe('a saved profile', () => {
  it('comes back as it was', () => {
    expect(parseProfile(saved({ name: 'Rohan', avatar: 3 }))).toEqual({ name: 'Rohan', avatar: 3 })
    expect(parseProfile(saved({ name: '', avatar: 0 }))).toEqual({ name: '', avatar: 0 })
  })

  it('is tidied if it was changed by hand', () => {
    expect(parseProfile(saved({ name: '  Ro\nhan  B ', avatar: 1 }))?.name).toBe('Rohan B')
    expect(parseProfile(saved({ name: 'x'.repeat(500), avatar: 1 }))?.name).toHaveLength(20)
    expect(parseProfile(saved({ name: 'fuck', avatar: 1 }))?.name).toBe('')
    expect(parseProfile(saved({ name: 'Rohan', avatar: AVATARS.length }))?.avatar).toBe(0)
    expect(parseProfile(saved({ name: 'Rohan', avatar: -1 }))?.avatar).toBe(0)
  })

  it('is refused when it makes no sense', () => {
    for (const raw of [null, '', 'not json', 'null', '[]', '7', saved({ name: 'Rohan' }), saved({ avatar: 2 }), saved({ name: 5, avatar: 2 }), saved({ name: 'Rohan', avatar: 1.5 })]) expect(parseProfile(raw)).toBeNull()
  })
})
