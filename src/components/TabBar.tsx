import type { ReactNode } from 'react'
import { BRAND } from '../brand'
import type { Place, Tab } from '../lib/place'
import { LearnIcon, LogoIcon, ProfileIcon, SwipeIcon } from './icons'
import { PlaceLink } from './PlaceLink'
import { formatMoney } from '../format'

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'swipe', label: 'Swipe', icon: <SwipeIcon /> },
  { id: 'learn', label: 'Learn', icon: <LearnIcon /> },
  { id: 'profile', label: 'Profile', icon: <ProfileIcon /> },
]

interface Props {
  active: Tab
  onGo: (to: Place) => void
}

// Phones and tablets: tabs along the bottom, where thumbs reach.
export function TabBar({ active, onGo }: Props) {
  return (
    <nav className="flex border-t border-edge bg-base pb-[env(safe-area-inset-bottom)] lg:hidden typing:hidden">
      {TABS.map((tab) => (
        <PlaceLink
          key={tab.id}
          to={{ tab: tab.id }}
          onGo={onGo}
          aria-current={active === tab.id ? 'page' : undefined}
          className={`flex flex-1 flex-col items-center justify-center gap-1 py-3 text-[13px] font-medium transition-colors sideways:flex-row sideways:gap-2.5 sideways:py-2 ${
            active === tab.id ? 'text-neutral-100' : 'text-dim hover:text-soft'
          }`}
        >
          {tab.icon}
          {tab.label}
        </PlaceLink>
      ))}
    </nav>
  )
}

// Desktop: logo, tabs, and balance across the top.
export function TopBar({ active, onGo, balance }: Props & { balance: number }) {
  return (
    <header className="hidden h-16 shrink-0 items-center border-b border-edge px-10 lg:flex">
      <div className="flex items-center gap-2.5">
        <LogoIcon />
        <span className="text-[22px] leading-none font-bold tracking-tight">{BRAND.name}</span>
      </div>
      <nav className="ml-12 flex h-full gap-8">
        {TABS.map((tab) => (
          <PlaceLink
            key={tab.id}
            to={{ tab: tab.id }}
            onGo={onGo}
            aria-current={active === tab.id ? 'page' : undefined}
            className={`-mb-px flex items-center border-b-2 text-[15px] font-medium transition-colors ${
              active === tab.id ? 'border-neutral-100 text-neutral-100' : 'border-transparent text-dim hover:text-soft'
            }`}
          >
            {tab.label}
          </PlaceLink>
        ))}
      </nav>
      <div className="ml-auto flex items-baseline gap-3">
        <span className="text-[11px] tracking-[0.08em] text-muted uppercase">Paper balance</span>
        <span className="font-mono text-[17px] font-semibold">{formatMoney(balance)}</span>
      </div>
    </header>
  )
}
