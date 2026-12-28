import { useQuery } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { inviteValidQuery } from '~/features/invites/api'
import { SignUpForm } from '~/features/invites/components/sign-up-form'
import { joinCodeFromRedirect } from '~/features/invites/rules'
import { LegalLinks } from '~/features/legal/legal-links'
import { safeRedirectPath } from '~/lib/auth'
import { getSupabaseBrowserClient } from '~/lib/supabase/client'

type Mode = 'sign-in' | 'magic-link' | 'reset' | 'sign-up'

/** Set by /auth/confirm when an email link no longer works. */
type ExpiredLink = 'link' | 'reset'

const EXPIRED_LINK_MESSAGES: Record<ExpiredLink, string> = {
  link: 'This link has expired or was already used. Log in or request a new one.',
  reset: 'This reset link has expired or was already used. Request a new one below.',
}

/**
 * Social sign-in buttons. Off during the friends-only phase: new accounts need an invite,
 * and Google/Apple would add a third party to the privacy policy. To bring one back, add
 * it here (and enable the provider in Supabase).
 */
const SOCIAL_PROVIDERS: readonly { id: 'google' | 'apple'; label: string }[] = []

export const Route = createFileRoute('/login')({
  ssr: false,
  validateSearch: (
    search: Record<string, unknown>,
  ): { redirect?: string; expired?: ExpiredLink } => ({
    ...(typeof search.redirect === 'string' ? { redirect: search.redirect } : {}),
    ...(search.expired === 'link' || search.expired === 'reset' ? { expired: search.expired } : {}),
  }),
  head: () => ({ meta: [{ title: 'Log in · Issues' }] }),
  component: LoginPage,
})

function LoginPage() {
  const { redirect, expired } = Route.useSearch()
  const target = safeRedirectPath(redirect)
  const navigate = useNavigate()
  // On the way to a magazine invite (/join/<code>), that code may also create an account.
  const joinCode = joinCodeFromRedirect(target)
  const joinInvite = useQuery({
    ...inviteValidQuery(joinCode ?? ''),
    enabled: joinCode !== undefined,
  })
  const canSignUp = joinCode !== undefined && joinInvite.data === true

  const [mode, setMode] = useState<Mode>(expired === 'reset' ? 'reset' : 'sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(expired ? EXPIRED_LINK_MESSAGES[expired] : null)
  const [notice, setNotice] = useState<string | null>(null)

  const callbackUrl = (to: string) =>
    `${window.location.origin}/auth/callback?redirect=${encodeURIComponent(to)}`

  function switchMode(next: Mode) {
    setMode(next)
    setError(null)
    setNotice(null)
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    const supabase = getSupabaseBrowserClient()
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      if (mode === 'sign-in') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        await navigate({ href: target })
      } else if (mode === 'magic-link') {
        // Email links are for existing accounts only. New accounts need an invite.
        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: callbackUrl(target), shouldCreateUser: false },
        })
        if (error?.code === 'otp_disabled') {
          setError('There is no account for this email. Issues is invite-only for now.')
          return
        }
        if (error) throw error
        setNotice('Check your email for a sign-in link.')
      } else if (mode === 'reset') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: callbackUrl('/set-password'),
        })
        if (error) throw error
        // Same message whether or not the account exists, so nobody can probe for emails.
        setNotice(
          'If there is an account for this email, we just sent a link to reset the password.',
        )
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  async function signInWith(provider: 'google' | 'apple') {
    setError(null)
    const { error } = await getSupabaseBrowserClient().auth.signInWithOAuth({
      provider,
      options: { redirectTo: callbackUrl(target) },
    })
    if (error) setError(error.message)
  }

  const tabs: [Mode, string][] = [
    ['sign-in', 'Log in'],
    ...(canSignUp ? [['sign-up', 'Sign up'] satisfies [Mode, string]] : []),
    ['magic-link', 'Email link'],
  ]

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 px-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-serif text-4xl tracking-tight">Issues</h1>
        <p className="text-muted-foreground text-sm">
          {mode === 'sign-up'
            ? 'Create your account to join the magazine.'
            : mode === 'reset'
              ? 'Forgot your password? We’ll email you a link to choose a new one.'
              : 'Log in to your magazines.'}
        </p>
      </div>

      {mode !== 'reset' && (
        <div
          className={`grid gap-1 rounded-md border p-1 text-sm ${tabs.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}
          role="tablist"
        >
          {tabs.map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={mode === value}
              onClick={() => switchMode(value)}
              className="aria-selected:bg-secondary rounded-sm px-2 py-1.5 aria-selected:font-medium"
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {mode === 'sign-up' && joinCode ? (
        <SignUpForm
          inviteCode={joinCode}
          redirectTo={target}
          onSignedIn={() => navigate({ href: target })}
        />
      ) : (
        <form onSubmit={(e) => void onSubmit(e)} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </div>
          {mode === 'sign-in' && (
            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between">
                <Label htmlFor="password">Password</Label>
                <button
                  type="button"
                  onClick={() => switchMode('reset')}
                  className="text-muted-foreground hover:text-foreground text-xs underline"
                >
                  Forgot password?
                </button>
              </div>
              <Input
                id="password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>
          )}
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}
          {notice && <p className="text-muted-foreground text-sm">{notice}</p>}
          <Button type="submit" disabled={busy}>
            {mode === 'sign-in' ? 'Log in' : mode === 'reset' ? 'Send reset link' : 'Send link'}
          </Button>
          {mode === 'reset' && (
            <button
              type="button"
              onClick={() => switchMode('sign-in')}
              className="text-muted-foreground hover:text-foreground text-sm underline"
            >
              Back to log in
            </button>
          )}
        </form>
      )}

      {SOCIAL_PROVIDERS.length > 0 && mode !== 'reset' && (
        <div className="flex flex-col gap-2">
          {SOCIAL_PROVIDERS.map((provider) => (
            <Button
              key={provider.id}
              variant="outline"
              onClick={() => void signInWith(provider.id)}
            >
              Continue with {provider.label}
            </Button>
          ))}
        </div>
      )}

      {mode !== 'sign-up' && (
        <p className="text-muted-foreground text-sm">
          No account yet? Issues is invite-only for now. Ask a friend for an invite link, or{' '}
          <Link to="/request-invite" className="hover:text-foreground underline">
            request an invite
          </Link>
          .
        </p>
      )}
      <p className="text-muted-foreground text-xs">
        We process your data as described in our{' '}
        <Link to="/privacy" className="hover:text-foreground underline">
          privacy policy
        </Link>
        . Issues only uses the cookies needed to keep you signed in, no tracking.
      </p>
      <LegalLinks />
    </main>
  )
}
