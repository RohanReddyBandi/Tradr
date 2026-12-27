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

async function ask<T>(name: string, values: Record<string, unknown> = {}): Promise<T> {
  const { data, error, status } = await supabase.rpc(name, values)
  if (!error) return data as T
  if (status === 0 || status >= 500) throw new AccountProblem('unreachable')
  // Not allowed in any more, or the account has been deleted from another device.
  if (status === 401 || error.code === '42501' || error.code === '23503') throw new AccountProblem('expired')
  throw new AccountProblem('failed')
}

async function askAsYou<T>(name: string, values?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.auth.getSession()
  if (!data.session) throw new AccountProblem(error && isAuthRetryableFetchError(error) ? 'unreachable' : 'expired')
  return ask<T>(name, values)
}

export interface Loaded {
  rev: number | null
  data: unknown
  username: string | null
  shared: boolean | null
}

export const load = async (seen: number) => (await askAsYou<Loaded[]>('load_save', { seen }))[0]
export const store = (progress: SaveFile, seen: number, page: string) => askAsYou<number | null>('store_save', { progress, seen, page })
export const claimUsername = (wanted: string, page: string) => askAsYou<'ok' | 'taken' | 'not allowed'>('claim_username', { wanted, page })
export const sharePage = (visible: boolean) => askAsYou<void>('share_page', { visible })
export const deleteAccount = () => askAsYou<void>('delete_account')

export const publicProfile = (who: string) => ask<string | null>('public_profile', { who })
export type ReportReason = 'name' | 'pretending' | 'other'
export const reportProfile = (who: string, why: ReportReason) => ask<void>('report_profile', { who, why })
