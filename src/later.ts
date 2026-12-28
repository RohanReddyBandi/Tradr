import { lazy, type ComponentType } from 'react'

// The first card is all a new player needs, so the rest of the app is fetched
// right after it's up. On a slow phone connection that's a lot less waiting.
const rest: (() => Promise<unknown>)[] = []

// A screen that comes along with the rest: `later(() => import('./Page').then((m) => m.Page))`.
export function later<P>(load: () => Promise<ComponentType<P>>) {
  rest.push(load)
  return lazy(async () => ({ default: await load() }))
}

// Done once all of it is here. Anything that couldn't be had is tried again when it's needed.
export const fetchTheRest = () => Promise.allSettled(rest.map((load) => load()))
