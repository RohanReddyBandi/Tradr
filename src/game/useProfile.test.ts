import { describe, expect, it } from 'vitest'
import { AVATARS } from '../lib/avatars'
import { readProfile } from './useProfile'

describe('a saved profile', () => {
  it('comes back as it was', () => {
    expect(readProfile({ name: 'Rohan', avatar: 3 })).toEqual({ name: 'Rohan', avatar: 3 })
    expect(readProfile({ name: '', avatar: 0 })).toEqual({ name: '', avatar: 0 })
  })

  it('is tidied if it was changed by hand', () => {
    expect(readProfile({ name: '  Ro\nhan  B ', avatar: 1 })?.name).toBe('Rohan B')
    expect(readProfile({ name: 'x'.repeat(500), avatar: 1 })?.name).toHaveLength(20)
    expect(readProfile({ name: 'fuck', avatar: 1 })?.name).toBe('')
    expect(readProfile({ name: 'Rohan', avatar: AVATARS.length })?.avatar).toBe(0)
    expect(readProfile({ name: 'Rohan', avatar: -1 })?.avatar).toBe(0)
  })

  it('is refused when it makes no sense', () => {
    for (const value of [null, '', 'text', [], 7, { name: 'Rohan' }, { avatar: 2 }, { name: 5, avatar: 2 }, { name: 'Rohan', avatar: 1.5 }]) expect(readProfile(value)).toBeNull()
  })
})
