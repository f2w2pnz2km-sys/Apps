// Gemeinsame Grundlagen der Foto-Erkennung – genutzt im Browser und beim Build
// (scripts/clip-text.ts berechnet die Text-Vektoren vorab, damit das Handy das nicht muss).
//
// Modell: MobileCLIP-S2 (Apple). In Tests mit 300 echten Essensfotos (FoodSeg103)
// und 240 gewogenen Tellern (Nutrition5k) deutlich besser als das vorherige
// CLIP ViT-B/16 – und rund viermal weniger Rechenaufwand pro Bildausschnitt.
import type { Lebensmittel } from './lebensmittel'

export const MODELL = 'Xenova/mobileclip_s2'
/** Gewichte des Bild-Modells: fp16 (~72 MB). Die stark komprimierte q8-Fassung erkennt bei MobileCLIP nichts mehr. */
export const BILD_DTYPE = 'fp16'
export const VORLAGEN = ['a photo of {}, a type of food.', 'a close-up photo of {} on a plate.']
export const DIM = 512

/** „Kein Essen“: Bildausschnitte, die eher so aussehen, zählen nicht als Lebensmittel */
export const HINTERGRUND = [
  'an empty white plate', 'an empty plate', 'a wooden table', 'a dining table', 'a white tablecloth',
  'a kitchen countertop', 'a placemat', 'a white background', 'a fork and knife', 'a spoon', 'a napkin',
  'a cutting board', "a person's hand", 'a bowl', 'a glass', 'a restaurant table', 'a dark background', 'a menu',
]
export const HG_VORLAGEN = ['a photo of {}.', 'a top-down photo of {}.', 'a cropped photo of {}.', 'a blurry photo of {}.', 'a photo of a small {}.', 'a photo of a large {}.']

/** Alle Texte, für die ein Vektor gebraucht wird: erst die Lebensmittel, dann der Hintergrund */
export function textEintraege(labels: Lebensmittel[]): { wort: string; vorlagen: string[] }[] {
  return [
    ...labels.map((l) => ({ wort: l.clip, vorlagen: VORLAGEN })),
    ...HINTERGRUND.map((h) => ({ wort: h, vorlagen: HG_VORLAGEN })),
  ]
}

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

/** Schlüssel über Modell, Vorlagen und alle Beschreibungen: ändert sich etwas, wird neu berechnet */
export const schluesselFuer = (labels: Lebensmittel[]) =>
  hash(MODELL + '|' + VORLAGEN.join('|') + '|' + HG_VORLAGEN.join('|') + '|' + HINTERGRUND.join('|') + '|' +
    labels.map((l) => l.id + ':' + l.clip).join('|'))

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

/** Text-Vektoren rechnen (gleicher Weg im Browser und beim Build). Mittelwert über alle Vorlagen. */
export async function textVektorenRechnen(
  tokenizer: (t: string[], o: object) => unknown,
  textModel: (e: unknown) => Promise<{ text_embeds: { data: ArrayLike<number>; dims: number[] } }>,
  eintraege: { wort: string; vorlagen: string[] }[],
  fortschritt?: (anteil: number) => void,
): Promise<Float32Array[]> {
  const emb: Float32Array[] = []
  const schritt = 16
  for (let i = 0; i < eintraege.length; i += schritt) {
    fortschritt?.(i / eintraege.length)
    const teil = eintraege.slice(i, i + schritt)
    const summe = teil.map(() => new Float32Array(DIM))
    const maxV = Math.max(...teil.map((t) => t.vorlagen.length))
    for (let v = 0; v < maxV; v++) {
      const welche = teil.map((t, j) => (v < t.vorlagen.length ? j : -1)).filter((j) => j >= 0)
      // MobileCLIP braucht feste Länge (padding: max_length), sonst stimmen die Vektoren nicht
      const eingabe = tokenizer(welche.map((j) => teil[j].vorlagen[v].replace('{}', teil[j].wort)), { padding: 'max_length', truncation: true })
      const { text_embeds } = await textModel(eingabe)
      const d = Float32Array.from(text_embeds.data)
      const dim = text_embeds.dims[1]
      welche.forEach((j, z) => {
        const e = normiere(d.slice(z * dim, (z + 1) * dim))
        for (let k = 0; k < dim; k++) summe[j][k] += e[k]
      })
    }
    summe.forEach((s) => emb.push(normiere(s)))
  }
  return emb
}
