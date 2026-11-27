import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { LegalLinks } from './legal-links'
import { hasPlaceholders } from './operator'

/** Layout for the Impressum and the privacy policy (German, like the law they follow). */
export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main
      lang="de"
      className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-6 py-12 text-sm leading-relaxed [&_a]:underline [&_h2]:mt-4 [&_h2]:text-base [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc"
    >
      <Link to="/" className="font-serif text-xl tracking-tight no-underline">
        Issues
      </Link>
      <h1 className="font-serif text-3xl tracking-tight">{title}</h1>
      {hasPlaceholders() && (
        <p role="note" className="border-destructive text-destructive rounded-md border p-3">
          Die Angaben in eckigen Klammern sind noch Platzhalter und werden vor dem Start ersetzt.
        </p>
      )}
      {children}
      <LegalLinks className="mt-6 border-t pt-4" />
    </main>
  )
}
