import { drawText, roundRect, type Ctx } from '../reel/kit'
import { COLORS } from '../theme'
import type { Art } from './art'

// The App Store's pictures: a screen from the app with a few words over it, in
// the two sizes Apple asks for. The screens themselves are in store/screens,
// taken in the iPhone simulator.
//   npm run art -- store        (or store-dark, for the same on black)
const SCREENS: [file: string, words: string][] = [
  ['1-swipe', 'Swipe to trade.\nNo real money.'],
  ['2-setup', 'Set your stop\nand your target.'],
  ['3-result', 'See how it\nplayed out.'],
  ['4-learn', 'Learn 102\npatterns.'],
  ['5-practice', 'Practice on\nreal history.'],
  ['6-challenge', 'Challenge\na friend.'],
  ['7-profile', 'Watch your\nprogress.'],
]
const SIZES = [
  { name: '6.9-inch', width: 1320, height: 2868 },
  { name: '6.3-inch', width: 1206, height: 2622 },
]

const LOOKS = {
  green: { back: COLORS.up, words: '#04130c', edge: '#04130c', body: '#04130c' },
  dark: { back: COLORS.base, words: '#f4f4f4', edge: '#2e2e2e', body: '#161616' },
}

async function picture(file: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.src = `/store/screens/${file}.png`
  await image.decode()
  return image
}

// Laid out on the bigger size; the smaller one is the same shape, so it's just scaled.
async function draw(ctx: Ctx, file: string, words: string, scale: number, height: number, look: keyof typeof LOOKS) {
  const { back, words: ink, edge, body } = LOOKS[look]
  const screen = await picture(file)
  ctx.scale(scale, scale)
  ctx.fillStyle = back
  ctx.fillRect(0, 0, 1320, height / scale)
  drawText(ctx, words, 104, 118, 1140, { size: 142, weight: 700, tracking: -0.045, leading: 1.02, color: ink })

  // The phone runs off the bottom of the picture.
  const phone = { x: 90, y: 470, w: 1140, h: 2600 }
  roundRect(ctx, phone, 150)
  ctx.fillStyle = body
  ctx.fill()
  ctx.strokeStyle = edge
  ctx.lineWidth = 4
  ctx.stroke()
  const inside = { x: phone.x + 18, y: phone.y + 18, w: phone.w - 36, h: 0 }
  inside.h = (inside.w * screen.height) / screen.width
  ctx.save()
  roundRect(ctx, inside, 132)
  ctx.clip()
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(screen, inside.x, inside.y, inside.w, inside.h)
  ctx.restore()
}

export const storeArt = (look: keyof typeof LOOKS): Art[] =>
  SIZES.flatMap(({ name, width, height }) =>
    SCREENS.map(([file, words]) => ({
      file: `store/${name}/${file}.png`,
      width,
      height,
      draw: (ctx) => draw(ctx, file, words, width / 1320, height, look),
    })),
  )
