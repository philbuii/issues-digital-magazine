import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { lazy, Suspense, useMemo, useState } from 'react'
import { Button } from '~/components/ui/button'
import { buildLeaves } from '~/features/viewer3d/book-layout'
import { CLOSED_VIEW, type BookView } from '~/features/viewer3d/book-view'
import { EXAMPLE_COVER, EXAMPLE_SPREADS } from '~/features/viewer3d/example-magazine'
import {
  LOOK_GROUPS,
  LOOK_PRESETS,
  LOOK_SETTINGS,
  parseLook,
  sameLook,
  type LookKey,
  type MagazineLook,
} from '~/features/viewer3d/look'
import type { Magazine3DStage } from '~/features/viewer3d/magazine-3d'
import { isDesignEmpty, parseDesign } from '~/lib/design'
import { issuesQuery, magazineKeys, mySpreadsQuery, setIssueLook, type Issue } from '../api'

const Magazine3D = lazy(() => import('~/features/viewer3d/magazine-3d'))

/**
 * Paper, page turns and light of one open issue in the 3D reader, shared by all its
 * readers. Group magazines preview the look on an example issue, so nobody sees another
 * member's pages early; solo magazines use their own newest pages.
 */
export function LookEditor({
  issue,
  solo,
  userId,
}: {
  issue: Issue
  solo: boolean
  userId: string
}) {
  const queryClient = useQueryClient()
  const saved = useMemo(() => parseLook(issue.reader_look), [issue.reader_look])
  const [look, setLook] = useState<MagazineLook>(saved)
  const [view, setView] = useState<BookView>({ ...CLOSED_VIEW, flipped: 1 })
  const [stage, setStage] = useState<Magazine3DStage>('front')

  const issues = useQuery({ ...issuesQuery(issue.magazine_id), enabled: solo })
  // The newest published issue, as readers know it; a fresh draft is usually still empty.
  const latest = issues.data?.find((other) => other.status === 'published') ?? issues.data?.[0]
  const mine = useQuery({
    ...mySpreadsQuery(latest?.id ?? '', userId),
    enabled: solo && latest !== undefined,
  })
  const ownSpreads = useMemo(
    () => mine.data?.filter((spread) => !isDesignEmpty(spread.design)) ?? [],
    [mine.data],
  )
  const ownPages = solo && ownSpreads.length > 0
  const leaves = useMemo(() => {
    if (latest && ownSpreads.length > 0) {
      return buildLeaves(
        { key: `cover-${latest.id}`, design: parseDesign(latest.cover_design) },
        ownSpreads.map((spread) => ({ key: spread.id, design: spread.design })),
      )
    }
    return buildLeaves(EXAMPLE_COVER, EXAMPLE_SPREADS)
  }, [latest, ownSpreads])

  const save = useMutation({
    mutationFn: () => setIssueLook(issue.id, look),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: magazineKeys.issue(issue.id) }),
        queryClient.invalidateQueries({ queryKey: magazineKeys.issues(issue.magazine_id) }),
      ]),
  })

  const changed = !sameLook(look, saved)
  const set = (key: LookKey, value: number) => setLook((current) => ({ ...current, [key]: value }))

  return (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <div className="from-background to-muted relative h-[55vh] min-w-0 bg-radial-[at_50%_45%] md:h-auto md:flex-1">
        <Suspense fallback={null}>
          <Magazine3D
            leaves={leaves}
            view={view}
            onViewChange={setView}
            quality="full"
            stage={stage}
            look={look}
          />
        </Suspense>
        <div className="absolute top-3 left-3 flex gap-1">
          {(['front', 'table'] as const).map((option) => (
            <Button
              key={option}
              size="sm"
              variant={stage === option ? 'secondary' : 'ghost'}
              onClick={() => setStage(option)}
            >
              {option === 'front' ? 'Upright' : 'On a table'}
            </Button>
          ))}
        </div>
        <p className="text-muted-foreground absolute bottom-3 left-3 text-xs">
          {ownPages ? 'Preview with your newest pages' : 'Preview with an example issue'}
        </p>
      </div>

      <aside className="flex min-h-0 w-full shrink-0 flex-col border-t md:w-80 md:border-t-0 md:border-l">
        <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-5">
          <div className="flex flex-col gap-1">
            <h1 className="font-serif text-2xl tracking-tight">Reader look</h1>
            <p className="text-muted-foreground text-sm">
              {solo
                ? `How issue ${issue.number} looks when it is read.`
                : `How everyone reads issue ${issue.number}. Any member can change it.`}{' '}
              Other issues keep their own look.
            </p>
          </div>

          <section className="flex flex-col gap-2">
            <h2 className="text-xs font-semibold tracking-wide uppercase">Presets</h2>
            <div className="flex flex-wrap gap-2">
              {LOOK_PRESETS.map((preset) => (
                <Button
                  key={preset.name}
                  size="sm"
                  variant={sameLook(look, preset.look) ? 'secondary' : 'outline'}
                  onClick={() => setLook(preset.look)}
                >
                  {preset.name}
                </Button>
              ))}
            </div>
          </section>

          {LOOK_GROUPS.map((group) => (
            <section key={group.title} className="flex flex-col gap-3">
              <h2 className="text-xs font-semibold tracking-wide uppercase">{group.title}</h2>
              {group.keys.map((key) => {
                const setting = LOOK_SETTINGS[key]
                const id = `look-${key}`
                return (
                  <div key={key} className="flex flex-col gap-1">
                    <label htmlFor={id} className="flex justify-between text-sm">
                      <span>{setting.label}</span>
                      <span className="text-muted-foreground tabular-nums">
                        {Number(look[key].toFixed(2))}
                      </span>
                    </label>
                    <input
                      id={id}
                      type="range"
                      min={setting.min}
                      max={setting.max}
                      step={setting.step}
                      value={look[key]}
                      onChange={(event) => set(key, Number(event.target.value))}
                      className="accent-primary w-full"
                    />
                  </div>
                )
              })}
            </section>
          ))}
        </div>
        <div className="flex flex-col gap-2 border-t p-4">
          {save.error && <p className="text-destructive text-sm">{save.error.message}</p>}
          <div className="flex gap-2">
            <Button onClick={() => save.mutate()} disabled={!changed || save.isPending}>
              {save.isPending ? 'Saving…' : solo ? 'Save' : 'Save for everyone'}
            </Button>
            <Button variant="ghost" onClick={() => setLook(saved)} disabled={!changed}>
              Undo changes
            </Button>
          </div>
        </div>
      </aside>
    </div>
  )
}
