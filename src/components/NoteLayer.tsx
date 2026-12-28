import type { ReactNode } from 'react'
import type { Candle } from '../types'
import type { Note, Role } from '../lib/annotate'
import { around, isPast, placeLabels, slanted, type Box, type Segment } from '../lib/labels'
import { candleBoxes, type Scale } from './chartScale'
import { COLORS, LEARN } from '../theme'

const ROLE_COLOR: Record<Role, string> = {
  support: LEARN.support,
  resistance: LEARN.resistance,
  neckline: LEARN.resistance,
  trend: LEARN.support,
  pole: '#7a7a7a',
  target: LEARN.target,
}
const ROLE_DASH: Partial<Record<Role, string>> = { resistance: '8 6', neckline: '8 6', target: '2 5', pole: '3 4' }

const CLEAR = 5 // px between a word and the line, number or outline it names
const PAST_NUMBERS = 31 // or from a line that has numbers along it, when they take up the room beside it
const ABOVE = [1, -1] // sides of a line to try, in order
const BELOW = [-1, 1]

interface Word {
  key: string
  text: string // in capitals
  color: string
  size: number
  weight?: number
  opacity?: number
  middles: [x: number, y: number][] // where its middle could go, best first
}

interface Props {
  notes: Note[]
  scale: Scale
  candles: Candle[] // what's on screen
  later: Candle[] // candles still to come, so the words keep clear of them from the start
  plot: number // width of the price area
  priceHeight: number // and its height
  height: number // of the whole chart
  title: Box | null // the title, which words stay off
  keepOff: { boxes: Box[]; lines: Box[] } // and whatever's drawn on top of the chart
  nowFrom: number // where the "now" line starts
  compact: boolean // small charts get no words
}

