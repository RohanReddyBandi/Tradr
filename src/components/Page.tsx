import { Suspense, type ReactNode } from 'react'

interface Props {
  cover?: boolean // for a screen that goes over everything else
  children: ReactNode
}

// Holds a screen's place until it's here (see src/later.ts). It nearly always is
// already, so the word only shows if it's taking a while.
export function Page({ cover = false, children }: Props) {
  const place = (
    <div className={`grid place-items-center text-[15px] text-muted ${cover ? 'fixed inset-0 z-40 bg-base' : 'h-full'}`}>
      <p className="waiting">Loading…</p>
    </div>
  )
  return <Suspense fallback={place}>{children}</Suspense>
}
