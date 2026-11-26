import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/')({
  component: Home,
})

function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-4 px-6">
      <h1 className="font-serif text-6xl tracking-tight">Issues</h1>
      <p className="text-lg text-stone-600">
        Make a magazine with your friends. Everyone designs their own double page, and each month
        the finished issue opens as a 3D magazine.
      </p>
      <p className="text-sm text-stone-400">Coming soon.</p>
    </main>
  )
}
