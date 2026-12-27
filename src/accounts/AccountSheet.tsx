import { useEffect, useId, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react'
import { BRAND } from '../brand'
import { Sheet } from '../components/Sheet'
import { Switch } from '../components/Switch'
import { readProfile } from '../game/useProfile'
import { readSaved } from '../game/saved'
import { copyText } from '../lib/share'
import type { AccountState } from './account'
import { isFine, isUsername, pageLink, suggestUsername, USERNAME_MAX } from './names'
import { messageOf, whyOf } from './problems'
import { account as store } from './useAccount'

type Step = 'email' | 'code' | 'name' | 'home'

interface Props {
  account: AccountState | null
  onVisit: (username: string) => void // open somebody's page
  onClose: () => void
}

// Signing in, choosing a username, and looking after your account: one sheet
// that moves from step to step.
export function AccountSheet({ account, onVisit, onClose }: Props) {
  const [step, setStep] = useState<Step>(!account || account.status === 'expired' ? 'email' : account.username ? 'home' : 'name')
  const [email, setEmail] = useState(account?.email ?? '')

  // Have the sign-in code ready by the time it's needed.
  useEffect(() => void import('./server').catch(() => {}), [])

  const title = { email: account ? 'Sign in again' : 'Sign in', code: 'Check your email', name: account?.username ? 'Change your username' : 'Pick a username', home: 'Your account' }[step]
  return (
    <Sheet title={<div className="text-[17px] font-semibold tracking-tight">{title}</div>} onClose={onClose}>
      {step === 'email' && (
        <EmailStep
          start={email}
          onSent={(to) => {
            setEmail(to)
            setStep('code')
          }}
        />
      )}
      {step === 'code' && (
        <CodeStep email={email} onBack={() => setStep('email')} onDone={() => setStep(store().state()?.username ? 'home' : 'name')} />
      )}
      {step === 'name' && <NameStep current={account?.username ?? null} onDone={() => setStep('home')} onSkip={account?.username ? () => setStep('home') : onClose} />}
      {step === 'home' && account && <Home account={account} onVisit={onVisit} onRename={() => setStep('name')} onGone={onClose} />}
    </Sheet>
  )
}

// Runs something that can fail, and keeps what to say about it.
function useTry() {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  async function attempt(what: () => Promise<unknown>, onDone?: () => void) {
    if (busy) return
    setBusy(true)
    setProblem('')
    try {
      await what()
      onDone?.()
    } catch (error) {
      setProblem(messageOf(error))
    } finally {
      setBusy(false)
    }
  }
  return { busy, problem, setProblem, attempt }
}

function EmailStep({ start, onSent }: { start: string; onSent: (email: string) => void }) {
  const [email, setEmail] = useState(start)
  const { busy, problem, attempt } = useTry()
  const to = email.trim()
  return (
    <Form onSubmit={() => void attempt(() => store().sendCode(to), () => onSent(to))}>
      <p className="text-[16px] leading-relaxed text-pretty text-soft">
        Your progress is saved to your account, so you can pick it up on any device. There&rsquo;s no password: we email you a code.
      </p>
      <Field label="Email" type="email" inputMode="email" autoComplete="email" enterKeyHint="send" required value={email} onChange={(e) => setEmail(e.target.value)} problem={problem} />
      <Main busy={busy} disabled={!/^\S+@\S+\.\S+$/.test(to)}>
        {busy ? 'Sending…' : 'Email me a code'}
      </Main>
      <p className="text-[13px] leading-relaxed text-muted">
        By signing in you agree to the <Page to="terms">terms</Page> and <Page to="privacy">privacy policy</Page>, and that you&rsquo;re 13 or older.
      </p>
    </Form>
  )
}

function CodeStep({ email, onBack, onDone }: { email: string; onBack: () => void; onDone: () => void }) {
  const [code, setCode] = useState('')
  const { busy, problem, attempt } = useTry()
  const [wait, setWait] = useState(60) // a new code can be sent once a minute
  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  return (
    <Form onSubmit={() => void attempt(() => store().enterCode(email, code), onDone)}>
      <p className="text-[16px] leading-relaxed text-soft">
        Enter the code we sent to <span className="font-medium break-all text-white">{email}</span>.
      </p>
      <Field
        label="Code"
        inputMode="numeric"
        autoComplete="one-time-code"
        enterKeyHint="go"
        autoFocus
        maxLength={10}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
        problem={problem}
        className="font-mono text-[22px] tracking-[0.2em]"
      />
      <Main busy={busy} disabled={code.length < 6}>
        {busy ? 'Signing in…' : 'Sign in'}
      </Main>
      <div className="-mx-2 flex flex-wrap justify-between">
        <Quiet onClick={onBack}>Use a different email</Quiet>
        <Quiet disabled={wait > 0 || busy} onClick={() => void attempt(() => store().sendCode(email), () => setWait(60))}>
          {wait > 0 ? `New code in ${wait}s` : 'Send a new code'}
        </Quiet>
      </div>
    </Form>
  )
}

function NameStep({ current, onDone, onSkip }: { current: string | null; onDone: () => void; onSkip: () => void }) {
  const [name, setName] = useState(() => current ?? suggestUsername(readProfile(readSaved('tradr:profile:v1'))?.name ?? ''))
  const { busy, problem, setProblem, attempt } = useTry()

  function submit() {
    if (!isUsername(name)) return setProblem('Use 3 to 20 letters, numbers or underscores, with at least one letter.')
    if (!isFine(name)) return setProblem('Pick a different name. Other people will see it.')
    void attempt(() => store().claimUsername(name), onDone)
  }

  return (
    <Form onSubmit={submit}>
      <p className="text-[16px] leading-relaxed text-pretty text-soft">
        {current
          ? 'Your page moves to the new name, and links with the old one stop working.'
          : 'You get a page with your name, your picture and how you’re doing. It stays up to date, so you can put the link anywhere.'}
      </p>
      <Field
        label="Username"
        before={`${BRAND.site.replace('https://', '')}/u/`}
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="done"
        maxLength={USERNAME_MAX}
        value={name}
        onChange={(e) => {
          setProblem('')
          setName(e.target.value.toLowerCase())
        }}
        problem={problem}
      />
      <Main busy={busy} disabled={!name || name === current}>
        {current ? 'Change it' : 'Make my page'}
      </Main>
      <div className="flex justify-center">
        <Quiet onClick={onSkip}>{current ? 'Keep the old one' : 'Not now'}</Quiet>
      </div>
    </Form>
  )
}

const STATUS = {
  saved: ['Saved', ''],
  saving: ['Saving…', ''],
  unreachable: ['Not saved yet', 'Your account can’t be reached right now. Your progress is safe on this device, and goes up as soon as you’re back online.'],
  outdated: ['Update needed', 'Your account was last saved by a newer version of Tradr. Update this one to keep saving. Your progress is safe on this device.'],
  expired: ['Signed out', ''],
} as const

function Home({ account, onVisit, onRename, onGone }: { account: AccountState; onVisit: (username: string) => void; onRename: () => void; onGone: () => void }) {
  const { username, shared, status } = account
  const { busy, problem, attempt } = useTry()
  const [asking, setAsking] = useState<'sign-out' | 'lose' | 'delete' | null>(null)
  const [copied, setCopied] = useState(false)
  const switchLabel = useId()
  const [saved, why] = STATUS[status]

  function signOut(anyway: boolean) {
    void attempt(
      () =>
        store()
          .signOut(anyway)
          .catch((error: unknown) => {
            if (whyOf(error) !== 'unsaved') throw error
            setAsking('lose')
            return 'stay'
          })
          .then((stay) => stay !== 'stay' && onGone()),
    )
  }

  if (asking) {
    const question = {
      'sign-out': { text: 'Your progress stays in your account. This device goes back to a fresh start.', button: 'Sign out', go: () => signOut(false) },
      lose: { text: 'Your latest progress hasn’t reached your account yet. If you sign out now, it’s gone.', button: 'Sign out anyway', go: () => signOut(true) },
      delete: { text: 'This deletes your account, your page and the saved copy of your progress. It can’t be undone. What’s on this device stays.', button: 'Delete my account', go: () => void attempt(() => store().deleteAccount(), onGone) },
    }[asking]
    return (
      <div className="flex flex-col gap-4">
        <h2 className="text-[21px] font-bold tracking-tight">{asking === 'delete' ? 'Delete your account?' : 'Sign out?'}</h2>
        <p className="text-[16px] leading-relaxed text-pretty text-soft">{question.text}</p>
        {problem && <Problem>{problem}</Problem>}
        <button type="button" onClick={question.go} disabled={busy} className="mt-1 h-14 w-full rounded-2xl border border-down/40 bg-down/10 text-[17px] font-semibold text-down transition-colors hover:bg-down/20 disabled:opacity-60">
          {busy ? 'One moment…' : question.button}
        </button>
        <div className="flex justify-center">
          <Quiet onClick={() => setAsking(null)} disabled={busy}>
            Cancel
          </Quiet>
        </div>
      </div>
    )
  }

  return (
    <div>
      {username ? (
        <>
          <div className="flex items-center gap-3 rounded-2xl border border-edge bg-base py-2 pr-2 pl-4">
            <button type="button" onClick={() => onVisit(username)} aria-label="See your page" className="min-w-0 flex-1 py-0.5 text-left">
              <span className="block truncate text-[13px] text-muted">{BRAND.site.replace('https://', '')}/u/</span>
              <span className="block truncate text-[17px] font-medium">{username}</span>
            </button>
            <button
              type="button"
              onClick={() => void copyText(pageLink(username)).then((result) => setCopied(result === 'copied'))}
              className="h-10 shrink-0 rounded-xl bg-neutral-800 px-4 text-[15px] font-medium transition-colors hover:bg-neutral-700"
            >
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="mt-2.5 text-[14px] leading-relaxed text-muted">Your page: your name, your picture and how you&rsquo;re doing. It updates as you play.</p>
          <div className="mt-3 divide-y divide-edge">
            <Row label={<span id={switchLabel}>Show my page to people with the link</span>}>
              <Switch on={shared} labelledBy={switchLabel} disabled={busy} onChange={(on) => void attempt(() => store().sharePage(on))} />
            </Row>
            <Row label="Username">
              <Quiet onClick={onRename}>Change</Quiet>
            </Row>
          </div>
        </>
      ) : (
        <Main onClick={onRename}>Get your own page to share</Main>
      )}
      {problem && <Problem>{problem}</Problem>}
      <div className={`divide-y divide-edge border-edge ${username ? 'border-t' : 'mt-3'}`}>
        <Row label="Signed in as">
          <span className="min-w-0 truncate text-muted">{account.email}</span>
        </Row>
        <Row label="Progress">
          <span className="text-muted">{saved}</span>
        </Row>
      </div>
      {why && <p className="mb-2 text-[14px] leading-relaxed text-amber">{why}</p>}
      <div className="border-t border-edge pt-2">
        <div className="-mx-2 flex justify-between">
          <Quiet onClick={() => setAsking('sign-out')}>Sign out</Quiet>
          <Quiet onClick={() => setAsking('delete')}>Delete account</Quiet>
        </div>
      </div>
    </div>
  )
}

// Pieces --------------------------------------------------------------------

function Form({ onSubmit, children }: { onSubmit: () => void; children: ReactNode }) {
  return (
    <form
      noValidate
      onSubmit={(event: FormEvent) => {
        event.preventDefault()
        onSubmit()
      }}
      className="flex flex-col gap-4"
    >
      {children}
    </form>
  )
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  before?: string // fixed text in front of what's typed
  problem?: string
}

function Field({ label, before, problem, className = 'text-[17px]', ...input }: FieldProps) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="text-[14px] text-muted">
        {label}
      </label>
      <div className={`mt-1.5 flex h-13 items-center rounded-2xl border bg-base px-4 focus-within:border-neutral-500 ${problem ? 'border-amber/60' : 'border-neutral-800'}`}>
        {before && <span className="shrink-0 text-[15px] text-dim">{before}</span>}
        <input id={id} {...input} aria-invalid={!!problem} aria-describedby={problem ? `${id}-problem` : undefined} className={`h-full min-w-0 flex-1 bg-transparent outline-none ${className}`} />
      </div>
      {problem && <Problem id={`${id}-problem`}>{problem}</Problem>}
    </div>
  )
}

function Problem({ id, children }: { id?: string; children: string }) {
  return (
    <p id={id} role="alert" className="mt-2 text-[14px] leading-relaxed text-amber">
      {children}
    </p>
  )
}

function Main({ busy, disabled, onClick, children }: { busy?: boolean; disabled?: boolean; onClick?: () => void; children: ReactNode }) {
  return (
    <button
      type={onClick ? 'button' : 'submit'}
      onClick={onClick}
      disabled={disabled || busy}
      className="h-14 w-full rounded-2xl bg-up text-[17px] font-semibold text-black transition-colors hover:bg-[#5fe6ab] disabled:opacity-50"
    >
      {children}
    </button>
  )
}

function Quiet({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="h-11 rounded-xl px-2 text-[15px] text-soft tabular-nums transition-colors hover:text-white disabled:text-dim">
      {children}
    </button>
  )
}

function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-13 items-center justify-between gap-5 py-1.5 text-[16px]">
      <span className="shrink-0">{label}</span>
      {children}
    </div>
  )
}

const Page = ({ to, children }: { to: 'terms' | 'privacy'; children: string }) => (
  <a href={`${BRAND.site}/${to}`} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-soft">
    {children}
  </a>
)
