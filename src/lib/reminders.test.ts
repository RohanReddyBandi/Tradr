import { describe, expect, it } from 'vitest'
import { NO_REMINDER, parseReminder, reminderTimes, reminderWords } from './reminders'

const at = (text: string) => new Date(`2026-12-${text}:00`)

describe('daily reminders', () => {
  it('come once a day, at your time, for a week', () => {
    const times = reminderTimes(at('27T09:30'), '17:00', null)
    expect(times).toHaveLength(7)
    expect(times[0]).toEqual(at('27T17:00'))
    expect(times[1]).toEqual(at('28T17:00'))
    expect(times[6].getMonth()).toBe(0) // on into January
    expect(times.every((t) => t.getHours() === 17 && t.getMinutes() === 0)).toBe(true)
  })

  it('leave today alone when you have played, or the time has gone', () => {
    expect(reminderTimes(at('27T09:30'), '17:00', at('27T08:00').getTime())[0]).toEqual(at('28T17:00'))
    expect(reminderTimes(at('27T09:30'), '17:00', at('26T23:50').getTime())[0]).toEqual(at('27T17:00'))
    expect(reminderTimes(at('27T17:00'), '17:00', null)[0]).toEqual(at('28T17:00'))
    expect(reminderTimes(at('27T20:00'), '08:15', null)[0]).toEqual(at('28T08:15'))
  })

  it('say something different from one day to the next', () => {
    const [first, second] = reminderTimes(at('27T09:30'), '17:00', null)
    expect(reminderWords(first)).not.toEqual(reminderWords(second))
    expect(reminderWords(first)).toEqual(reminderWords(new Date(first)))
  })

  it('stay off when what was saved makes no sense', () => {
    expect(parseReminder(JSON.stringify({ on: true, time: '08:15' }))).toEqual({ on: true, time: '08:15' })
    for (const raw of [null, '', 'x', 'null', '{"on":true}', '{"on":"yes","time":"08:15"}', '{"on":true,"time":"25:00"}', '{"on":true,"time":"8:15"}']) expect(parseReminder(raw)).toEqual(NO_REMINDER)
  })
})
