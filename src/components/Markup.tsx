import { motion } from 'motion/react'
import type { Candle, Finding, Shape } from '../types'
import { COLORS } from '../theme'
import type { Projector } from './CandleChart'
import { DrawingShapes } from './DrawingLayer'
import { drawingLabels, drawingLines, type DrawingStatus } from '../lib/drawingTags'
import { around, isPast, placeLabels, slanted, textWidth, twoLines, type Box, type Label, type Segment } from '../lib/labels'
import type { Drawing } from '../lib/userMarkup'

interface Props {
  project: Projector
  candles: Candle[] // every candle, visible and replayed
  entryIndex: number // the last candle you saw before deciding
  shownCount: number // how many candles the replay has revealed so far
  exitColor: string // green if the replay went your way, red if not
  findings: Finding[]
  scanned: Finding[] // the pattern scanner's results: drawn only while their chip is active
  showFindings: boolean // patterns are drawn once the replay is done
  activeId: string | null // the pattern chip being hovered or tapped
  levels: { stop: number; target: number } | null // your stop loss and take profit
  best: { stop: number; target: number | null } | null // where they should have gone, in hindsight (shown once the replay is done; no target if price never went your way)
  exit: { index: number; price: number } | null // where the trade closed (candle index, price)
  mine: Drawing[] | null // what you drew on the setup chart
  mineStatus?: DrawingStatus // how each drawing was graded (once the replay is done)
  mineFocus: number | null // a drawing to highlight
}

