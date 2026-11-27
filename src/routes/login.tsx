import { useState, type FormEvent } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { LegalLinks } from '~/features/legal/legal-links'
import { safeRedirectPath } from '~/lib/auth'
import { getSupabaseBrowserClient } from '~/lib/supabase/client'

type Mode = 'sign-in' | 'sign-up' | 'magic-link'

export const Route = createFileRoute('/login')({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { redirect?: string } =>
    typeof search.redirect === 'string' ? { redirect: search.redirect } : {},
  head: () => ({ meta: [{ title: 'Log in · Issues' }] }),
  component: LoginPage,
})

function LoginPage() {
  const { redirect } = Route.useSearch()
  const target = safeRedirectPath(redirect)
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const callbackUrl = () =>
    `${window.location.origin}/auth/callback?redirect=${encodeURIComponent(target)}`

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
      } else if (mode === 'sign-up') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { display_name: displayName.trim() },
            emailRedirectTo: callbackUrl(),
          },
        })
        if (error) throw error
        if (data.session) await navigate({ href: target })
        else setNotice('Almost done: open the link we just emailed you to confirm your account.')
      } else {
        // Email links are for existing accounts only. New people sign up, which asks for their name.
        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: callbackUrl(), shouldCreateUser: false },
        })
        if (error?.code === 'otp_disabled') {
          setMode('sign-up')
          setNotice('There is no account for this email yet. Sign up to create one.')
          return
        }
        if (error) throw error
        setNotice('Check your email for a sign-in link.')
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
      options: { redirectTo: callbackUrl() },
    })
    if (error) setError(error.message)
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 px-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-serif text-4xl tracking-tight">Issues</h1>
        <p className="text-muted-foreground text-sm">
          {mode === 'sign-up' ? 'Create your account.' : 'Log in to your magazines.'}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-1 rounded-md border p-1 text-sm" role="tablist">
        {(
          [
            ['sign-in', 'Log in'],
            ['sign-up', 'Sign up'],
            ['magic-link', 'Email link'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={mode === value}
            onClick={() => setMode(value)}
            className="aria-selected:bg-secondary rounded-sm px-2 py-1.5 aria-selected:font-medium"
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        {mode === 'sign-up' && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="display-name">Name</Label>
            <Input
              id="display-name"
              required
              maxLength={60}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              autoComplete="name"
            />
          </div>
        )}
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
        {mode !== 'magic-link' && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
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
          {mode === 'sign-in' ? 'Log in' : mode === 'sign-up' ? 'Create account' : 'Send link'}
        </Button>
      </form>

      <div className="flex flex-col gap-2">
        <Button variant="outline" onClick={() => void signInWith('google')}>
          Continue with Google
        </Button>
        <Button variant="outline" onClick={() => void signInWith('apple')}>
          Continue with Apple
        </Button>
      </div>

      <p className="text-muted-foreground text-xs">
        {mode === 'sign-up'
          ? 'By creating an account you confirm that you have read our '
          : 'We process your data as described in our '}
        <Link to="/privacy" className="hover:text-foreground underline">
          privacy policy
        </Link>
        . Issues only uses the cookies needed to keep you signed in, no tracking.
      </p>
      <LegalLinks />
    </main>
  )
}
