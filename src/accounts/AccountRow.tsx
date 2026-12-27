import { useState } from 'react'
import type { AccountState } from './account'
import { AccountSheet } from './AccountSheet'

// The one line about your account on your Profile. Everything else opens from it.
export function AccountRow({ account, onVisit }: { account: AccountState | null; onVisit: (username: string) => void }) {
  const [open, setOpen] = useState(false)

  const [label, detail] = !account
    ? ['Sign in to save your progress', '']
    : account.status === 'expired'
      ? ['Sign in again to keep saving', '']
      : [account.username ? `@${account.username}` : 'Get your own page to share', { saved: 'Saved', saving: 'Saving…', unreachable: 'Not saved yet', outdated: 'Update needed' }[account.status]]

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-13 w-full items-center gap-3 rounded-2xl border border-edge bg-card px-4 text-left transition-colors hover:border-neutral-700"
      >
        <span className="min-w-0 flex-1 truncate text-[16px] font-medium">{label}</span>
        {detail && <span className="text-[14px] text-muted">{detail}</span>}
        <svg width="8" height="14" viewBox="0 0 8 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-dim" aria-hidden="true">
          <path d="M1 1l6 6-6 6" />
        </svg>
      </button>
      {open && <AccountSheet account={account} onVisit={onVisit} onClose={() => setOpen(false)} />}
    </>
  )
}
