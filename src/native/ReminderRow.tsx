import { useState } from 'react'
import type { Reminder } from '../lib/reminders'
import { savedReminder, setReminder } from './reminders'

// The daily reminder's switch and time, on the Profile page of the phone app.
export default function ReminderRow() {
  const [reminder, setShown] = useState(savedReminder)
  const [blocked, setBlocked] = useState(false)

  async function change(next: Reminder) {
    setShown(next)
    const allowed = await setReminder(next)
    setBlocked(!allowed)
    if (!allowed) setShown({ ...next, on: false })
  }

  return (
    <section className="mt-8 rounded-2xl border border-edge bg-card px-5 py-4">
      <div className="flex items-center justify-between gap-5">
        <div>
          <h2 id="reminder" className="text-[16px] font-medium">Daily reminder</h2>
          <p className="mt-0.5 text-[14px] leading-snug text-muted">Skipped on days you&rsquo;ve already played.</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={reminder.on}
          aria-labelledby="reminder"
          onClick={() => void change({ ...reminder, on: !reminder.on })}
          className={`flex h-[31px] w-[51px] shrink-0 rounded-full p-[2px] transition-colors ${reminder.on ? 'justify-end bg-up' : 'justify-start bg-neutral-700'}`}
        >
          <span className="size-[27px] rounded-full bg-white" />
        </button>
      </div>
      {reminder.on && (
        <label className="mt-4 flex h-11 items-center justify-between border-t border-edge pt-4 text-[16px]">
          Time
          <input type="time" value={reminder.time} onChange={(e) => e.target.value && void change({ ...reminder, time: e.target.value })} className="h-9 rounded-lg bg-neutral-900 px-3 text-[16px] outline-none" />
        </label>
      )}
      {blocked && (
        <p role="alert" className="mt-3 text-[14px] leading-relaxed text-amber">
          Notifications are turned off for this app. Turn them on in Settings, then try again.
        </p>
      )}
    </section>
  )
}
