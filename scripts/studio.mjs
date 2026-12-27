// Opens the video studio in your browser:  npm run studio
// Pick a chart or a pattern, change the opening line, watch it, save it.
// Videos land in the social/ folder.

import { createServer } from 'vite'
import { FOLDER, saveVideos } from './lib/save-videos.mjs'

const server = await createServer({ plugins: [saveVideos()], server: { port: 5195, open: '/studio.html' } })
await server.listen()
console.log(`\n  Video studio: ${server.resolvedUrls.local[0]}studio.html`)
console.log(`  Saving to:    ${FOLDER}\n  Press Ctrl-C to stop.\n`)
