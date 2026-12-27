import { useId, useState } from 'react'
import type { Profile } from '../game/useProfile'
import { AVATARS } from '../lib/avatars'
import { isClean, NAME_MAX, tidyName } from '../lib/names'
import { Avatar } from './Avatar'

// Your picture and name, changed in place: tap the picture to pick another,
// or just type.
// `title` is for the top of your own page, where the name is set large and only
// looks like a box while you're changing it.
export function ProfileRow({ profile, onChange, size = 48, title = false }: { profile: Profile; onChange: (profile: Profile) => void; size?: number; title?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null) // what's being typed; null once it's saved
  const [picking, setPicking] = useState(false)
  const hint = useId()
  const shown = draft ?? profile.name
  const clean = isClean(tidyName(shown))

  function type(text: string) {
    setDraft(text)
    const name = tidyName(text)
    if (isClean(name)) onChange({ ...profile, name })
  }

  return (
    <div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setPicking((p) => !p)}
          aria-expanded={picking}
          aria-label="Change your picture"
          className="relative shrink-0 rounded-2xl transition-opacity hover:opacity-85"
        >
          <Avatar id={profile.avatar} size={size} />
          <span aria-hidden="true" className="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full border-2 border-card bg-neutral-200 text-black">
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6.6 1.6l1.8 1.8L3.4 8.4l-2.2.4.4-2.2z" />
            </svg>
          </span>
        </button>
        <input
          value={shown}
          onChange={(e) => type(e.target.value)}
          onBlur={() => clean && setDraft(null)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          maxLength={NAME_MAX}
          placeholder="Add your name"
          aria-label="Your name"
          aria-describedby={hint}
          aria-invalid={!clean}
          autoComplete="nickname"
          autoCapitalize="words"
          spellCheck={false}
          enterKeyHint="done"
          className={`min-w-0 flex-1 rounded-xl border outline-none placeholder:text-dim focus:border-neutral-600 ${
            title
              ? `h-14 border-transparent bg-transparent px-2 font-bold tracking-tight hover:border-edge focus:bg-card ${shown.length > 14 ? 'text-[19px]' : 'text-[25px]'}`
              : 'h-11 border-edge bg-base px-3.5 text-[16px] font-medium placeholder:font-normal'
          }`}
        />
      </div>
      <p id={hint} className={`text-[13px] text-amber ${clean ? 'sr-only' : 'mt-2'}`}>
        {clean ? 'Shown on anything you share' : 'Pick a different name. Other people will see it.'}
      </p>
      {picking && (
        <div role="radiogroup" aria-label="Your picture" className="mt-4 grid max-w-[340px] grid-cols-5 gap-2">
          {AVATARS.map((a, k) => (
            <button
              key={a.name}
              type="button"
              role="radio"
              aria-checked={profile.avatar === k}
              aria-label={a.name}
              onClick={() => {
                onChange({ ...profile, avatar: k })
                setPicking(false)
              }}
              className={`rounded-[30%] border-2 p-[3px] transition-colors ${profile.avatar === k ? 'border-neutral-200' : 'border-transparent hover:border-neutral-700'}`}
            >
              <Avatar id={k} className="block h-auto w-full" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