// Everything drawn on top of the Breakdown chart: the replay zone, entry and
// exit markers, and the pattern markup (grey for chart patterns, yellow for
// candlestick patterns). The lines go where the prices are; the words go
// wherever there's room beside them (lib/labels.ts).
export function Markup({
  project,
  candles,
  entryIndex,
  shownCount,
  exitColor,
  findings,
  scanned,
  showFindings,
  activeId,
  levels,
  best,
  exit,
  mine,
  mineStatus,
  mineFocus,
}: Props) {
  const { width, height } = project
  const x = (index: number) => project.x(index) ?? -100
  const y = (price: number) => project.y(price) ?? -100

  const divider = x(entryIndex + 0.5)
  const entry = candles[entryIndex]
  const latest = candles[shownCount - 1]
  const replaying = shownCount - 1 > entryIndex
  // Once the replay reaches the exit, the marker stays there; before that it follows price.
  const exited = exit && shownCount - 1 >= exit.index
  const marker = exited ? { index: exit.index, price: exit.price } : replaying ? { index: shownCount - 1, price: latest.close } : null

  // Chart patterns draw first, then candlestick patterns, one after another.
  const drawDelay = (k: number) => 0.15 + k * 0.35
  const dim = (f: Finding) => (activeId && activeId !== f.id ? 0.15 : 1)
  const activeScan = showFindings ? scanned.find((f) => f.id === activeId) : undefined
  const drawn = showFindings ? [...findings, ...(activeScan ? [activeScan] : [])] : []
  const patterns = drawn.filter((f) => f.type === 'chart')

  // Your stop and target, and where the best ones were in hindsight.
  const yours = levels
    ? [
        { key: 'TP', y: y(levels.target), color: COLORS.up },
        { key: 'SL', y: y(levels.stop), color: COLORS.down },
      ]
    : []
  const hindsight = showFindings && best ? [...(best.target === null ? [] : [bestLevel('TP', best.target, COLORS.up)]), bestLevel('SL', best.stop, COLORS.down)] : []
  function bestLevel(name: string, price: number, color: string) {
    // The price goes in the tag when there's room for it beside your own "SL" and "TP".
    // (It's also in the list under the chart.)
    const full = `Best ${name} ${price.toFixed(2)}`
    const tag = divider + 8 + tagWidth(full) < width - 26 ? full : `Best ${name}`
    return { key: `best ${name}`, tag, y: y(price), color }
  }

  // Not past another of those lines, if there's anywhere else.
  function besideItsOwn(label: Label): Label {
    const levelsAt = [...yours, ...hindsight]
    const own = levelsAt.find((l) => l.key === label.key)!.y
    const spots = label.spots.filter((s) => !isPast(own, s.y + s.height / 2, levelsAt.map((l) => l.y)))
    return spots.length ? { ...label, spots } : label
  }

  const status = showFindings ? mineStatus : undefined
  const slants = drawn.flatMap((f) => f.shapes.flatMap((s): Segment[] => (s.kind === 'line' ? [[x(s.from.index), y(s.from.price), x(s.to.index), y(s.to.price)]] : [])))
  const at = placeLabels(
    [
      ...yours.map((l) => endLabel(l.key, l.y, width, divider)).map(besideItsOwn),
      ...hindsight.map((h) => bestLabel(h.key, h.tag, h.y, divider, width)).map(besideItsOwn),
      // At the top of its zone, or the bottom if one of those needs the top.
      { key: 'replay', bare: true, spots: [6, height - 20].map((top) => ({ x: divider + 8, y: top, width: 38, height: 13 })) },
      ...drawn.filter((f) => f.type === 'candle').flatMap((f) => nameLabel(f, x, y, candles, divider)),
      ...patterns.filter((f) => f.labelAt).flatMap((f) => nameLabel(f, x, y, candles, divider)),
      // Turning points before lines: a line has more places its words can go.
      ...[true, false].flatMap((dots) =>
        drawn.flatMap((f) => f.shapes.flatMap((shape, s) => ((shape.kind === 'dot') === dots && !alreadySaid(shape, f) ? shapeLabel(`${f.id} ${s}`, shape, x, y, candles) : []))),
      ),
      // A pattern with no set place for its name gets it last, wherever there's room left.
      ...(patterns.length === 1 && !patterns[0].labelAt ? nameLabel(patterns[0], x, y, candles, divider) : []),
    ],
    {
      width,
      height,
      taken: [
        around(x(entryIndex), y(entry.close), 7),
        ...(marker ? [around(x(marker.index), y(marker.price), 7)] : []),
        ...drawn.flatMap((f) => f.shapes.flatMap((s) => (s.kind === 'candles' ? [outlineAndArrow(s, f, x, y, candles)] : s.kind === 'dot' ? [around(x(s.at.index), y(s.at.price), 5)] : []))),
        ...(mine ? drawingLabels(mine, candles, x, y, width, status) : []),
      ],
      candles: [
        ...candles.slice(0, shownCount).map((c, i) => ({ x: x(i - 0.35), y: y(c.high), width: x(i + 0.35) - x(i - 0.35), height: y(c.low) - y(c.high) })),
        ...slants.flatMap((line) => slanted(line, 3)),
      ],
      lines: [
        ...(mine ? drawingLines(mine, x, y, width) : []),
        ...[...yours, ...hindsight].map((l) => flat(divider, width, l.y)),
        ...drawn.flatMap((f) => f.shapes.flatMap((s) => (s.kind === 'level' ? [flat(x(s.fromIndex), x(s.toIndex), y(s.price))] : []))),
        ...slants.flatMap((line) => slanted(line, 1)),
      ],
    },
  )

  const replayAt = at.get('replay')!

  return (
    <>
      {/* Clipped to the chart: long trendlines must not spill onto the rest of the page. */}
      <svg width={width} height={height} className="pointer-events-none absolute top-0 left-0 overflow-hidden" aria-hidden="true">
        {/* The replay zone: slightly lighter, split off by a dotted line. */}
        <rect x={divider} y={0} width={Math.max(0, width - divider)} height={height} fill="#ffffff" opacity={0.035} />
        <line x1={divider} y1={0} x2={divider} y2={height} stroke="#5c5c5c" strokeDasharray="2 4" />
        <text x={replayAt.x} y={replayAt.y + 10} fill={COLORS.axisText} fontSize={11}>
          Replay
        </text>

        {/* A scanner result is in dashed white, so it's clearly not the built-in markup. */}
        {drawn.map((f, k) => (
          <g key={f.id} opacity={dim(f)} style={{ transition: 'opacity 200ms' }}>
            {f.shapes.map((shape, s) => (
              <ShapeView
                key={s}
                shape={shape}
                finding={f}
                x={x}
                y={y}
                candles={candles}
                label={at.get(`${f.id} ${s}`)}
                name={at.get(f.id)}
                delay={f === activeScan ? 0 : drawDelay(k)}
                scan={f === activeScan}
              />
            ))}
          </g>
        ))}

        {/* Your own lines and named candles, in the pen color. Trendlines carry on into the replay. */}
        {mine && (
          <DrawingShapes
            drawings={mine}
            candles={candles}
            x={x}
            y={y}
            width={width}
            status={status}
            extendTo={shownCount - 1}
            focus={mineFocus}
            opacity={activeId ? 0.3 : 1}
          />
        )}

        {/* Your stop loss and take profit, across the replay zone. */}
        {yours.map((l) => (
          <line key={l.key} x1={divider} y1={l.y} x2={width} y2={l.y} stroke={l.color} strokeWidth={1.25} strokeDasharray="3 4" opacity={0.75} />
        ))}

        {/* Where you got in, and where you got out (or where the replay has got to). */}
        {marker && (
          <>
            <line x1={divider} y1={y(marker.price)} x2={x(marker.index)} y2={y(marker.price)} stroke={exitColor} strokeWidth={1.5} strokeDasharray="4 4" />
            <circle cx={x(marker.index)} cy={y(marker.price)} r={5.5} fill={COLORS.card} stroke={exitColor} strokeWidth={2} />
          </>
        )}
        <line x1={x(entryIndex)} y1={y(entry.close)} x2={x(entryIndex) + 22} y2={y(entry.close)} stroke="#e8e8e8" strokeWidth={1.5} />
        <circle cx={x(entryIndex)} cy={y(entry.close)} r={5} fill={COLORS.card} stroke="#e8e8e8" strokeWidth={2} />

        {yours.map((l) => {
          const box = at.get(l.key)
          return box && <Words key={l.key} box={box} text={l.key} color={l.color} weight={600} opacity={0.9} />
        })}

        {/* The best stop and target, in hindsight: dotted, with their tags. */}
        {hindsight.map((h) => {
          const box = at.get(h.key)
          return (
            <motion.g key={h.key} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4, delay: 0.3 }}>
              <line x1={divider} y1={h.y} x2={width} y2={h.y} stroke={h.color} strokeWidth={1.75} strokeDasharray="1 4" strokeLinecap="round" />
              {box && (
                <>
                  <rect {...box} rx={5} fill={COLORS.base} stroke={h.color} strokeOpacity={0.5} />
                  <text x={box.x + 6} y={box.y + 13} fill={h.color} fontSize={10.5} fontWeight={600}>
                    {h.tag}
                  </text>
                </>
              )}
            </motion.g>
          )
        })}
      </svg>

      {/* Name tags. HTML instead of SVG so they size themselves to the text. */}
      {drawn.map((f, k) => {
        const box = at.get(f.id)
        if (!box) return null
        const isCandle = f.type === 'candle'
        return (
          <motion.div
            key={f.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: dim(f) }}
            transition={{ delay: drawDelay(k) + 0.3, duration: 0.25 }}
            className="pointer-events-none absolute -translate-x-1/2 rounded-md border bg-base/85 px-1.5 py-0.5 text-[11px] leading-tight font-medium whitespace-nowrap"
            style={{
              left: box.x + box.width / 2,
              top: box.y,
              color: isCandle ? COLORS.marker : '#d4d4d4',
              borderColor: isCandle ? `${COLORS.marker}66` : '#3a3a3a',
            }}
          >
            {f.name}
          </motion.div>
        )
      })}
    </>
  )
}

