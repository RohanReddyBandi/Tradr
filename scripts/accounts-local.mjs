import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'
import { openDatabase } from './lib/accounts-db.mjs'

// npm run accounts-local
//
// Accounts on this computer only, for trying them out without a Supabase
// project: a stand-in for the parts of Supabase that Tradr uses, with a real
// Postgres database behind it running supabase/setup.sql. Sign-in codes are
// printed here instead of being emailed. Everything is gone when it stops.
//
// Leave it running, and in another tab: npx vite --mode accounts --port 5191

const PORT = 5190 // vite.config.ts looks for it here
const secret = randomBytes(32)
const { as, addUser, db } = await openDatabase()
const codes = new Map() // email: code
const refreshing = new Map() // refresh token: user

const base64 = (value) => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url')
const sign = (text) => createHmac('sha256', secret).update(text).digest('base64url')
const now = () => Math.floor(Date.now() / 1000)

function session(user) {
  const body = `${base64({ alg: 'HS256', typ: 'JWT' })}.${base64({ sub: user.id, email: user.email, role: 'authenticated', aud: 'authenticated', exp: now() + 3600 })}`
  const refresh_token = randomBytes(12).toString('hex')
  refreshing.set(refresh_token, user)
  return { access_token: `${body}.${sign(body)}`, token_type: 'bearer', expires_in: 3600, expires_at: now() + 3600, refresh_token, user: { ...user, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() } }
}

// Who a request is from: a user's id, null for a visitor, or undefined if the token is no good.
function asking(request) {
  const token = request.headers.authorization?.replace('Bearer ', '')
  if (!token || token.startsWith('sb_')) return null
  const [head, payload, signature] = token.split('.')
  const expected = sign(`${head}.${payload}`)
  if (signature?.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return undefined
  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString())
  return claims.exp > now() ? claims.sub : undefined
}

const problem = (status, code, message) => ({ status, body: { code, message } })

async function answer(request, url, body) {
  const path = url.pathname
  if (path === '/auth/v1/otp') {
    const code = String(randomInt(100_000, 1_000_000))
    codes.set(body.email, code)
    console.log(`Code for ${body.email}: ${code}`)
    return { status: 200, body: {} }
  }
  if (path === '/auth/v1/verify') {
    if (!codes.has(body.email) || codes.get(body.email) !== body.token) return problem(403, 'otp_expired', 'Token has expired or is invalid')
    codes.delete(body.email)
    const found = (await db.query('select id from auth.users where email = $1', [body.email])).rows[0]
    return { status: 200, body: session({ id: found?.id ?? (await addUser(body.email)), email: body.email }) }
  }
  if (path === '/auth/v1/token') {
    const user = refreshing.get(body.refresh_token)
    if (!user) return problem(400, 'refresh_token_not_found', 'Invalid Refresh Token')
    refreshing.delete(body.refresh_token)
    return { status: 200, body: session(user) }
  }
  if (path === '/auth/v1/logout') return { status: 204 }

  const name = path.match(/^\/rest\/v1\/rpc\/(\w+)$/)?.[1]
  if (!name) return problem(404, 'not_found', `Nothing at ${path}`)
  const user = asking(request)
  if (user === undefined) return problem(401, 'PGRST301', 'JWT expired')
  const given = Object.entries(body ?? {})
  if (!given.every(([key]) => /^\w+$/.test(key))) return problem(400, 'PGRST100', 'Bad arguments')
  try {
    const rows = await as(user, `select * from public.${name}(${given.map(([key], k) => `${key} => $${k + 1}`).join(', ')})`, given.map(([, value]) => (value && typeof value === 'object' ? JSON.stringify(value) : value)))
    const kind = (await db.query("select proretset as many, prorettype = 'void'::regtype as nothing from pg_proc where proname = $1", [name])).rows[0]
    if (kind.nothing) return { status: 204 }
    return { status: 200, body: kind.many ? rows : rows[0][name] }
  } catch (error) {
    return problem(error.code === '42501' ? (user ? 403 : 401) : 400, error.code, error.message)
  }
}

createServer(async (request, response) => {
  const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*', 'x-supabase-api-version': '2024-01-01' }
  if (request.method === 'OPTIONS') return response.writeHead(204, headers).end()
  let text = ''
  for await (const chunk of request) text += chunk
  const { status, body } = await answer(request, new URL(request.url, 'http://localhost'), text ? JSON.parse(text) : null).catch((error) => problem(500, 'unexpected', String(error)))
  response.writeHead(status, { ...headers, 'content-type': 'application/json' }).end(body === undefined ? undefined : JSON.stringify(body))
}).listen(PORT, '127.0.0.1', () => console.log(`Pretend accounts are ready on port ${PORT}. In another tab: npx vite --mode accounts --port 5191`))
