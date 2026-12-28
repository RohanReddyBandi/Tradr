// Number formatting shared across the app.

export function formatMoney(amount: number) {
  return amount.toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

// "+$42.10" or "−$60.49" (a real minus sign, so the digits line up).
export function formatSignedMoney(amount: number) {
  const rounded = Math.round(amount * 100) / 100
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : ''
  return `${sign}${formatMoney(Math.abs(rounded))}`
}

// "+2.0R" or "−1.0R": a result measured in multiples of what you risked.
export function formatR(r: number) {
  const rounded = Math.round(r * 10) / 10
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : ''
  return `${sign}${Math.abs(rounded).toFixed(1)}R`
}

// "1 : 2.6": what you could make for each dollar at risk. Its spaces don't break, so
// it never ends up on two lines.
export const formatRatio = (ratio: number) => `1\u00a0:\u00a0${ratio.toFixed(1)}`

// "+4.2%" or "−1.8%"
export function formatSignedPercent(percent: number) {
  const rounded = Math.round(percent * 10) / 10
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : ''
  return `${sign}${Math.abs(rounded).toFixed(1)}%`
}

// How much of your balance something is: "0.5%", "10%", "12%".
export function formatShare(share: number) {
  const percent = Math.round(share * 1000) / 10
  return `${percent.toFixed(percent >= 10 || Number.isInteger(percent) ? 0 : 1)}%`
}

// How many shares, to as many decimals as it takes for shares × price move to come
// out right on a calculator: 4.07 × $13.01 is $52.95, but 4.067 × $13.01 is $52.91.
export function formatShares(shares: number, perShare: number, total: number) {
  const move = Math.round(perShare * 100) / 100
  const places = [2, 3, 4, 5].find((n) => Math.abs(Number(shares.toFixed(n)) * move - total) < 0.005) ?? 6
  return shares.toLocaleString('en-US', { minimumFractionDigits: places, maximumFractionDigits: places })
}

// Just the months: "May – Aug 2013", "Sep 2010 – Jan 2011"
export function monthRange(from: string, to: string) {
  const [f, t] = [from, to].map((day) => new Date(`${day}T00:00:00Z`))
  const month = { month: 'short', timeZone: 'UTC' } as const
  const end = t.toLocaleDateString('en-US', { ...month, year: 'numeric' })
  const sameYear = f.getUTCFullYear() === t.getUTCFullYear()
  if (sameYear && f.getUTCMonth() === t.getUTCMonth()) return end
  return `${f.toLocaleDateString('en-US', sameYear ? month : { ...month, year: 'numeric' })} – ${end}`
}

// "Mar 1 – Jun 30, 2023", or "Dec 2, 2022 – Feb 1, 2023" across a new year.
export function dateRange(from: string, to: string) {
  const f = new Date(`${from}T00:00:00Z`)
  const t = new Date(`${to}T00:00:00Z`)
  const opts = { month: 'short', day: 'numeric', timeZone: 'UTC' } as const
  const sameYear = f.getUTCFullYear() === t.getUTCFullYear()
  const start = f.toLocaleDateString('en-US', sameYear ? opts : { ...opts, year: 'numeric' })
  return `${start} – ${t.toLocaleDateString('en-US', { ...opts, year: 'numeric' })}`
}
