// Ist das Foto zu dunkel oder unscharf? (vor dem Scan, ohne KI)
// Helligkeit = Mittelwert der Luminanz, Schärfe = Varianz des Laplace-Filters auf 160 px Kantenlänge.

export interface Qualitaet { hell: number; schaerfe: number; problem?: 'dunkel' | 'unscharf' }

export const DUNKEL = 38 // mittlere Helligkeit 0..255
export const UNSCHARF = 12 // Laplace-Varianz

export function qualitaetAusPixeln(rgba: Uint8ClampedArray, w: number, h: number): Qualitaet {
  const g = new Float32Array(w * h)
  let summe = 0
  for (let i = 0; i < w * h; i++) {
    const v = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]
    g[i] = v
    summe += v
  }
  const hell = summe / (w * h)
  let s = 0, s2 = 0, n = 0
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x
    const l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w]
    s += l; s2 += l * l; n++
  }
  const schaerfe = n ? s2 / n - (s / n) ** 2 : 0
  return { hell, schaerfe, problem: hell < DUNKEL ? 'dunkel' : schaerfe < UNSCHARF ? 'unscharf' : undefined }
}

export async function bildQualitaet(foto: Blob): Promise<Qualitaet> {
  const bmp = await createImageBitmap(foto)
  const f = Math.min(1, 160 / Math.max(bmp.width, bmp.height))
  const w = Math.max(8, Math.round(bmp.width * f)), h = Math.max(8, Math.round(bmp.height * f))
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(bmp, 0, 0, w, h)
  bmp.close()
  return qualitaetAusPixeln(ctx.getImageData(0, 0, w, h).data, w, h)
}
