// Writes an opaque PNG. (Chrome's own PNGs always have a transparency channel,
// and the App Store turns away an app icon that has one.)

import { crc32, deflateSync } from 'node:zlib'

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data])
  const out = Buffer.alloc(body.length + 8)
  out.writeUInt32BE(data.length, 0)
  body.copy(out, 4)
  out.writeUInt32BE(crc32(body), body.length + 4)
  return out
}

// The ways a row can be stored as differences from its neighbors: left, above,
// and upper left. Smaller differences pack smaller.
const paeth = (a, b, c) => {
  const [pa, pb, pc] = [Math.abs(b - c), Math.abs(a - c), Math.abs(a + b - 2 * c)]
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c
}
const FILTERS = [() => 0, (a) => a, (_a, b) => b, (a, b) => (a + b) >> 1, paeth]

// `rgba` is a canvas's pixels, four bytes each; the fourth is dropped.
export function opaquePng(rgba, width, height) {
  const stride = width * 3
  const rows = []
  let above = Buffer.alloc(stride)
  for (let y = 0; y < height; y++) {
    const row = Buffer.alloc(stride)
    for (let x = 0; x < width; x++) rgba.copy(row, x * 3, (y * width + x) * 4, (y * width + x) * 4 + 3)
    let best = null
    FILTERS.forEach((guess, type) => {
      const packed = Buffer.alloc(stride + 1)
      packed[0] = type
      let cost = 0
      for (let i = 0; i < stride; i++) {
        const d = (row[i] - guess(i < 3 ? 0 : row[i - 3], above[i], i < 3 ? 0 : above[i - 3])) & 255
        packed[i + 1] = d
        cost += d < 128 ? d : 256 - d
      }
      if (!best || cost < best.cost) best = { cost, packed }
    })
    rows.push(best.packed)
    above = row
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header.set([8, 2, 0, 0, 0], 8) // 8 bits a channel, red green blue
  return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', header), chunk('IDAT', deflateSync(Buffer.concat(rows), { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}