const ARROW_LENGTH = 18
const TAG_HEIGHT = 20
const TEXT = 10.5 // font size of the small words on the chart

type CandleBoxShape = Extract<Shape, { kind: 'candles' }>
type Scale = (value: number) => number

const tagWidth = (text: string) => text.length * 6 + 12
const flat = (x1: number, x2: number, lineY: number): Box => ({ x: x1, y: lineY - 1, width: x2 - x1, height: 2 })

// "Best SL 201.47", on its line at the left of the replay zone, or just above or below it.
// Or further along the line, if that would cover where you got out.
function bestLabel(key: string, tag: string, lineY: number, divider: number, width: number): Label {
  const size = { width: tagWidth(tag), height: 18 }
  const [left, right] = [divider + 6, width - 6 - size.width]
  const row = (...shifts: number[]) => [left, right, (left + right) / 2].flatMap((x) => shifts.map((shift) => ({ x, y: lineY - 9 + shift, ...size })))
  return { key, spots: [...row(0, -11, 11), ...row(-21, 21), ...row(-30, 30)] }
}

// "SL" and "TP": at the right end of their lines, above or below, or further along if that's taken.
function endLabel(key: string, lineY: number, width: number, divider: number): Label {
  const size = { width: 16, height: 11 }
  const lefts = [0, 24, 48, 72, 96, 120].map((along) => width - 6 - size.width - along).filter((x) => x > divider + 4)
  return { key, bare: true, spots: lefts.flatMap((x) => [-15, 4].map((shift) => ({ x, y: lineY + shift, ...size }))) }
}

