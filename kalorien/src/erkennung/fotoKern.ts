// Kern der Foto-Erkennung – läuft im Web Worker (flüssige Animation) und als Rückfall im Hauptthread.
// Die Trefferlogik ist unverändert aus foto.ts übernommen (siehe Beschreibung dort);
// neu sind nur Fortschritts-Meldungen (welcher Ausschnitt gerade geprüft wird), Abbrechen
// und das „Leuchten“: wo im Bild ein Treffer am ehesten liegt.
//
// Ehrlich bleiben: MobileCLIP liefert keine Positionen. Das Leuchten entsteht, indem viele
// überlappende Ausschnitte einzeln mit dem Text-Vektor des Treffers verglichen werden.
// Ist kein Bereich eindeutig besser als der Rest, gibt es kein Leuchten.
import type { Lebensmittel } from './lebensmittel'
import { normiere } from './clipBasis'
import { ausschnittFuer, regionenFinden } from './regionen'

// Feinabstimmung (an Testfotos ermittelt, siehe foto.ts)
const TEMPERATUR = 50
const TOP_K = 3
const SICHER = 0.35
const MIN_ZEIGEN = 0.04
const GLEICH = 0.93
const FLAECHE_A = 472.6
const FLAECHE_B = 0.507

export interface FotoTreffer {
  lm: Lebensmittel
  /** Wahrscheinlichkeit 0..1 */
  p: number
  /** sicher erkannt → direkt vorschlagen */
  sicher: boolean
  /** geschätzte Menge in g bzw. ml */
  gramm: number
  /** Anzahl Stück (bei Stückware) */
  stueck?: number
  /** nur in einem Ausschnitt gefunden (z. B. Beilage am Rand) */
  beilage?: boolean
  /** Index im Label-Array (für das Leuchten) */
  idx: number
}

export interface Box { x: number; y: number; b: number; h: number }

/** Fortschritt: Phase als Text, optional der Ausschnitt, der gerade geprüft wird */
export interface ScanMeldung {
  phase: string
  prozent?: number
  box?: Box
}

type Transformers = typeof import('@huggingface/transformers')
type Bild = InstanceType<Transformers['RawImage']>
export interface Modell {
  t: Transformers
  processor: Awaited<ReturnType<Transformers['AutoProcessor']['from_pretrained']>>
  vision: Awaited<ReturnType<Transformers['CLIPVisionModelWithProjection']['from_pretrained']>>
  labels: Lebensmittel[]
  textEmb: Float32Array[] // normiert: erst Lebensmittel, dann Hintergrund
}

export class Abgebrochen extends Error {
  constructor() {
    super('abgebrochen')
    this.name = 'Abgebrochen'
  }
}

export interface Abbruch { abgebrochen: boolean }

/** Bild-Vektoren für mehrere Ausschnitte (in kleinen Paketen) */
export async function bildVektoren(m: Modell, bilder: Bild[], weiter?: (fertig: number) => void, abbruch?: Abbruch): Promise<Float32Array[]> {
  const aus: Float32Array[] = []
  for (let i = 0; i < bilder.length; i += 4) {
    if (abbruch?.abgebrochen) throw new Abgebrochen()
    const teil = bilder.slice(i, i + 4)
    const eingabe = await m.processor(teil)
    const { image_embeds } = await m.vision(eingabe)
    const d = image_embeds.data as Float32Array
    const dim = image_embeds.dims[1] as number
    teil.forEach((_, j) => aus.push(normiere(d.slice(j * dim, (j + 1) * dim))))
    weiter?.(aus.length)
    await new Promise((r) => setTimeout(r, 0))
  }
  return aus
}

/** Bild mit weißem Rand quadratisch machen: so sieht die KI das ganze Foto */
function quadratisch(t: Transformers, bild: Bild): Bild {
  const s = Math.max(bild.width, bild.height)
  const ch = bild.channels
  const d = new Uint8ClampedArray(s * s * ch).fill(255)
  const ox = Math.floor((s - bild.width) / 2), oy = Math.floor((s - bild.height) / 2)
  for (let y = 0; y < bild.height; y++) d.set(bild.data.subarray(y * bild.width * ch, (y + 1) * bild.width * ch), ((y + oy) * s + ox) * ch)
  return new t.RawImage(d, s, s, ch as 3)
}

