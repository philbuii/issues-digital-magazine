import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { Button } from '~/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import {
  confirmsDeletion,
  deleteAccount,
  downloadJson,
  exportFileName,
  exportMyData,
} from '~/features/account/api'
import { LegalLinks } from '~/features/legal/legal-links'

export const Route = createFileRoute('/_app/account')({
  head: () => ({ meta: [{ title: 'Account · Issues' }] }),
  component: AccountPage,
})

function AccountPage() {
  const { user } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [confirmation, setConfirmation] = useState('')
  const [keepPublished, setKeepPublished] = useState(false)

  const exportData = useMutation({
    mutationFn: exportMyData,
    onSuccess: (data) => downloadJson(data, exportFileName()),
  })
  const remove = useMutation({
    mutationFn: deleteAccount,
    onSuccess: async () => {
      queryClient.clear()
      await navigate({ to: '/' })
    },
  })

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-10 px-6 py-10">
      <div className="flex flex-col gap-2">
        <h1 className="font-serif text-3xl tracking-tight">Account</h1>
        <p className="text-muted-foreground text-sm">Signed in as {user.email}</p>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Password</h2>
        <div>
          <Button variant="outline" asChild>
            <Link to="/set-password">Change password</Link>
          </Button>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Your data</h2>
        <p className="text-muted-foreground text-sm">
          Download everything Issues stores about you as a JSON file: your account, profile,
          magazines, double pages (current designs) and a list of your uploads.
        </p>
        <div>
          <Button
            variant="outline"
            disabled={exportData.isPending}
            onClick={() => exportData.mutate()}
          >
            {exportData.isPending ? 'Preparing…' : 'Download my data'}
          </Button>
        </div>
        {exportData.error && (
          <p role="alert" className="text-destructive text-sm">
            {exportData.error.message}
          </p>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Delete account</h2>
        <p className="text-muted-foreground text-sm">
          This deletes your account, all your double pages (also in published issues, unless you
          choose to keep them without your name), your uploads, your comments and magazines only you
          belong to. Group magazines with other members pass to the member who joined first. This
          cannot be undone. See the{' '}
          <Link to="/privacy" className="underline">
            privacy policy
          </Link>{' '}
          for details.
        </p>
        <div>
          <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
            Delete account…
          </Button>
        </div>
      </section>

      <LegalLinks className="border-t pt-4" />

      <Dialog
        open={deleteOpen}
        onOpenChange={(open) => {
          setDeleteOpen(open)
          if (!open) {
            setConfirmation('')
            setKeepPublished(false)
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete your account?</DialogTitle>
            <DialogDescription>
              Everything listed on this page is deleted right away and cannot be restored. Download
              your data first if you want to keep a copy.
            </DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              if (confirmsDeletion(confirmation, user.email)) remove.mutate({ keepPublished })
            }}
          >
            <label className="mb-2 flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={keepPublished}
                onChange={(e) => setKeepPublished(e.target.checked)}
              />
              <span>
                Keep my pages in published issues, without my name
                <span className="text-muted-foreground block text-xs">
                  Your friends keep their magazines complete. Your pages, the images on them and
                  your comments stay, listed as &ldquo;Former member&rdquo;. Everything else is
                  deleted.
                </span>
              </span>
            </label>
            <Label htmlFor="confirm-delete">
              {user.email ? `Type ${user.email} to confirm` : 'Type DELETE to confirm'}
            </Label>
            <Input
              id="confirm-delete"
              autoComplete="off"
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
            />
            {remove.error && (
              <p role="alert" className="text-destructive text-sm">
                {remove.error.message}
              </p>
            )}
            <DialogFooter className="mt-2">
              <Button type="button" variant="outline" onClick={() => setDeleteOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={!confirmsDeletion(confirmation, user.email) || remove.isPending}
              >
                {remove.isPending ? 'Deleting…' : 'Delete account'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  )
}
