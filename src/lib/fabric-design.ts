import { FabricObject, cache, type StaticCanvas } from 'fabric'
import { parseDesign, withAssetSources, withoutAssetSources, type Design } from '~/lib/design'
import { loadDesignFonts } from '~/lib/fonts'

/**
 * Bridge between stored designs and Fabric.js canvases, shared by the editor and the
 * 3D viewer (which renders designs into page textures). Browser-only.
 */

// Custom properties saved with every object. `assetId` links images to uploads; `look`
// holds an image's filter settings for the editor (the filters themselves are saved too).
for (const property of ['assetId', 'look']) {
  if (!FabricObject.customProperties.includes(property)) {
    FabricObject.customProperties = [...FabricObject.customProperties, property]
  }
}

/** Loads a stored design into a canvas (fonts first, so text measures correctly). */
export async function loadDesignInto(
  canvas: StaticCanvas,
  design: Design,
  signal?: AbortSignal,
): Promise<void> {
  await loadDesignFonts(design)
  signal?.throwIfAborted()
  cache.clearFontCache()
  await canvas.loadFromJSON(withAssetSources(design), undefined, { signal })
  signal?.throwIfAborted()
  canvas.backgroundColor = design.background ?? '#ffffff'
  canvas.renderAll()
}

/** The canvas as a design ready to store: images keep only their asset id. */
export function designFromCanvas(canvas: StaticCanvas): Design {
  const json: unknown = canvas.toObject()
  return withoutAssetSources(parseDesign(json))
}
