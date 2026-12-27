// An on/off switch. `labelledBy` is the id of the text beside it.
export function Switch({ on, onChange, labelledBy, disabled }: { on: boolean; onChange: (on: boolean) => void; labelledBy: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-labelledby={labelledBy}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={`flex h-[31px] w-[51px] shrink-0 rounded-full p-[2px] transition-colors ${on ? 'justify-end bg-up' : 'justify-start bg-neutral-700'}`}
    >
      <span className="size-[27px] rounded-full bg-white" />
    </button>
  )
}
