import { useState } from 'react'
import { saveSpreadTitle } from '../api'

/** Title of the double page, shown in the table of contents. Saves when you leave the field. */
export function SpreadTitleField({ spreadId, initial }: { spreadId: string; initial: string }) {
  const [saved, setSaved] = useState(initial)
  const [value, setValue] = useState(initial)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    const title = value.trim()
    if (title === saved) return
    try {
      await saveSpreadTitle(spreadId, title)
      setSaved(title)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the title.')
    }
  }

  return (
    <label className="flex min-w-0 items-center gap-2">
      <span className="sr-only">Title of this double page</span>
      <input
        value={value}
        maxLength={120}
        placeholder="Untitled double page"
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => void save()}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
        aria-invalid={error !== null}
        title={error ?? 'Shown in the table of contents'}
        className="hover:border-input focus-visible:border-input focus-visible:ring-ring/50 aria-invalid:border-destructive h-7 w-64 min-w-0 rounded-md border border-transparent bg-transparent px-2 font-medium outline-none focus-visible:ring-2"
      />
    </label>
  )
}
