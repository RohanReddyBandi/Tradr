import { createClient, isAuthRetryableFetchError, type AuthError } from '@supabase/supabase-js'
import { forgetSaved } from '../game/saved'
import { AccountProblem, type Why } from './problems'
import type { SaveFile } from './saveFile'

// Everything Tradr asks of Supabase. It's only downloaded once it's needed:
// when you sign in, or open somebody's page.

const SESSION = 'tradr-session'

const { url, key } = __ACCOUNTS__!
const supabase = createClient(url, key, {
  auth: { storageKey: SESSION, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
})

// Signing in ----------------------------------------------------------------

const REASONS: Record<string, Why> = {
  otp_expired: 'code',
  email_address_invalid: 'email',
  validation_failed: 'email',
  over_email_send_rate_limit: 'wait',
  over_request_rate_limit: 'wait',
  email_address_not_authorized: 'closed',
  email_provider_disabled: 'closed',
  signup_disabled: 'closed',
  otp_disabled: 'closed',
}

const signInProblem = (error: AuthError) =>
  new AccountProblem(isAuthRetryableFetchError(error) ? 'unreachable' : (REASONS[error.code ?? ''] ?? (error.status === 429 ? 'wait' : 'failed')))

export async function sendCode(email: string) {
  const { error } = await supabase.auth.signInWithOtp({ email })
  if (error) throw signInProblem(error)
}

export async function enterCode(email: string, code: string): Promise<{ id: string; email: string }> {
  const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' })
  if (error) throw signInProblem(error)
  if (!data.user) throw new AccountProblem('failed')
  return { id: data.user.id, email: data.user.email ?? email }
}

// This device forgets the sign-in even if it can't tell the server.
export async function signOut() {
  await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
  forgetSaved(SESSION)
}

// The functions in supabase/setup.sql ---------------------------------------

async function ask<T>(name: string, values: Record<string, unknown> = {}, token?: string): Promise<T> {
  const asking = supabase.rpc(name, values)
  const { data, error, status } = await (token ? asking.setHeader('Authorization', `Bearer ${token}`) : asking)
  if (!error) return data as T
  if (status === 0 || status >= 500) throw new AccountProblem('unreachable')
  // Not allowed in any more, or the account has been deleted from another device.
  if (status === 401 || error.code === '42501' || error.code === '23503') throw new AccountProblem('expired')
  throw new AccountProblem('failed')
}

// `me` is who the caller thinks is signed in. If somebody else has signed in from
// another tab since, it stops here, so nothing of yours ends up in their account.
async function askAs<T>(me: string, name: string, values?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.auth.getSession()
  if (!data.session) throw new AccountProblem(error && isAuthRetryableFetchError(error) ? 'unreachable' : 'expired')
  if (data.session.user.id !== me) throw new AccountProblem('expired')
  return ask<T>(name, values, data.session.access_token)
}

export interface Loaded {
  rev: number | null
  data: unknown
  username: string | null
  shared: boolean | null
}

export type Claimed = 'ok' | 'taken' | 'not allowed' | 'too often'

export const load = async (me: string, seen: number) => (await askAs<Loaded[]>(me, 'load_save', { seen }))[0]
export const store = (me: string, progress: SaveFile, seen: number, page: string) => askAs<number | null>(me, 'store_save', { progress, seen, page })
export const claimUsername = (me: string, wanted: string, page: string) => askAs<Claimed>(me, 'claim_username', { wanted, page })
export const sharePage = (me: string, visible: boolean) => askAs<void>(me, 'share_page', { visible })
export const deleteAccount = (me: string) => askAs<void>(me, 'delete_account')

export const publicProfile = (who: string) => ask<string | null>('public_profile', { who })
export type ReportReason = 'name' | 'pretending' | 'other'
export const reportProfile = (who: string, why: ReportReason) => ask<void>('report_profile', { who, why })
