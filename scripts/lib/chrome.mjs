// Drives an invisible Google Chrome: open a page, run code in it, take a
// picture. Just enough of Chrome's DevTools protocol for the scripts here.

import { spawn } from 'node:child_process'
import { mkdtemp } from 'node:fs/promises'
import { existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const PLACES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean)

export async function openChrome() {
  const path = PLACES.find((p) => existsSync(p))
  if (!path) throw new Error('Google Chrome is needed for this. Install it, or set CHROME_PATH.')
  const profile = await mkdtemp(join(tmpdir(), 'studio-chrome-'))
  const chrome = spawn(path, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
  // However the script ends, Chrome mustn't be left running out of sight.
  const stop = () => {
    chrome.kill('SIGKILL')
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
    } catch {
      // It's in the computer's temporary folder, which gets emptied anyway.
    }
  }
  const quit = () => process.exit(1)
  process.once('exit', stop)
  process.once('SIGINT', quit)
  process.once('SIGTERM', quit)

  const url = await new Promise((resolve, reject) => {
    let log = ''
    const timer = setTimeout(() => reject(new Error('Chrome did not start in time.')), 20_000)
    chrome.stderr.on('data', (chunk) => {
      log += chunk
      const found = log.match(/ws:\/\/\S+/)
      if (found) {
        clearTimeout(timer)
        resolve(found[0])
      }
    })
    chrome.on('exit', () => reject(new Error('Chrome closed before it was ready.')))
  })

  const socket = new WebSocket(url)
  await new Promise((resolve, reject) => {
    socket.onopen = resolve
    socket.onerror = () => reject(new Error('Could not talk to Chrome.'))
  })
  let next = 0
  const waiting = new Map()
  const listeners = []
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data)
    if (message.id) {
      const { resolve, reject } = waiting.get(message.id) ?? {}
      waiting.delete(message.id)
      if (message.error) reject?.(new Error(message.error.message))
      else resolve?.(message.result)
    } else for (const listen of listeners) listen(message)
  }
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = ++next
      waiting.set(id, { resolve, reject })
      socket.send(JSON.stringify({ id, method, params, sessionId }))
    })

  async function openPage(address, { width = 1280, height = 900, scale = 1, mobile = false } = {}) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
    const call = (method, params) => send(method, params, sessionId)
    const errors = []
    listeners.push((m) => {
      if (m.sessionId !== sessionId) return
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '))
      if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(`${m.params.entry.text} ${m.params.entry.url ?? ''}`)
    })
    await Promise.all([call('Page.enable'), call('Runtime.enable'), call('Log.enable')])
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile })
    await call('Emulation.setFocusEmulationEnabled', { enabled: true })
    const loaded = new Promise((resolve) => listeners.push((m) => m.sessionId === sessionId && m.method === 'Page.loadEventFired' && resolve()))
    await call('Page.navigate', { url: address })
    await loaded
    return {
      errors,
      call,
      // Run an expression in the page and return its value (promises are awaited).
      async run(expression, timeout = 60_000) {
        const late = new Promise((_, reject) => setTimeout(() => reject(new Error(`Timed out: ${expression.slice(0, 80)}`)), timeout).unref())
        const { result, exceptionDetails } = await Promise.race([call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }), late])
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
        return result.value
      },
      async picture() {
        const { data } = await call('Page.captureScreenshot', { format: 'png' })
        return Buffer.from(data, 'base64')
      },
      close: () => send('Target.closeTarget', { targetId }),
    }
  }

  async function close() {
    socket.close()
    stop()
    process.off('exit', stop)
    process.off('SIGINT', quit)
    process.off('SIGTERM', quit)
  }
  return { openPage, close }
}
