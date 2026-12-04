/** Scale (w,h) down so the longer side is at most maxSide; never scales up. */
export function fitSize(w: number, h: number, maxSide = 1600): { w: number; h: number } {
  const longest = Math.max(w, h)
  if (longest <= maxSide) return { w, h }
  const k = maxSide / longest
  return { w: Math.round(w * k), h: Math.round(h * k) }
}

/** Downscale a photo to JPEG (longer side max 1600 px). Browser only (needs canvas). */
export async function resizeImage(file: Blob, maxSide = 1600): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const { w, h } = fitSize(bmp.width, bmp.height, maxSide)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, w, h)
  bmp.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('resize-failed'))), 'image/jpeg', 0.85),
  )
}