// A pattern's name. Candlestick patterns get theirs on the side the arrow
// points from: below the box for bullish, above for bearish.
function nameLabel(f: Finding, x: Scale, y: Scale, candles: Candle[], divider: number): Label[] {
  const size = { width: f.name.length * 6.1 + 14, height: TAG_HEIGHT }
  const box = f.shapes[0]
  let center: number, tops: number[]
  let arrow: Label['arrow']
  if (f.type === 'candle' && box?.kind === 'candles') {
    const { top, bottom } = candleBox(box, y, candles)
    center = (x(box.fromIndex) + x(box.toIndex)) / 2
    const [under, over] = [bottom + ARROW_LENGTH + 4, top - ARROW_LENGTH - 4 - TAG_HEIGHT]
    const bullish = f.bias === 'bullish'
    tops = bullish ? [under, under + 14, under + 28] : [over, over - 14, over - 28]
    arrow = (tag) => (bullish ? { x: center - 4, y: bottom, width: 8, height: tag.y - bottom } : { x: center - 4, y: tag.y + tag.height, width: 8, height: top - tag.y - tag.height })
  } else if (f.labelAt) {
    center = x(f.labelAt.index)
    const over = y(f.labelAt.price) - TAG_HEIGHT
    tops = [over, over - 14, over - 28, over + 28, over + 42, over - 42]
  } else {
    const middle = middleOf(f, candles)
    if (!middle) return []
    center = x(middle.index)
    const [over, under] = [y(middle.high) - TAG_HEIGHT - 6, y(middle.low) + 8]
    tops = [over, under, over - 14, under + 14, over - 28, under + 28]
  }
  // Centered if possible, or slid left to stay out of the replay zone, or to the right.
  const lefts = [center - size.width / 2, Math.min(center - 12, divider - 5) - size.width + 12, center - 12]
  return [{ key: f.id, optional: f.type === 'chart' && !f.labelAt, arrow, spots: tops.flatMap((top) => lefts.map((left) => ({ x: left, y: top, ...size }))) }]
}

// The middle of a pattern's lines and dots, and how high and low price went around there.
// (null when the chart already says the name: "Support" on a support level.)
function middleOf(f: Finding, candles: Candle[]) {
  const name = f.name.toLowerCase()
  const says = (word = '') => word !== '' && (name === word.toLowerCase() || name === `${word.toLowerCase()} level`)
  if (f.shapes.some((s) => 'label' in s && says(s.label))) return null
  const spans = f.shapes.flatMap((s) => (s.kind === 'dot' ? [s.at.index] : s.kind === 'line' ? [s.from.index, s.to.index] : s.kind === 'level' ? [s.fromIndex, s.toIndex] : []))
  if (!spans.length) return null
  const index = (Math.min(...spans) + Math.max(...spans)) / 2
  const near = candles.slice(Math.max(0, Math.round(index) - 9), Math.round(index) + 10)
  return { index, high: Math.max(...near.map((c) => c.high)), low: Math.min(...near.map((c) => c.low)) }
}

// A "Rising trendline" tag means its one line doesn't need "Trendline" on it too.
function alreadySaid(shape: Shape, f: Finding) {
  if (shape.kind !== 'line' && shape.kind !== 'level') return false
  const onlyLine = f.shapes.filter((s) => s.kind === 'line' || s.kind === 'level').length === 1
  return onlyLine && !!f.labelAt && !!shape.label && f.name.toLowerCase().endsWith(shape.label.toLowerCase())
}

