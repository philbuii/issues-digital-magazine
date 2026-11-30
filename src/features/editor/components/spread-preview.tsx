import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { parseDesign, type Design } from '~/lib/design'
import { buildLeaves } from '~/features/viewer3d/book-layout'
import type { BookView } from '~/features/viewer3d/book-view'
import { useEditorStore } from '../store'

const Magazine3D = lazy(() => import('~/features/viewer3d/magazine-3d'))

const PREVIEW_DELAY_MS = 800

/** Live 3D preview of the page being edited (lower quality than the reader). */
export function SpreadPreview({ kind }: { kind: 'spread' | 'cover' }) {
  const revision = useEditorStore((s) => s.revision)
  const [shown, setShown] = useState<{ revision: number; design: Design } | null>(null)
  const [view, setView] = useState<BookView>({ flipped: kind === 'cover' ? 0 : 1, side: 'left' })

  useEffect(() => {
    const timer = setTimeout(() => {
      const snapshot = useEditorStore.getState().history.present
      if (snapshot) setShown({ revision, design: parseDesign(JSON.parse(snapshot)) })
    }, PREVIEW_DELAY_MS)
    return () => clearTimeout(timer)
  }, [revision])

  const leaves = useMemo(() => {
    if (!shown) return []
    const page = { key: `preview-${shown.revision}`, design: shown.design }
    return kind === 'cover' ? buildLeaves(page, []) : buildLeaves(null, [page])
  }, [shown, kind])

  return (
    <section className="flex flex-col gap-2 border-t p-3">
      <h3 className="text-xs font-semibold tracking-wide uppercase">3D preview</h3>
      <div className="bg-muted aspect-[4/3] w-full overflow-hidden rounded-md">
        {leaves.length > 0 && (
          <Suspense fallback={null}>
            <Magazine3D leaves={leaves} view={view} onViewChange={setView} quality="preview" />
          </Suspense>
        )}
      </div>
      <p className="text-muted-foreground text-xs">Click or drag to turn the page.</p>
    </section>
  )
}
