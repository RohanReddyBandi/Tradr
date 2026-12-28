import type { Invite } from '../game/useInvite'
import { BRAND } from '../brand'
import { Avatar } from './Avatar'
import { Sheet } from './Sheet'

interface Props {
  invite: Invite
  firstTime: boolean // hasn't played a card yet, so say how
  onStart: () => void // deal the friend's chart
  onClose: () => void // the link didn't work: carry on without it
}

// Shown to somebody who opened a friend's link, before they see the chart.
export function InviteSheet({ invite, firstTime, onStart, onClose }: Props) {
  if (invite.state === 'loading' || invite.state === 'ready') {
    const { name, avatar } = invite.challenge.from
    const ready = invite.state === 'ready'
    return (
      <Sheet
        title={<Label>A challenge</Label>}
        onClose={onStart}
        footer={
          <button
            type="button"
            onClick={onStart}
            disabled={!ready}
            className="h-14 w-full rounded-2xl bg-up text-[17px] font-semibold text-black transition-colors hover:bg-[#5fe6ab] disabled:opacity-60"
          >
            {ready ? 'Show me the chart' : 'Getting the chart…'}
          </button>
        }
      >
        <div className="flex flex-col items-center pt-3 pb-1 text-center sideways:flex-row sideways:gap-6 sideways:pt-0 sideways:text-left">
          <Avatar id={avatar} size={84} />
          <div>
            <h2 className="mt-5 text-[25px] leading-tight font-bold tracking-tight text-balance sideways:mt-0">{name} sent you a chart</h2>
            <p className="mt-3 max-w-sm text-[16px] leading-relaxed text-pretty text-soft">
              They&rsquo;ve made their call. Make yours, and you&rsquo;ll see how you both did.
              {firstTime && ' Swipe right to buy, left to sell, or up to skip.'}
            </p>
          </div>
        </div>
      </Sheet>
    )
  }

  const { title, body } = PROBLEMS[invite.state]
  return (
    <Sheet title={<Label>A challenge</Label>} onClose={onClose}>
      <h2 className="text-[23px] leading-tight font-bold tracking-tight">{title}</h2>
      <p className="mt-3 text-[16px] leading-relaxed text-soft">{body}</p>
      <button type="button" onClick={onClose} className="mt-6 h-14 w-full rounded-2xl bg-up text-[17px] font-semibold text-black transition-colors hover:bg-[#5fe6ab]">
        Play your own cards
      </button>
    </Sheet>
  )
}

const PROBLEMS = {
  old: { title: 'This chart has changed', body: `${BRAND.name} has been updated since this link was made, and the chart in it isn’t the same anymore. Ask for a new link, or play your own cards.` },
  broken: { title: 'That link didn’t work', body: 'Part of it may have been cut off. Ask your friend to send it again.' },
  missing: { title: 'That chart isn’t here anymore', body: 'It was a real stock’s chart that’s no longer in the deck. There are plenty of others.' },
  offline: { title: 'The chart didn’t load', body: 'Check your connection, then open the link again.' },
}

function Label({ children }: { children: string }) {
  return <div className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">{children}</div>
}