// The small words on a pattern's lines and turning points.
function shapeLabel(key: string, shape: Shape, x: Scale, y: Scale, candles: Candle[]): Label[] {
  if (shape.kind === 'candles' || shape.kind === 'curve' || !shape.label) return []
  const size = { width: textWidth(shape.label, TEXT), height: 12 }
  if (shape.kind === 'dot') {
    const [cx, cy] = [x(shape.at.index), y(shape.at.price)]
    const middle = cx - size.width / 2
    const [over, under] = [cy - 20, cy + 8]
    const [first, second, other] = shape.place === 'above' ? [over, over - 13, under] : [under, under + 13, over]
    // Centered on the dot, or slid to one side of it.
    const row = (top: number) => [middle, cx + 5 - size.width, cx - 5].map((left) => [left, top])
    const spots = [...row(first), [middle, second], [middle, other], [cx - 9 - size.width, cy - 6], [cx + 9, cy - 6], ...row(second).slice(1), ...row(other).slice(1)]
    return [{ key, bare: true, spots: spots.map(([left, top]) => ({ x: left, y: top, ...size })) }]
  }
  if (shape.kind === 'line') {
    const [x1, y1, x2, y2] = [x(shape.from.index), y(shape.from.price), x(shape.to.index), y(shape.to.price)]
    const beside = (share: number) => ({ x: x1 + (x2 - x1) * share, y: y1 + (y2 - y1) * share })
    return [{ key, optional: true, bare: true, spots: [0, 0.5, 0.25, 0.75].flatMap((share) => [{ x: beside(share).x + 6, y: beside(share).y - 16, ...size }, { x: beside(share).x - size.width - 6, y: beside(share).y - 6, ...size }, { x: beside(share).x + 8, y: beside(share).y + 5, ...size }]) }]
  }
  // A level's words go on the side the candles aren't: under a floor, over a ceiling.
  const [x1, x2, lineY] = [x(shape.fromIndex), x(shape.toIndex), y(shape.price)]
  const over = candles.slice(Math.max(0, Math.ceil(shape.fromIndex)), Math.floor(shape.toIndex) + 1)
  const floor = over.filter((c) => c.close > shape.price).length > over.length / 2
  const halves = twoLines(shape.label)
  const sizes = [size, ...(halves ? [{ width: Math.max(...halves.map((half) => textWidth(half, TEXT))), height: 24 }] : [])]
  const spots = sizes.flatMap(({ width, height }) => {
    // Right by the line, or far enough off to clear the dots on it.
    const [under, above] = [[lineY + 4, lineY + 9], [lineY - 4 - height, lineY - 9 - height]]
    const along = (share: number) => x1 + (x2 - x1) * share - width / 2
    // Or before the line starts: level with it, or a little higher or lower if a line you drew runs through there.
    const before = [x1 - width - 4, x1 - width - 9]
    return [
      ...(floor ? [...under, ...above] : [...above, ...under]).flatMap((top) => [[x1 + 4, top], [before[0], lineY - height / 2], [along(0.5), top], [x2 - width - 4, top], [along(0.25), top], [along(0.75), top]]),
      ...[lineY - height / 2, lineY - 6 - height, lineY + 6].map((top) => [before[1], top]),
    ].map(([left, top]) => ({ x: left, y: top, width, height }))
  })
  return [{ key, optional: true, bare: true, spots }]
}

function candleBox(box: CandleBoxShape, y: Scale, candles: Candle[]) {
  const slice = candles.slice(box.fromIndex, box.toIndex + 1)
  return {
    top: y(Math.max(...slice.map((c) => c.high))) - 6,
    bottom: y(Math.min(...slice.map((c) => c.low))) + 6,
  }
}

function outlineAndArrow(shape: CandleBoxShape, f: Finding, x: Scale, y: Scale, candles: Candle[]): Box {
  const { top, bottom } = candleBox(shape, y, candles)
  const left = x(shape.fromIndex - 0.5) - 2
  return { x: left, y: f.bias === 'bullish' ? top : top - ARROW_LENGTH, width: x(shape.toIndex + 0.5) + 2 - left, height: bottom - top + ARROW_LENGTH }
}

// Small words on the chart, with a dark edge so they read over candles.
function Words({ box, text, color, weight = 400, opacity }: { box: Box; text: string; color: string; weight?: number; opacity?: number }) {
  const lines = (box.height > 20 && twoLines(text)) || [text]
  return (
    <text textAnchor="middle" fill={color} fontSize={TEXT} fontWeight={weight} opacity={opacity} stroke={COLORS.card} strokeWidth={3} strokeLinejoin="round" paintOrder="stroke">
      {lines.map((line, k) => (
        <tspan key={k} x={box.x + box.width / 2} y={box.y + 9.5 + k * 12}>
          {line}
        </tspan>
      ))}
    </text>
  )
}

