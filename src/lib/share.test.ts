import { afterEach, describe, expect, it, vi } from 'vitest'
import { shareFile, shareLink } from './share'

const link = { text: 'Beat me', url: 'https://example.test/c/abc' }
const video = new Blob(['x'], { type: 'video/mp4' })
const oops = (name: string) => Object.assign(new Error(name), { name })

// Pretends to be a phone (a share menu, and fingers) or a computer.
function device({ touch, share, copy = async () => {} }: { touch: boolean; share?: (data: ShareData) => Promise<void>; copy?: (text: string) => Promise<void> }) {
  const writeText = vi.fn(copy)
  vi.stubGlobal('navigator', { share, canShare: share && (() => true), clipboard: { writeText } })
  vi.stubGlobal('matchMedia', () => ({ matches: touch }))
  const saved: string[] = []
  vi.stubGlobal('document', { createElement: () => ({ href: '', download: '', click() { saved.push(this.download) } }) })
  vi.useFakeTimers()
  return { writeText, saved }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('sharing a link', () => {
  it('opens the share menu on a phone', async () => {
    const share = vi.fn(async () => {})
    const { writeText } = device({ touch: true, share })
    expect(await shareLink(link)).toBe('shared')
    expect(share).toHaveBeenCalledWith(link)
    expect(writeText).not.toHaveBeenCalled()
  })

  it('copies it on a computer, even one with a share menu', async () => {
    const { writeText } = device({ touch: false, share: async () => {} })
    expect(await shareLink(link)).toBe('copied')
    expect(writeText).toHaveBeenCalledWith(link.url)
  })

  it('leaves it there if you back out, and copies it if the menu fails', async () => {
    device({ touch: true, share: async () => { throw oops('AbortError') } })
    expect(await shareLink(link)).toBe('cancelled')
    device({ touch: true, share: async () => { throw oops('NotAllowedError') } })
    expect(await shareLink(link)).toBe('copied')
  })

  it('says so when even copying is blocked', async () => {
    device({ touch: false, copy: async () => { throw oops('NotAllowedError') } })
    expect(await shareLink(link)).toBe('failed')
  })
})

describe('sharing a file', () => {
  it('sends only the file, so that every app offers itself', async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>(async () => {})
    device({ touch: true, share })
    expect(await shareFile(video, 'trade.mp4')).toBe('shared')
    const sent = share.mock.calls[0][0]
    expect(Object.keys(sent)).toEqual(['files'])
    expect(sent.files![0]).toMatchObject({ name: 'trade.mp4', type: 'video/mp4' })
  })

  it('asks for another tap when making the video took too long', async () => {
    const { saved } = device({ touch: true, share: async () => { throw oops('NotAllowedError') } })
    expect(await shareFile(video, 'trade.mp4')).toBe('tap')
    expect(saved).toEqual([])
  })

  it('downloads it on a computer, or when the menu cannot take it', async () => {
    const computer = device({ touch: false, share: async () => {} })
    expect(await shareFile(video, 'trade.mp4')).toBe('saved')
    expect(computer.saved).toEqual(['trade.mp4'])
    const phone = device({ touch: true, share: async () => { throw oops('DataError') } })
    expect(await shareFile(video, 'trade.mp4')).toBe('saved')
    expect(phone.saved).toEqual(['trade.mp4'])
  })
})
