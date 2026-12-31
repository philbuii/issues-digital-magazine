import { Link } from '@tanstack/react-router'
import { Printer } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Button } from '~/components/ui/button'
import { assetUrl, type Design } from '~/lib/design'
import {
  BLEED_MM,
  PRINT_PAGE_MM,
  blankPageCount,
  printPages,
  type PrintSpread,
} from '../print-layout'
import {
  PRINT_PAGE_CSS,
  preloadImages,
  renderIssueForPrint,
  type RenderedIssue,
} from '../render-print'

type Progress =
  | { state: 'rendering'; done: number; total: number }
  | { state: 'loading-images' }
  | { state: 'ready'; issue: RenderedIssue }
  | { state: 'error'; message: string }

/** Trim line position, as a share of the printed page (for the on-screen guide). */
const TRIM_X = `${(BLEED_MM / PRINT_PAGE_MM.width) * 100}%`
const TRIM_Y = `${(BLEED_MM / PRINT_PAGE_MM.height) * 100}%`

/**
 * The issue as print pages: single A4 pages with 3 mm bleed, vector text and the
 * full-resolution images. "Save as PDF" in the browser's print dialog turns it into
 * the PDF for the print shop.
 */
export function PrintView({
  title,
  backTo,
  cover,
  spreads,
  spreadTitles,
}: {
  title: string
  backTo: { issueId: string }
  cover: Design
  spreads: readonly PrintSpread[]
  spreadTitles: ReadonlyMap<string, string>
}) {
  const pages = useMemo(
    () => printPages({ key: 'cover', design: cover }, spreads),
    [cover, spreads],
  )
  const [progress, setProgress] = useState<Progress>({ state: 'rendering', done: 0, total: 0 })

  useEffect(() => {
    let cancelled = false
    async function run() {
      try {
        const issue = await renderIssueForPrint(pages, (done, total) => {
          if (!cancelled) setProgress({ state: 'rendering', done, total })
        })
        if (cancelled) return
        setProgress({ state: 'loading-images' })
        await preloadImages(issue.assetIds.map((id) => assetUrl(id, 'original')))
        if (!cancelled) setProgress({ state: 'ready', issue })
      } catch (error) {
        if (!cancelled) {
          setProgress({
            state: 'error',
            message: error instanceof Error ? error.message : 'Could not prepare the pages.',
          })
        }
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [pages])

  // The browser suggests the document title as the PDF's file name.
  useEffect(() => {
    const previous = document.title
    document.title = title
    return () => {
      document.title = previous
    }
  }, [title])

  const [fontsReady, setFontsReady] = useState(false)
  useEffect(() => {
    if (progress.state !== 'ready') return
    let cancelled = false
    // The page SVGs are in the document now; wait for every font face they use.
    void document.fonts.ready.then(() => {
      if (!cancelled) setFontsReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [progress.state])

  const ready = progress.state === 'ready' && fontsReady
  const blanks = blankPageCount(pages)

  return (
    <div className="flex flex-col gap-6 p-6 print:block print:p-0">
      <style>{PRINT_PAGE_CSS}</style>
      <div className="flex max-w-2xl flex-col gap-3 print:hidden">
        <Link
          to="/read/$issueId"
          params={backTo}
          className="text-muted-foreground hover:text-foreground text-sm"
        >
          ← Back to the issue
        </Link>
        <h1 className="font-serif text-2xl tracking-tight">Print PDF: {title}</h1>
        <p className="text-sm">
          {pages.length} pages, A4 ({PRINT_PAGE_MM.width} × {PRINT_PAGE_MM.height} mm with{' '}
          {BLEED_MM} mm bleed on every side), text as vector text with embedded fonts, images in
          their original resolution. That is the format print shops like WIRmachenDRUCK or
          Flyeralarm ask for (single pages, saddle stitching).
        </p>
        {blanks > 0 && (
          <p className="text-muted-foreground text-sm">
            A stapled magazine needs a multiple of four pages, so {blanks} blank pages were added
            before the back cover.
          </p>
        )}
        <p className="text-muted-foreground text-sm">
          Click “Save as PDF” and choose <strong>Save as PDF</strong> as the destination in the
          print dialog. Works best in Chrome or Edge.
        </p>
        <ProgressLine progress={progress} fontsReady={fontsReady} />
        {progress.state === 'ready' && progress.issue.warnings.length > 0 && (
          <div className="rounded-md border p-3 text-sm">
            <p className="font-medium">Possible white edges</p>
            <p className="text-muted-foreground">
              These pages have pictures or shapes that end exactly at the paper edge. Print shops
              cut with a little tolerance, so let them run {BLEED_MM} mm past the edge to be safe:
            </p>
            <ul className="mt-1 list-disc pl-5">
              {progress.issue.warnings.map((warning) => (
                <li key={warning.spreadKey}>
                  {spreadTitles.get(warning.spreadKey) ?? 'Page'} ({warning.objects}{' '}
                  {warning.objects === 1 ? 'object' : 'objects'})
                </li>
              ))}
            </ul>
          </div>
        )}
        <div>
          <Button onClick={() => window.print()} disabled={!ready}>
            <Printer /> Save as PDF
          </Button>
        </div>
      </div>

      {progress.state === 'ready' && (
        <div className="flex flex-wrap gap-4 print:block">
          {progress.issue.pages.map((page, index) => (
            <section
              key={index}
              aria-label={`Page ${index + 1}`}
              className="relative aspect-[216/303] w-56 overflow-hidden shadow-sm print:h-[303mm] print:w-[216mm] print:break-after-page print:shadow-none"
              style={{ backgroundColor: page.background, printColorAdjust: 'exact' }}
            >
              {page.svg && (
                <div
                  className="absolute inset-0 [&>svg]:block [&>svg]:h-full [&>svg]:w-full"
                  dangerouslySetInnerHTML={{ __html: page.svg }}
                />
              )}
              {/* Trim line, on screen only: everything outside it is cut off. */}
              <div
                className="border-muted-foreground/60 pointer-events-none absolute border border-dashed print:hidden"
                style={{ left: TRIM_X, right: TRIM_X, top: TRIM_Y, bottom: TRIM_Y }}
              />
              <span className="bg-background/80 absolute bottom-1 left-1 rounded-sm px-1 text-xs print:hidden">
                {index + 1}
              </span>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}

function ProgressLine({ progress, fontsReady }: { progress: Progress; fontsReady: boolean }) {
  const text = (() => {
    switch (progress.state) {
      case 'rendering':
        return `Preparing pages… ${progress.done} of ${progress.total || '…'}`
      case 'loading-images':
        return 'Loading the full-resolution images…'
      case 'ready':
        return fontsReady ? 'Ready to save.' : 'Loading fonts…'
      case 'error':
        return progress.message
    }
  })()
  return (
    <p
      className={
        progress.state === 'error' ? 'text-destructive text-sm' : 'text-muted-foreground text-sm'
      }
      role="status"
    >
      {text}
    </p>
  )
}