interface ShapeProps {
  shape: Shape
  finding: Finding
  x: Scale
  y: Scale
  candles: Candle[]
  label?: Box // where this shape's own words go
  name?: Box // where the pattern's name tag is
  delay: number
  scan?: boolean // a scanner result rather than the built-in markup
}

// One shape, drawn in with a quick pen stroke.
function ShapeView({ shape, finding, x, y, candles, label, name, delay, scan }: ShapeProps) {
  // Solid lines are drawn in like a pen stroke. The pen effect works by
  // animating the line's dash pattern, which would wipe out a dashed style,
  // so dashed shapes (levels, scanner results) fade in instead.
  const penStroke = { initial: { pathLength: 0 }, animate: { pathLength: 1 }, transition: { duration: 0.55, delay, ease: 'easeOut' as const } }
  const fadeIn = { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.3, delay: delay + 0.35 } }
  const fadeLine = { initial: { opacity: 0 }, animate: { opacity: 0.9 }, transition: { duration: 0.35, delay } }
  const draw = scan ? fadeLine : penStroke
  const chalk = scan
    ? { stroke: '#ececec', strokeLinecap: 'round' as const, fill: 'none', strokeDasharray: '6 5' }
    : { stroke: COLORS.chalk, strokeLinecap: 'round' as const, fill: 'none' }
  const words = (text: string | undefined, color: string) =>
    text && label ? (
      <motion.g {...fadeIn}>
        <Words box={label} text={text} color={color} />
      </motion.g>
    ) : null

  switch (shape.kind) {
    case 'line':
      return (
        <g>
          <motion.line x1={x(shape.from.index)} y1={y(shape.from.price)} x2={x(shape.to.index)} y2={y(shape.to.price)} strokeWidth={2.5} opacity={0.85} {...chalk} {...draw} />
          {words(shape.label, COLORS.chalk)}
        </g>
      )
    case 'level': {
      const lineY = y(shape.price)
      return (
        <g>
          <motion.line x1={x(shape.fromIndex)} y1={lineY} x2={x(shape.toIndex)} y2={lineY} strokeWidth={1.5} {...chalk} strokeDasharray="7 5" {...fadeLine} />
          {words(shape.label, COLORS.chalk)}
        </g>
      )
    }
    case 'dot':
      return (
        <g>
          <motion.circle cx={x(shape.at.index)} cy={y(shape.at.price)} r={4} fill={COLORS.card} stroke={COLORS.chalk} strokeWidth={1.75} {...fadeIn} />
          {words(shape.label, '#cfcfcf')}
        </g>
      )
    case 'curve': {
      const d = shape.points.map((p, k) => `${k === 0 ? 'M' : 'L'} ${x(p.index)} ${y(p.price)}`).join(' ')
      return <motion.path d={d} strokeWidth={2.5} strokeLinejoin="round" opacity={0.85} {...chalk} {...draw} />
    }
    case 'candles': {
      const { top, bottom } = candleBox(shape, y, candles)
      const left = x(shape.fromIndex - 0.5) - 2
      const right = x(shape.toIndex + 0.5) + 2
      const center = (left + right) / 2
      // The arrow comes from the name tag toward the box, however far away the tag ended up.
      const bullish = finding.bias === 'bullish'
      const tip = bullish ? bottom + 2 : top - 2
      const tail = bullish ? Math.max(bottom + ARROW_LENGTH, name ? name.y - 4 : 0) : Math.min(top - ARROW_LENGTH, name ? name.y + name.height + 4 : Infinity)
      const head = bullish ? 5 : -5
      return (
        <g>
          <motion.rect x={left} y={top} width={right - left} height={bottom - top} rx={5} fill={COLORS.marker} fillOpacity={0.07} stroke={COLORS.marker} strokeWidth={1.5} {...draw} />
          <motion.path
            d={`M ${center} ${tail} L ${center} ${tip} M ${center - 4} ${tip + head} L ${center} ${tip} L ${center + 4} ${tip + head}`}
            stroke={COLORS.marker}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            {...draw}
          />
        </g>
      )
    }
  }
}
