// Handing things to the phone's share menu, with a sensible stand-in where
// there isn't one: links are copied and files are downloaded.

// 'tap' means the browser wants a fresh tap before it opens the share menu
// (it had been too long since the last one, usually while a video was made).
export type Shared = 'shared' | 'copied' | 'saved' | 'cancelled' | 'tap' | 'failed'

// Phones and tablets have a share menu people use. On a computer, copying or
// saving is what they'd expect.
const hasShareMenu = () => typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches

const reason = (error: unknown) => (error instanceof Error ? error.name : '')

export async function copyText(text: string): Promise<Shared> {
  try {
    await navigator.clipboard.writeText(text)
    return 'copied'
  } catch {
    return 'failed'
  }
}

export async function shareLink({ text, url }: { text: string; url: string }): Promise<Shared> {
  if (__IN_APP__) return (await import('../native/share')).shareLink({ text, url })
  if (!hasShareMenu()) return copyText(url)
  try {
    await navigator.share({ text, url })
    return 'shared'
  } catch (error) {
    return reason(error) === 'AbortError' ? 'cancelled' : copyText(url)
  }
}

// Just the file, with no words alongside: some apps (Instagram is one) only
// offer themselves when a picture or video is all there is.
export async function shareFile(blob: Blob, name: string): Promise<Shared> {
  if (__IN_APP__) return (await import('../native/share')).shareFile(blob, name)
  const file = new File([blob], name, { type: blob.type })
  if (hasShareMenu() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (error) {
      if (reason(error) === 'AbortError') return 'cancelled'
      if (reason(error) === 'NotAllowedError') return 'tap'
    }
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
  return 'saved'
}