async function zuschneiden(bild: Bild, a: Box): Promise<Bild | undefined> {
  const x0 = Math.round(a.x * bild.width), y0 = Math.round(a.y * bild.height)
  const x1 = Math.min(bild.width - 1, Math.round((a.x + a.b) * bild.width) - 1)
  const y1 = Math.min(bild.height - 1, Math.round((a.y + a.h) * bild.height) - 1)
  if (x1 - x0 < 12 || y1 - y0 < 12) return undefined
  return bild.crop([x0, y0, x1, y1])
}

const dot = (a: Float32Array, b: Float32Array) => {
  let s = 0
  for (let k = 0; k < a.length; k++) s += a[k] * b[k]
  return s
}

/** Wahrscheinlichkeiten eines Ausschnitts über Lebensmittel + Hintergrund (Softmax) */
function wahrscheinlichkeiten(m: Modell, v: Float32Array): Float32Array {
  const n = m.textEmb.length
  const z = new Float32Array(n)
  let max = -Infinity
  for (let i = 0; i < n; i++) {
    z[i] = TEMPERATUR * dot(v, m.textEmb[i])
    if (z[i] > max) max = z[i]
  }
  let s = 0
  for (let i = 0; i < n; i++) { z[i] = Math.exp(z[i] - max); s += z[i] }
  for (let i = 0; i < n; i++) z[i] /= s
  return z
}

/** Mengen schätzen: Essensfläche im Bild ↔ typische Portion (geometrisches Mittel) */
function mengen(treffer: { lm: Lebensmittel; sicher: boolean }[], vordergrund: number): { gramm: number; stueck?: number }[] {
  const essen = treffer.filter((t) => t.sicher && !t.lm.getraenk)
  const typisch = essen.reduce((a, t) => a + t.lm.portion, 0)
  const ausFlaeche = FLAECHE_A * Math.pow(Math.max(0.01, vordergrund), FLAECHE_B)
  const faktor = typisch > 0 ? Math.min(2, Math.max(0.5, Math.sqrt(ausFlaeche / typisch))) : 1
  return treffer.map((t) => {
    if (t.lm.getraenk) return { gramm: t.lm.portion }
    const g = t.lm.portion * faktor
    if (t.lm.stueck && t.lm.stueck >= 20) {
      const n = Math.max(1, Math.round(g / t.lm.stueck))
      return { gramm: n * t.lm.stueck, stueck: n }
    }
    return { gramm: Math.max(5, Math.round(g / 5) * 5) }
  })
}

const PHASE: Record<'ganz' | 'viertel' | 'raster' | 'bereich', string> = {
  ganz: 'Schaue das ganze Foto an',
  viertel: 'Prüfe die Hauptbereiche',
  raster: 'Suche Beilagen',
  bereich: 'Prüfe einzelne Sachen',
}

/** Zwischenstand für das Leuchten (bleibt nach der Erkennung im Speicher) */
export interface Analyse {
  bild: Bild
  boxen: Box[] // je Ausschnitt (ohne das ganze Bild)
  probs: Float32Array[] // je Ausschnitt: Wahrscheinlichkeiten aller Texte
}

/**
 * Foto erkennen. Ergebnis: sichere Treffer zuerst (mit geschätzter Menge), danach weitere Möglichkeiten.
 * Trefferlogik wie bisher in foto.ts.
 */
