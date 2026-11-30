import { useMutation } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { getSupabaseBrowserClient } from '~/lib/supabase/client'

/**
 * Choose a new password. The reset email logs the user in and lands here; signed-in users
 * also reach it from their account page.
 */
export const Route = createFileRoute('/_app/set-password')({
  head: () => ({ meta: [{ title: 'New password · Issues' }] }),
  component: SetPasswordPage,
})

function SetPasswordPage() {
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [mismatch, setMismatch] = useState(false)
  const save = useMutation({
    mutationFn: async () => {
      const { error } = await getSupabaseBrowserClient().auth.updateUser({ password })
      if (error) throw new Error(error.message)
    },
  })

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    setMismatch(password !== repeat)
    if (password === repeat) save.mutate()
  }

  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-6 px-6 py-16">
      <h1 className="font-serif text-3xl tracking-tight">Choose a new password</h1>
      {save.isSuccess ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm" role="status">
            Your password is changed. Use it the next time you log in.
          </p>
          <Button asChild>
            <Link to="/magazines">Open your magazines</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="new-password">New password</Label>
            <Input
              id="new-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="repeat-password">Repeat it</Label>
            <Input
              id="repeat-password"
              type="password"
              required
              minLength={8}
              value={repeat}
              onChange={(e) => setRepeat(e.target.value)}
              autoComplete="new-password"
            />
          </div>
          {(mismatch || save.error) && (
            <p role="alert" className="text-destructive text-sm">
              {mismatch ? 'The two passwords don’t match.' : save.error?.message}
            </p>
          )}
          <Button type="submit" disabled={save.isPending}>
            Save password
          </Button>
        </form>
      )}
    </main>
  )
}
