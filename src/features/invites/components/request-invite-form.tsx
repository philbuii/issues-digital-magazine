import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { Textarea } from '~/components/ui/textarea'
import { INVITE_REQUEST_LIMITS } from '../rules'
import { submitInviteRequest } from '../server'

/** The landing page form: ask for an invite. */
export function RequestInviteForm() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const request = useMutation({
    mutationFn: () => submitInviteRequest({ data: { name, email, message } }),
  })

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    request.mutate()
  }

  if (request.isSuccess) {
    return (
      <p className="text-sm" role="status">
        Thanks, {name.trim()}! Your request is in. If it’s approved, you’ll get an email with your
        invite link.
      </p>
    )
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="request-name">Name</Label>
          <Input
            id="request-name"
            required
            maxLength={INVITE_REQUEST_LIMITS.name}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="request-email">Email</Label>
          <Input
            id="request-email"
            type="email"
            required
            maxLength={INVITE_REQUEST_LIMITS.email}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="request-message">How do you know us? (optional)</Label>
        <Textarea
          id="request-message"
          rows={2}
          maxLength={INVITE_REQUEST_LIMITS.message}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </div>
      {request.error && (
        <p role="alert" className="text-destructive text-sm">
          {request.error.message}
        </p>
      )}
      <div>
        <Button type="submit" disabled={request.isPending}>
          {request.isPending ? 'Sending…' : 'Request an invite'}
        </Button>
      </div>
      <p className="text-muted-foreground text-xs">
        We only use your name and email to answer your request, and delete them once it’s answered.
      </p>
    </form>
  )
}