export async function erkennen(m: Modell, foto: Blob, melde?: (s: ScanMeldung) => void, abbruch?: Abbruch, anzahl = 7): Promise<{ treffer: FotoTreffer[]; analyse: Analyse }> {
  const { t } = m
  melde?.({ phase: 'Suche Sachen auf dem Foto' })
  const bild = await t.RawImage.fromBlob(foto)
  const { regionen, vordergrund } = regionenFinden(bild.data, bild.width, bild.height, bild.channels)

  // Ausschnitte: ganzes Bild, 4 Viertel, 3×3-Raster, gefundene Bereiche
  const boxen: Box[] = []
  for (const [x, y] of [[0, 0], [0.4, 0], [0, 0.4], [0.4, 0.4]]) boxen.push({ x, y, b: 0.6, h: 0.6 })
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) boxen.push({ x: i * 0.275, y: j * 0.275, b: 0.45, h: 0.45 })
  const anzahlRaster = boxen.length
  for (const r of regionen) boxen.push(ausschnittFuer(r, bild.width / bild.height))
  const bilder: Bild[] = [quadratisch(t, bild)]
  const herkunft: ('ganz' | 'raster' | 'bereich')[] = ['ganz']
  const genutzt: Box[] = [{ x: 0, y: 0, b: 1, h: 1 }]
  for (const [i, b] of boxen.entries()) {
    const c = await zuschneiden(bild, b)
    if (!c) continue
    bilder.push(c)
    herkunft.push(i < anzahlRaster ? 'raster' : 'bereich')
    genutzt.push(b)
  }

  const phaseFuer = (k: number) => (k === 0 ? PHASE.ganz : k <= 4 ? PHASE.viertel : herkunft[k] === 'raster' ? PHASE.raster : PHASE.bereich)
  melde?.({ phase: PHASE.ganz, prozent: 0, box: genutzt[0] })
  const vektoren = await bildVektoren(m, bilder, (f) => {
    // nächstes Paket ankündigen: dieser Ausschnitt wird gerade wirklich geprüft
    const k = Math.min(f, bilder.length - 1)
    melde?.({ phase: phaseFuer(k), prozent: Math.round((f / bilder.length) * 100), box: f < bilder.length ? genutzt[k] : undefined })
  }, abbruch)

  // Punkte je Lebensmittel: bester Ausschnitt zählt (Top 3 je Ausschnitt)
  const n = m.labels.length
  const punkte = new Float32Array(n)
  const imGanzen = new Float32Array(n)
  const probs: Float32Array[] = []
  vektoren.forEach((v, c) => {
    const p = wahrscheinlichkeiten(m, v)
    if (c > 0) probs.push(p)
    const top: number[] = []
    for (let i = 0; i < n; i++) {
      if (top.length < TOP_K) { top.push(i); top.sort((a, b) => p[b] - p[a]); continue }
      if (p[i] > p[top[TOP_K - 1]]) { top[TOP_K - 1] = i; top.sort((a, b) => p[b] - p[a]) }
    }
    for (const i of top) if (p[i] > punkte[i]) punkte[i] = p[i]
    if (herkunft[c] === 'ganz') for (let i = 0; i < n; i++) imGanzen[i] = p[i]
  })

  // Rangliste, fast Gleiches zusammenlegen
  const reihenfolge = Array.from({ length: n }, (_, i) => i).sort((a, b) => punkte[b] - punkte[a])
  const gewaehlt: number[] = []
  for (const i of reihenfolge) {
    if (punkte[i] < MIN_ZEIGEN && gewaehlt.length) break
    if (gewaehlt.some((k) => dot(m.textEmb[i], m.textEmb[k]) > GLEICH)) continue
    gewaehlt.push(i)
    if (gewaehlt.length >= anzahl) break
  }
  const liste = gewaehlt.map((i, r) => ({
    lm: m.labels[i],
    idx: i,
    p: punkte[i],
    sicher: punkte[i] >= SICHER || (r === 0 && punkte[i] >= 0.15),
    beilage: imGanzen[i] < 0.05 && punkte[i] >= 0.2,
  }))
  const mg = mengen(liste, vordergrund)
  return { treffer: liste.map((x, i) => ({ ...x, ...mg[i] })), analyse: { bild, boxen: genutzt.slice(1), probs } }
}

// ── Leuchten ──────────────────────────────────────────────────────────

