/**
 * A spread or cover design: the Fabric.js canvas JSON. Images reference uploaded
 * assets by `assetId` (their `src` is rebuilt from it on load), never embedded data.
 */
export interface DesignObject {
  type: string
  assetId?: string
  objects?: DesignObject[]
  [key: string]: unknown
}

export interface Design {
  version?: string
  background?: string
  objects: DesignObject[]
}

export const EMPTY_DESIGN: Design = { objects: [], background: '#ffffff' }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Reads a design from the database, falling back to an empty page for bad data. */
export function parseDesign(value: unknown): Design {
  if (!isRecord(value) || !Array.isArray(value.objects)) return { ...EMPTY_DESIGN }
  const objects = value.objects.filter(
    (o): o is DesignObject => isRecord(o) && typeof o.type === 'string',
  )
  return {
    ...value,
    objects,
    background: typeof value.background === 'string' ? value.background : '#ffffff',
  }
}

export function isDesignEmpty(design: Design): boolean {
  return design.objects.length === 0
}

/** All asset ids used in a design, including inside groups. */
export function designAssetIds(design: Design): string[] {
  const ids = new Set<string>()
  const visit = (objects: readonly DesignObject[]) => {
    for (const object of objects) {
      if (typeof object.assetId === 'string') ids.add(object.assetId)
      if (Array.isArray(object.objects)) visit(object.objects)
    }
  }
  visit(design.objects)
  return [...ids]
}

export type AssetVariant = 'original' | 'editor'

/** URL the app serves an uploaded image from (checked against RLS on the server). */
export function assetUrl(assetId: string, variant: AssetVariant = 'editor'): string {
  return `/api/assets/${encodeURIComponent(assetId)}/${variant}`
}

/** Points every image's `src` at the asset route, so stored URLs never go stale. */
export function withAssetSources(design: Design): Design {
  const fix = (objects: readonly DesignObject[]): DesignObject[] =>
    objects.map((object) => {
      const next: DesignObject = { ...object }
      if (typeof object.assetId === 'string') next.src = assetUrl(object.assetId)
      if (Array.isArray(object.objects)) next.objects = fix(object.objects)
      return next
    })
  return { ...design, objects: fix(design.objects) }
}

/** Removes `src` from asset images before saving: the asset id is the reference. */
export function withoutAssetSources(design: Design): Design {
  const strip = (objects: readonly DesignObject[]): DesignObject[] =>
    objects.map((object) => {
      const next: DesignObject = { ...object }
      if (typeof object.assetId === 'string') delete next.src
      if (Array.isArray(object.objects)) next.objects = strip(object.objects)
      return next
    })
  return { ...design, objects: strip(design.objects) }
}
