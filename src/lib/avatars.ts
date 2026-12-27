// Profile pictures: a cast of candles (and a few of their friends). Each is a
// short list of shapes, so the pages can draw it as SVG and the videos can
// draw the same thing on a canvas.

export interface AvatarShape {
  d: string
  fill?: string
  stroke?: string
  width?: number
}

export interface Avatar {
  name: string
  back: string // the square behind it
  shapes: AvatarShape[]
}

const INK = '#0c1410'

// A rounded rectangle as a path.
const box = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 -${r} ${r}h-${w - 2 * r}a${r} ${r} 0 0 1 -${r} -${r}v-${h - 2 * r}a${r} ${r} 0 0 1 ${r} -${r}z`
const dot = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 -${2 * r} 0z`
const wick = (y1: number, y2: number, color: string): AvatarShape => ({ d: `M32 ${y1}V${y2}`, stroke: color, width: 3.4 })
const eyes = (y: number, gap = 6, color = INK, r = 2.5): AvatarShape => ({ d: dot(32 - gap, y, r) + dot(32 + gap, y, r), fill: color })
const smile = (y: number, w = 4, color = INK): AvatarShape => ({ d: `M${32 - w} ${y}q${w} ${w * 0.9} ${2 * w} 0`, stroke: color, width: 2.2 })

export const AVATARS: Avatar[] = [
  {
    name: 'Bull',
    back: '#10291f',
    shapes: [
      { d: 'M20 25C12 24 9 17 11 9c3 5 7 7 13 8z', fill: '#f3efe4' },
      { d: 'M44 25c8-1 11-8 9-16-3 5-7 7-13 8z', fill: '#f3efe4' },
      wick(52, 59, '#3ddc97'),
      { d: box(18, 16, 28, 37, 8), fill: '#3ddc97' },
      eyes(31, 6.5),
      { d: box(25, 39, 14, 8.5, 4.2), fill: '#b9f3d8' },
      { d: dot(29.3, 43.2, 1.3) + dot(34.7, 43.2, 1.3), fill: INK },
    ],
  },
  {
    name: 'Bear',
    back: '#2c1412',
    shapes: [
      { d: dot(19.5, 17, 6.5) + dot(44.5, 17, 6.5), fill: '#c9443c' },
      { d: dot(19.5, 17, 2.9) + dot(44.5, 17, 2.9), fill: '#ffb8b1' },
      wick(52, 59, '#ef5b52'),
      { d: box(18, 15, 28, 38, 9), fill: '#ef5b52' },
      eyes(30, 6.5),
      { d: box(24.5, 36, 15, 10.5, 5), fill: '#ffc9c4' },
      { d: 'M29.5 39h5l-2.5 3z', fill: INK },
    ],
  },
  {
    name: 'Doji',
    back: '#1c1c22',
    shapes: [wick(7, 57, '#d9d9e3'), { d: box(12, 25, 40, 14, 7), fill: '#d9d9e3' }, eyes(32, 9), smile(33.4, 2.6)],
  },
  {
    name: 'Hammer',
    back: '#2b230d',
    shapes: [wick(30, 58, '#f5c542'), { d: box(15, 11, 34, 22, 8), fill: '#f5c542' }, eyes(20.5, 7), smile(25, 3.6)],
  },
  {
    name: 'Marubozu',
    back: '#0f1d38',
    shapes: [{ d: box(19, 8, 26, 48, 7), fill: '#4c8dff' }, eyes(24, 6), { d: 'M28 32h8', stroke: INK, width: 2.4 }],
  },
  {
    name: 'Shooting star',
    back: '#2d1a0c',
    shapes: [
      wick(16, 40, '#ff9f45'),
      { d: 'M32 4l2.9 6.6 7.1.7-5.4 4.7 1.6 7L32 19.3 25.8 23l1.6-7L22 11.3l7.1-.7z', fill: '#ffe08a' },
      { d: box(17, 34, 30, 22, 8), fill: '#ff9f45' },
      eyes(43, 6.5),
      smile(47.5, 3.4),
    ],
  },
  {
    name: 'Diamond',
    back: '#0b2730',
    shapes: [
      { d: 'M20 14h24l10 12-22 29L10 26z', fill: '#63d7f2' },
      { d: 'M20 14l12 12 12-12M10 26h44', stroke: '#bff1fd', width: 1.8 },
      eyes(33, 6),
      smile(37.5, 3),
    ],
  },
  {
    name: 'Paper',
    back: '#23241f',
    shapes: [
      { d: 'M18 9h20l9 9v35a3 3 0 0 1-3 3H18a3 3 0 0 1-3-3V12a3 3 0 0 1 3-3z', fill: '#f4f1e6' },
      { d: 'M38 9v6a3 3 0 0 0 3 3h6z', fill: '#cfcabb' },
      eyes(31, 6.5),
      { d: 'M28 40q4-3.5 8 0', stroke: INK, width: 2.2 },
    ],
  },
  {
    name: 'Dead cat',
    back: '#26162e',
    shapes: [
      { d: 'M17 26l-1-15 11 7zM47 26l1-15-11 7z', fill: '#b98cf0' },
      { d: box(16, 17, 32, 32, 11), fill: '#b98cf0' },
      { d: 'M23 28l5 5m0-5l-5 5M36 28l5 5m0-5l-5 5', stroke: INK, width: 2.3 },
      { d: 'M30 38h4l-2 2.4z', fill: INK },
      { d: 'M14 55c6 4 12-4 18 0s12-4 18 0', stroke: '#b98cf0', width: 2.6 },
    ],
  },
  {
    name: 'Moon',
    back: '#15182b',
    shapes: [
      { d: 'M39 8a24 24 0 1 0 14 34A20 20 0 0 1 39 8z', fill: '#f6e7b4' },
      { d: 'M20 33q3 3 6 0', stroke: INK, width: 2.4 },
      { d: 'M25 43q3 2.2 6 .5', stroke: INK, width: 2.2 },
      { d: 'M48 12l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z', fill: '#f6e7b4' },
    ],
  },
]

export const avatarAt = (id: number): Avatar => AVATARS[id] ?? AVATARS[0]
