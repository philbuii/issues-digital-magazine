import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { LegalLinks } from './legal-links'
import { hasPlaceholders } from './operator'

type Lang = 'en' | 'de'

const PLACEHOLDER_NOTE: Record<Lang, string> = {
  en: 'The details in square brackets are still placeholders and will be filled in before launch.',
  de: 'Die Angaben in eckigen Klammern sind noch Platzhalter und werden vor dem Start ersetzt.',
}

/**
 * Layout for the legal notice and the privacy policy. Each exists in English (like the
 * rest of the app) and in German (German law); `translation` links to the other one.
 */
export function LegalPage({
  title,
  lang,
  translation,
  children,
}: {
  title: string
  lang: Lang
  translation: ReactNode
  children: ReactNode
}) {
  return (
    <main
      lang={lang}
      className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-6 py-12 text-sm leading-relaxed [&_a]:underline [&_h2]:mt-4 [&_h2]:text-base [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc"
    >
      <div className="flex items-baseline justify-between">
        <Link to="/" className="font-serif text-xl tracking-tight">
          Issues
        </Link>
        <span className="text-muted-foreground text-xs">{translation}</span>
      </div>
      <h1 className="font-serif text-3xl tracking-tight">{title}</h1>
      {hasPlaceholders() && (
        <p role="note" className="border-destructive text-destructive rounded-md border p-3">
          {PLACEHOLDER_NOTE[lang]}
        </p>
      )}
      {children}
      <LegalLinks className="mt-6 border-t pt-4" />
    </main>
  )
}
