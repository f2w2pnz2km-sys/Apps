// Foto verkleinern (max. 1024 px) und als JPEG neu kodieren.
// Durch das Neuzeichnen im Canvas fallen alle EXIF-Metadaten (inkl. GPS) weg.
export async function verkleinern(datei: Blob, maxPx = 1024, qualitaet = 0.82): Promise<Blob> {
  const bmp = await createImageBitmap(datei, { imageOrientation: 'from-image' })
  const f = Math.min(1, maxPx / Math.max(bmp.width, bmp.height))
  const w = Math.round(bmp.width * f)
  const h = Math.round(bmp.height * f)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, w, h)
  bmp.close()
  return new Promise((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error('Bild konnte nicht kodiert werden'))), 'image/jpeg', qualitaet),
  )
}

export async function zuBase64(b: Blob): Promise<string> {
  const buf = new Uint8Array(await b.arrayBuffer())
  let s = ''
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000))
  return btoa(s)
}