export const KARTE = 24 // Auflösung der Leucht-Karte (KARTE × KARTE Zellen)

/** Leucht-Karte eines Treffers: Werte 0..1 je Zelle, oder null = kein eindeutiger Bereich */
export type LeuchtKarte = Float32Array | null

/** Feineres, überlappendes Raster (4 × 4, je 40 %) für genauere Bereiche */
export function feinRaster(): Box[] {
  const boxen: Box[] = []
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) boxen.push({ x: i * 0.2, y: j * 0.2, b: 0.4, h: 0.4 })
  return boxen
}

/** Weitere Ausschnitte rechnen und an die Analyse anhängen */
export async function analyseVerfeinern(m: Modell, a: Analyse, melde?: (s: ScanMeldung) => void, abbruch?: Abbruch) {
  const boxen = feinRaster()
  const bilder: Bild[] = []
  const genutzt: Box[] = []
  for (const b of boxen) {
    const c = await zuschneiden(a.bild, b)
    if (c) { bilder.push(c); genutzt.push(b) }
  }
  const v = await bildVektoren(m, bilder, (f) => melde?.({ phase: 'Suche die Stellen im Bild', prozent: Math.round((f / bilder.length) * 100), box: genutzt[Math.min(f, genutzt.length - 1)] }), abbruch)
  v.forEach((x, i) => { a.boxen.push(genutzt[i]); a.probs.push(wahrscheinlichkeiten(m, x)) })
}

/**
 * Leucht-Karte aus allen Ausschnitten: je Zelle der Mittelwert der Wahrscheinlichkeit
 * aller Ausschnitte, die diese Zelle abdecken. Eindeutig nur, wenn ein klar begrenzter
 * Bereich deutlich heller ist als der Rest.
 */
export function leuchtKarte(a: Pick<Analyse, 'boxen' | 'probs'>, idx: number): LeuchtKarte {
  const N = KARTE
  const summe = new Float32Array(N * N)
  const zahl = new Float32Array(N * N)
  let maxP = 0
  a.boxen.forEach((b, c) => {
    const p = a.probs[c][idx]
    if (p > maxP) maxP = p
    const x0 = Math.floor(b.x * N), x1 = Math.min(N, Math.ceil((b.x + b.b) * N))
    const y0 = Math.floor(b.y * N), y1 = Math.min(N, Math.ceil((b.y + b.h) * N))
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { summe[y * N + x] += p; zahl[y * N + x]++ }
  })
  return karteAuswerten(summe, zahl, maxP)
}

/** Ausgelagert für Tests: aus Summen eine normierte Karte machen und prüfen, ob sie eindeutig ist */
export function karteAuswerten(summe: Float32Array, zahl: Float32Array, maxP: number): LeuchtKarte {
  const N = KARTE
  const k = new Float32Array(N * N)
  let min = Infinity, max = -Infinity
  for (let i = 0; i < k.length; i++) {
    k[i] = zahl[i] ? summe[i] / zahl[i] : 0
    if (k[i] < min) min = k[i]
    if (k[i] > max) max = k[i]
  }
  // zu schwach oder überall gleich → kein Leuchten
  if (maxP < 0.12 || max <= 0 || max - min < 0.05 || (max - min) / max < 0.35) return null
  let hell = 0
  for (let i = 0; i < k.length; i++) {
    k[i] = (k[i] - min) / (max - min)
    if (k[i] >= 0.6) hell++
  }
  // fast das ganze Bild hell → nicht eindeutig
  if (hell / k.length > 0.55) return null
  return k
}

/** Mittelpunkt des hellen Bereichs (für das Namensschild) */
export function karteMitte(k: Float32Array): { x: number; y: number } {
  const N = KARTE
  let sx = 0, sy = 0, s = 0
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const v = k[y * N + x]
    if (v < 0.6) continue
    sx += (x + 0.5) * v; sy += (y + 0.5) * v; s += v
  }
  return s ? { x: sx / s / N, y: sy / s / N } : { x: 0.5, y: 0.5 }
}
