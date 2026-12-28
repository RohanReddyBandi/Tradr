import type { AnchorHTMLAttributes } from 'react'
import { pathOf, type Place } from '../lib/place'

interface Props extends AnchorHTMLAttributes<HTMLAnchorElement> {
  to: Place
  onGo: (to: Place) => void
}

// A link to somewhere in the app. It opens right here, but it's a real one: it
// can be copied, or opened in a new tab, and search engines can follow it.
export function PlaceLink({ to, onGo, ...rest }: Props) {
  return (
    <a
      {...rest}
      href={pathOf(to)}
      draggable={false}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        onGo(to)
      }}
    />
  )
}
