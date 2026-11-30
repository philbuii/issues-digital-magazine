import { Link } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { getSupabaseBrowserClient } from '~/lib/supabase/client'

/**
 * Create an account with an invite code. The code goes along in the user metadata; the
 * "Before User Created" hook in Supabase refuses the sign-up without a valid one.
 */
export function SignUpForm({
  inviteCode,
  redirectTo,
  onSignedIn,
}: {
  inviteCode: string
  /** In-app path to land on after confirming the email. */
  redirectTo: string
  /** Called when Supabase signs the user in straight away (email confirmation off). */
  onSignedIn: () => Promise<void> | void
}) {
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const { data, error } = await getSupabaseBrowserClient().auth.signUp({
        email,
        password,
        options: {
          data: { display_name: displayName.trim(), invite_code: inviteCode },
          emailRedirectTo: `${window.location.origin}/auth/callback?redirect=${encodeURIComponent(redirectTo)}`,
        },
      })
      if (error) throw error
      if (data.session) await onSignedIn()
      else setSent(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  if (sent) {
    return (
      <p className="text-sm" role="status">
        Almost done: open the link we just emailed to {email} to confirm your account.
      </p>
    )
  }

  return (
    <form onSubmit={(e) => void onSubmit(e)} className="flex flex-col gap-4">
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
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
        />
      </div>
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      <Button type="submit" disabled={busy}>
        Create account
      </Button>
      <p className="text-muted-foreground text-xs">
        By creating an account you confirm that you have read our{' '}
        <Link to="/privacy" className="hover:text-foreground underline">
          privacy policy
        </Link>
        . Issues only uses the cookies needed to keep you signed in, no tracking.
      </p>
    </form>
  )
}