// The annotations on a textbook chart. Lines, numbers and arrows go where their
// prices say. The words then go wherever there's room beside them
// (lib/labels.ts): never on each other, a number, a line or the title, and not
// on the candles if there's anywhere better.
export function NoteLayer({ notes, scale, candles, later, plot, priceHeight, height, title, keepOff, nowFrom, compact }: Props) {
  const { x, y, slot } = scale
  const words: Word[] = []
  const say = (word: Word) => {
    if (!compact) words.push(word)
  }
  const taken: Box[] = title ? [title, ...keepOff.boxes] : [...keepOff.boxes]
  const segments: Segment[] = []

  const shapes = notes.map((n, k): ReactNode => {
    const key = `${k}`
    switch (n.kind) {
      case 'vline':
        return <line key={k} x1={x(n.index)} x2={x(n.index)} y1={nowFrom} y2={height} stroke={LEARN.now} strokeOpacity={0.55} strokeDasharray="4 5" />
      case 'curve': {
        const points = n.points.map((p) => [x(p.index), y(p.price)])
        segments.push(...points.slice(1).map((p, i): Segment => [points[i][0], points[i][1], p[0], p[1]]))
        return <polyline key={k} points={points.map((p) => p.join(',')).join(' ')} fill="none" stroke={COLORS.chalk} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" opacity={0.8} />
      }
      case 'hline':
      case 'line': {
        const target = n.role === 'target'
        const line: Segment =
          n.kind === 'line'
            ? [x(n.from.index), y(n.from.price), x(n.to.index), y(n.to.price)]
            : [target ? 0 : x(n.from) - slot / 2, y(n.price), Math.min(plot - 2, x(n.to) + slot / 2), y(n.price)]
        // A steep line stops short of the title and the volume.
        const [x1, y1, x2, y2] = between(line[0] <= line[2] ? line : [line[2], line[3], line[0], line[1]], title ? title.y + title.height + 4 : 0, priceHeight - 4)
        segments.push([x1, y1, x2, y2])
        if (n.label) {
          const text = n.label.toUpperCase()
          const size = 11
          const edge = (textWidth(text, size) / 2 + 4) / (x2 - x1 || 1) // a target's name goes at the end of its line
          const along = target ? [1 - edge, edge] : n.kind === 'line' ? [0.15, 0.4, 0.65, 0.85] : [0.5, 0.3, 0.7, 0.15, 0.85]
          // Fibonacci levels are close together, so each percentage has to be on the same side of its line.
          const sides = /%$/.test(text) ? [1] : n.role === 'support' ? BELOW : ABOVE
          const width = textWidth(text, size)
          const spots = (away: number, where: number[], on = sides) => beside([x1, y1, x2, y2], width, size, where, on, away)
          // Where price fills both sides: past the end of the line, past the numbers (but not past one of
          // the overlay's lines too), or a little above or below the end if something else runs along there.
          const ends = (down: number): [number, number][] => [[x2 + width / 2 + 7, y2 + down], [x1 - width / 2 - 7, y1 + down]]
          const past = spots(PAST_NUMBERS, [0.5, 0.3, 0.7], sides.slice(0, 1)).filter(([, my]) => [y1, y2].every((own) => !isPast(own, my, keepOff.lines.map((l) => l.y + l.height / 2))))
          say({
            key,
            text,
            size,
            color: ROLE_COLOR[n.role],
            ...(target && { weight: 600, opacity: 0.8 }),
            middles: [...spots(CLEAR, along), ...(target || sides.length < 2 ? [] : [...ends(0), ...past, ...ends(-sides[0] * 9), ...ends(sides[0] * 9)])],
          })
        }
        return (
          <line
            key={k}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={ROLE_COLOR[n.role]}
            strokeWidth={target ? 1.4 : n.role === 'pole' ? 1.5 : 2}
            strokeOpacity={target ? 0.65 : 1}
            strokeDasharray={ROLE_DASH[n.role]}
            strokeLinecap="round"
          />
        )
      }
      case 'marker': {
        const cx = x(n.at.index)
        const side = n.place === 'below' ? 1 : -1
        const r = (compact ? 6 : 9.5) * (n.n === undefined ? 0.55 : 1) // a plain dot is smaller than a numbered one
        const cy = y(n.at.price) + side * (r + 7)
        taken.push(around(cx, cy, r + 1))
        if (n.caption) {
          const text = n.caption.toUpperCase()
          const size = 10
          const [across, down] = [r + CLEAR + textWidth(text, size) / 2, r + CLEAR + size / 2]
          say({ key, text, size, color: '#cfd8ea', middles: [[cx, cy + side * down], [cx + across, cy], [cx - across, cy]] })
        }
        return (
          <g key={k}>
            <circle cx={cx} cy={cy} r={r} fill={LEARN.marker} stroke={COLORS.base} strokeWidth={1.5} />
            {n.n !== undefined && (
              <text x={cx} y={cy + (compact ? 3 : 3.8)} textAnchor="middle" fontSize={compact ? 8 : 11} fontWeight={700} fill="#ffffff">
                {n.n}
              </text>
            )}
          </g>
        )
      }
      case 'box': {
        const slice = candles.slice(n.from, n.to + 1)
        if (!slice.length) return null
        const top = y(Math.max(...slice.map((c) => c.high))) - 5
        const bottom = y(Math.min(...slice.map((c) => c.low))) + 5
        const left = x(n.from) - slot / 2 - 2
        const width = x(n.to) + slot / 2 + 2 - left
        taken.push({ x: left, y: top, width, height: bottom - top })
        if (n.label) {
          const text = n.label.toUpperCase()
          const size = 11
          const middle = left + width / 2
          const above = (row: number): [number, number] => [middle, top - CLEAR - size / 2 - row * (size + 6)]
          const below = (row: number): [number, number] => [middle, bottom + CLEAR + size / 2 + row * (size + 6)]
          // Opposite the numbered markers first (they sit under lows on bullish charts, over highs on bearish ones).
          const [first, second] = n.bias === 'bearish' ? [below, above] : [above, below]
          say({ key, text, size, color: COLORS.marker, middles: [first(0), second(0), [left - CLEAR - textWidth(text, size) / 2, (top + bottom) / 2], first(1), second(1), first(2), second(2)] })
        }
        return <rect key={k} x={left} y={top} width={width} height={bottom - top} rx={4} fill={COLORS.marker} fillOpacity={0.08} stroke={COLORS.marker} strokeWidth={1.5} />
      }
      case 'tag': {
        // The pattern's name, in the chalk color of the pattern's own markup.
        // Above it or below it, or beside it where price runs through both.
        const [ax, ay] = [x(n.at.index), y(n.at.price)]
        const text = n.text.toUpperCase()
        const size = 12
        const out = textWidth(text, size) / 2 + 14
        say({ key, text, size, color: '#dcdcdc', middles: [[ax, ay - 16], [ax, ay - 35], [ax, ay + 21], [ax - 40, ay - 16], [ax + 40, ay - 16], [ax - out, ay], [ax + out, ay], [ax - out, ay + 24], [ax + out, ay - 24], [ax, ay - 54]] })
        return null
      }
      case 'arrow': {
        const up = n.dir === 'up'
        const cx = x(n.at.index) + Math.max(10, slot * 1.1)
        const tip = y(n.at.price) + (up ? -2 : 2)
        const tail = tip + (up ? 26 : -26)
        taken.push({ x: cx - 8, y: Math.min(tip, tail) - 2, width: 16, height: 30 })
        return (
          <path
            key={k}
            d={`M ${cx} ${tail} L ${cx} ${tip} M ${cx - 6} ${tip + (up ? 7 : -7)} L ${cx} ${tip} L ${cx + 6} ${tip + (up ? 7 : -7)}`}
            stroke={up ? COLORS.up : COLORS.down}
            strokeWidth={compact ? 2 : 3}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        )
      }
    }
  })

  const now = notes.find((n) => n.kind === 'vline')
  const placed = placeLabels(
    words.map(({ key, text, size, middles }) => {
      const width = textWidth(text, size)
      return { key, optional: true, bare: true, spots: middles.map(([mx, my]) => ({ x: mx - width / 2, y: my - size / 2, width, height: size })) }
    }),
    {
      width: plot,
      height: priceHeight,
      taken,
      candles: [
        ...candleBoxes([...candles, ...later], scale),
        ...(now ? [{ x: x(now.index) - 1, y: nowFrom, width: 2, height }] : []),
      ],
      lines: [...segments.flatMap((line) => slanted(line, 2)), ...keepOff.lines],
    },
  )

  return (
    <g>
      {shapes}
      {/* Last, so they sit on top of every line. */}
      {words.map(({ key, text, color, size, weight = 700, opacity }) => {
        const at = placed.get(key)
        return (
          at && (
            <text
              key={key}
              x={at.x + at.width / 2}
              y={at.y + size * 0.86}
              textAnchor="middle"
              fontSize={size}
              fontWeight={weight}
              letterSpacing="0.06em"
              fill={color}
              opacity={opacity}
              stroke={COLORS.base}
              strokeWidth={3}
              paintOrder="stroke"
            >
              {text}
            </text>
          )
        )
      })}
    </g>
  )
}

// The part of a line that's between two heights.
function between([x1, y1, x2, y2]: Segment, top: number, bottom: number): Segment {
  const end = (x: number, y: number): [number, number] => {
    const edge = Math.max(top, Math.min(bottom, y))
    return edge === y || y1 === y2 ? [x, y] : [x1 + ((x2 - x1) * (edge - y1)) / (y2 - y1), edge]
  }
  return [...end(x1, y1), ...end(x2, y2)]
}

// Where the middle of a word can go along a line: this far from it, on either
// side, whatever its slope.
function beside([x1, y1, x2, y2]: Segment, width: number, height: number, along: number[], sides: number[], away: number): [number, number][] {
  const length = Math.hypot(x2 - x1, y2 - y1) || 1
  const [nx, ny] = [(y2 - y1) / length, (x1 - x2) / length] // straight up from a line that runs left to right
  const reach = (Math.abs(nx) * width + Math.abs(ny) * height) / 2 + away
  return along.flatMap((f) => sides.map((side): [number, number] => [x1 + (x2 - x1) * f + side * nx * reach, y1 + (y2 - y1) * f + side * ny * reach]))
}

// About how wide these words are: bold capitals, slightly spread out.
const textWidth = (text: string, size: number) => text.length * size * 0.76
