import { Directory, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import type { Shared } from '../lib/share'

// The iPhone's own share menu, with everything in it: Messages, Instagram,
// Save to Photos and so on.

async function open(options: Parameters<typeof Share.share>[0]): Promise<Shared> {
  try {
    await Share.share(options)
    return 'shared'
  } catch (error) {
    return error instanceof Error && /cancel/i.test(error.message) ? 'cancelled' : 'failed'
  }
}

export const shareLink = ({ text, url }: { text: string; url: string }) => open({ text, url })

const base64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.onerror = () => reject(reader.error ?? new Error('The file could not be read.'))
    reader.readAsDataURL(blob)
  })

// The menu takes a file, so it's written to the cache first. The next one of
// the same kind replaces it, and iOS clears the cache when it needs the room.
export async function shareFile(blob: Blob, name: string): Promise<Shared> {
  const { uri } = await Filesystem.writeFile({ path: name, data: await base64(blob), directory: Directory.Cache })
  return open({ files: [uri] })
}
