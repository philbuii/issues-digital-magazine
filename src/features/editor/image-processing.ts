/** Longest side of the WebP version used in the editor and 3D view. */
export const EDITOR_IMAGE_MAX_PX = 2560

/** Scales (width, height) down to fit within `max` on the longest side. */
export function fitWithin(width: number, height: number, max: number) {
  const scale = Math.min(1, max / Math.max(width, height))
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

/**
 * Makes the compressed WebP "editor" version of an uploaded image in the browser
 * (Workers can't resize images on the free plan). The original is uploaded as is.
 */
export async function makeEditorVariant(file: File) {
  const bitmap = await createImageBitmap(file)
  const size = fitWithin(bitmap.width, bitmap.height, EDITOR_IMAGE_MAX_PX)
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is not available')
  context.drawImage(bitmap, 0, 0, size.width, size.height)
  const natural = { width: bitmap.width, height: bitmap.height }
  bitmap.close()
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/webp', 0.85),
  )
  if (!blob || blob.type !== 'image/webp') {
    throw new Error('Your browser could not convert this image. Please try another one.')
  }
  return { blob, natural }
}
