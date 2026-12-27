// Lets the video studio page write what it makes into the social/ folder.
// It only exists while a studio script is running, on this computer.

import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

export const FOLDER = fileURLToPath(new URL('../../social/', import.meta.url))
const LIMIT = 200_000_000

export const saveVideos = () => ({
  name: 'save-videos',
  configureServer(server) {
    server.middlewares.use('/__save', (request, response) => {
      const name = new URL(request.url, 'http://localhost').searchParams.get('name') ?? ''
      const refuse = (code, why) => {
        response.statusCode = code
        response.end(why)
      }
      // The header means the request came from the studio page itself: another
      // website open in the same browser isn't allowed to add one.
      if (request.method !== 'POST' || request.headers['x-studio'] !== '1') return refuse(403, 'Only the studio page can save here.')
      if (!/^[\w-]{1,80}\.(mp4|png|txt)$/.test(name)) return refuse(400, 'That file name is not allowed.')
      const parts = []
      let size = 0
      request.on('data', (chunk) => {
        size += chunk.length
        if (size > LIMIT) request.destroy()
        else parts.push(chunk)
      })
      request.on('end', async () => {
        await mkdir(FOLDER, { recursive: true })
        await writeFile(new URL(name, new URL('../../social/', import.meta.url)), Buffer.concat(parts))
        response.end('Saved')
      })
    })
  },
})
