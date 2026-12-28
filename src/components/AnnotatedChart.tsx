import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { Candle } from '../types'
import type { Note } from '../lib/annotate'
import type { Projector } from './CandleChart'
import { CandleLayer } from './ChartLayers'
import { NoteLayer } from './NoteLayer'
import { useWidth, type Scale } from './chartScale'
import type { Box } from '../lib/labels'
import { COLORS, MONO_FONT } from '../theme'

// The Learn tab's chart: candles in the textbook style, with a price axis,
// volume underneath, an optional glowing title, and annotations (support in
// blue, resistance in amber, numbered swing points, a target, a breakout
// arrow: see NoteLayer). Everything is plain SVG, sized to its container.

interface Props {
  candles: Candle[] // what's on screen
  later?: Candle[] // the ones a replay is still to show, so the words are placed clear of them
  slots?: number // candle positions across (room on the right for a replay)
  range?: { min: number; max: number } // fixed price range, so a replay doesn't jump
  notes?: Note[]
  volume?: number[] // one per candle (indexes match `candles`); omitted: no volume
  height: number
  title?: string
  titleAs?: 'div' | 'h1' // 'h1' where it's the heading of the whole page
  compact?: boolean // small thumbnails: no axis, quieter labels
  shadeFrom?: number // shade the replay zone from this candle position on
  label: string // for screen readers
  overlay?: (project: Projector) => ReactNode // drawing tools on top of the price area
  keepOff?: (scale: Scale, plotWidth: number) => { boxes: Box[]; lines: Box[] } // where the overlay is, so the words stay clear of it
  bodyWidth?: number // candle bodies this many pixels wide (default: 60% of a slot)
  children?: (scale: Scale, plotWidth: number) => ReactNode // extra SVG over the candles
}

const AXIS = 56 // px for the price labels on the right
const TITLE_SIDES = 32 // px left free beside the title
const CAPITAL = 0.74 // how wide its letters are, about, next to how tall

// Round numbers for the price axis.
function ticks(min: number, max: number, count = 5) {
  const raw = (max - min) / count
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw) ?? raw
  const out: number[] = []
  for (let p = Math.ceil(min / step) * step; p <= max; p += step) out.push(p)
  return out
}

export function AnnotatedChart({ candles, later = [], slots, range, notes = [], volume, height, title, titleAs: Title = 'div', compact, shadeFrom, label, overlay, keepOff, bodyWidth, children }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const width = useWidth(box)
  // The title goes on one line, a little smaller if it has to. The longest ones
  // still take two on the smallest phones, so the chart starts below wherever it ends.
  const titleSize = title ? Math.max(14, Math.min(width > 520 ? 23 : 19, (width - TITLE_SIDES) / (title.length * CAPITAL))) : 0
  const heading = useRef<HTMLDivElement & HTMLHeadingElement>(null)
  const [titleEnd, setTitleEnd] = useState(0)
  useLayoutEffect(() => {
    const el = heading.current
    setTitleEnd(el ? el.offsetTop + el.offsetHeight : 0)
  }, [title, titleSize, width])
  const axis = compact ? 0 : AXIS
  const plot = Math.max(0, width - axis)
  const volumeBand = volume ? Math.round(height * (compact ? 0.14 : 0.16)) : 0
  const priceHeight = height - volumeBand
  // Room above and below the candles for the numbered markers and labels.
  const top = title ? Math.max(62, titleEnd + 21) : compact ? 18 : 24
  const bottom = compact ? 16 : 30
  const padX = compact ? 6 : 10

  // The price range: given, or every candle and annotated price with a little room.
  const prices = [
    ...candles.flatMap((c) => [c.low, c.high]),
    ...notes.flatMap((n) => (n.kind === 'hline' ? [n.price] : n.kind === 'line' ? [n.from.price, n.to.price] : [])),
  ]
  const lo = range?.min ?? Math.min(...prices)
  const hi = range?.max ?? Math.max(...prices)
  const room = range ? 0 : (hi - lo) * 0.05 || 1
  const min = lo - room
  const max = hi + room
  const count = slots ?? candles.length
  // Small charts end at the last candle, so the arrow after it needs its own room.
  const arrowRoom = compact && notes.some((n) => n.kind === 'arrow') ? 14 : 0
  const slot = (plot - padX * 2 - arrowRoom) / Math.max(1, count)
  const scale: Scale = {
    slot,
    x: (i) => padX + (i + 0.5) * slot,
    y: (p) => top + ((max - p) / (max - min)) * (priceHeight - top - bottom),
    toPrice: (py) => max - ((py - top) / (priceHeight - top - bottom)) * (max - min),
    toIndex: (px) => (px - padX) / slot - 0.5,
  }
  const { x, y } = scale
  const project: Projector = { x, y, toPrice: scale.toPrice, toIndex: scale.toIndex, width: plot, height: priceHeight }
  const maxVolume = volume ? Math.max(...volume.slice(0, candles.length), 0.0001) : 1
  const titleWidth = title ? Math.min(width - TITLE_SIDES, title.length * titleSize * CAPITAL) : 0

  return (
    <div ref={box} className="relative w-full" style={{ height }}>
      {width > 0 && (
        <svg width={width} height={height} className="block" role="img" aria-label={label}>
          {/* Grid and price axis */}
          {!compact &&
            ticks(min, max).map((p) => (
              <g key={p}>
                <line x1={0} x2={plot} y1={y(p)} y2={y(p)} stroke={COLORS.grid} strokeOpacity={0.55} />
                <text x={width - 6} y={y(p) + 4} textAnchor="end" fontSize={11} fontFamily={MONO_FONT} fill={COLORS.axisText}>
                  {p >= 1000 ? p.toFixed(0) : p.toFixed(2)}
                </text>
              </g>
            ))}

          {shadeFrom !== undefined && <rect x={x(shadeFrom - 0.5)} y={0} width={Math.max(0, plot - x(shadeFrom - 0.5))} height={height} fill="#ffffff" opacity={0.03} />}

          {/* Volume */}
          {volume &&
            candles.map((c, i) => {
              const h = (volume[i] / maxVolume) * (volumeBand - 4)
              return (
                <rect
                  key={i}
                  x={x(i) - Math.max(1, slot * 0.32)}
                  y={height - h}
                  width={Math.max(1.5, slot * 0.64)}
                  height={h}
                  fill={c.close >= c.open ? COLORS.up : COLORS.down}
                  opacity={0.4}
                />
              )
            })}

          <CandleLayer candles={candles} scale={scale} body={bodyWidth} />
          <NoteLayer
            notes={notes}
            scale={scale}
            candles={candles}
            later={later}
            plot={plot}
            priceHeight={priceHeight}
            height={height}
            title={title ? { x: (width - titleWidth) / 2, y: 0, width: titleWidth, height: titleEnd } : null}
            keepOff={keepOff?.(scale, plot) ?? { boxes: [], lines: [] }}
            nowFrom={titleEnd}
            compact={!!compact}
          />
          {children?.(scale, plot)}
        </svg>
      )}
      {title && width > 0 && (
        <Title
          ref={heading}
          className="pointer-events-none absolute inset-x-0 top-4 px-4 text-center leading-[1.3] font-bold tracking-[0.05em] text-balance text-[#e4e9f1]/90 uppercase"
          style={{ fontSize: titleSize, textShadow: '0 0 12px rgba(110,180,255,0.3)' }}
        >
          {title}
        </Title>
      )}
      {overlay && width > 0 && <div className="pointer-events-none absolute inset-0">{overlay(project)}</div>}
    </div>
  )
}
