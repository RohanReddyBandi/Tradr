import { Sheet } from './Sheet'

// Shown when the share sheet couldn't be downloaded: no connection, or the
// site was updated while this page was open.
export function ShareFailed({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title={<div className="text-[17px] font-semibold tracking-tight">Sharing didn&rsquo;t load</div>} onClose={onClose}>
      <p className="text-[16px] leading-relaxed text-soft">Check your connection, then reload the page and try again. Your balance and history are saved.</p>
      <button type="button" onClick={() => location.reload()} className="mt-6 h-14 w-full rounded-2xl bg-up text-[17px] font-semibold text-black transition-colors hover:bg-[#5fe6ab]">
        Reload
      </button>
    </Sheet>
  )
}
