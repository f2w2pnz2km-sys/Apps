// Gemeinsame Grundlagen der Foto-Erkennung – genutzt im Browser und beim Build
// (scripts/clip-text.ts berechnet die Text-Vektoren vorab, damit das Handy das nicht muss).
import type { Lebensmittel } from './lebensmittel'

export const MODELL = 'Xenova/clip-vit-base-patch16'
export const VORLAGEN = ['a photo of {}, a type of food.', 'a close-up photo of {} on a plate.']
export const DIM = 512

export function normiere(v: Float32Array): Float32Array {
  let s = 0
  for (const x of v) s += x * x
  const n = Math.sqrt(s) || 1
  return v.map((x) => x / n)
}

export function hash(s: string): string {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return (h >>> 0).toString(36) + ':' + s.length
}

/** Schlüssel über Modell, Vorlagen und alle Foto-Beschreibungen: ändert sich etwas, wird neu berechnet */
export const schluesselFuer = (labels: Lebensmittel[]) =>
  hash(MODELL + '|' + VORLAGEN.join('|') + '|' + labels.map((l) => l.id + ':' + l.clip).join('|'))

/** Vektoren kompakt als Int8 (pro Vektor auf den größten Betrag skaliert) */
export function zuInt8(emb: Float32Array[]): Int8Array {
  const i8 = new Int8Array(emb.length * DIM)
  emb.forEach((e, i) => {
    let m = 0
    for (const x of e) m = Math.max(m, Math.abs(x))
    e.forEach((x, k) => (i8[i * DIM + k] = Math.round((x / (m || 1)) * 127)))
  })
  return i8
}

export function ausInt8(i8: Int8Array, n: number): Float32Array[] {
  return Array.from({ length: n }, (_, i) => normiere(Float32Array.from(i8.subarray(i * DIM, (i + 1) * DIM), (x) => x / 127)))
}

/** Text-Vektoren rechnen (gleicher Weg im Browser und beim Build) */
export async function textVektorenRechnen(
  tokenizer: (t: string[], o: object) => unknown,
  textModel: (e: unknown) => Promise<{ text_embeds: { data: ArrayLike<number>; dims: number[] } }>,
  labels: Lebensmittel[],
  fortschritt?: (anteil: number) => void,
): Promise<Float32Array[]> {
  const emb: Float32Array[] = []
  const schritt = 16
  for (let i = 0; i < labels.length; i += schritt) {
    fortschritt?.(i / labels.length)
    const teil = labels.slice(i, i + schritt)
    const summe = teil.map(() => new Float32Array(DIM))
    for (const v of VORLAGEN) {
      const eingabe = tokenizer(teil.map((l) => v.replace('{}', l.clip)), { padding: true, truncation: true })
      const { text_embeds } = await textModel(eingabe)
      const d = Float32Array.from(text_embeds.data)
      const dim = text_embeds.dims[1]
      teil.forEach((_, j) => {
        const e = normiere(d.slice(j * dim, (j + 1) * dim))
        for (let k = 0; k < dim; k++) summe[j][k] += e[k]
      })
    }
    summe.forEach((s) => emb.push(normiere(s)))
  }
  return emb
}
