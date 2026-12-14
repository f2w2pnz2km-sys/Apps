// Foto-Erkennung direkt auf dem Gerät (kein Server, keine Kosten).
//
// Verfahren: CLIP (Bild-Text-Modell von OpenAI, als ONNX für den Browser).
// 1. Für jedes Lebensmittel gibt es einen Text-Vektor („a photo of french fries,
//    a type of food.“). Die werden beim Build vorab berechnet (scripts/clip-text.ts);
//    nur wenn das fehlt, rechnet das Handy sie einmalig selbst.
// 2. Pro Foto wird nur der Bild-Vektor berechnet und mit allen
//    Lebensmittel-Vektoren verglichen (Kosinus-Ähnlichkeit → Softmax).
// 3. Ergebnis: die wahrscheinlichsten Lebensmittel mit Prozentwert.
//
// Das Modell wird beim ersten Mal von Hugging Face geladen und danach vom
// Browser zwischengespeichert. Es erkennt WAS auf dem Foto ist, die MENGE
// kommt aus Text, Größenangabe oder typischer Portion.

import { LEBENSMITTEL, type Lebensmittel } from './lebensmittel'
import { MODELL, ausInt8, normiere, schluesselFuer, textVektorenRechnen, zuInt8 } from './clipBasis'

const EMB_KEY = `snapkcal-clip-emb-v3-${MODELL}`
const BEREIT_KEY = 'snapkcal-clip-bereit'
const CACHE = 'transformers-cache' // derselbe Speicher, den die Bibliothek nutzt
const HF = (datei: string) => `https://huggingface.co/${MODELL}/resolve/main/${datei}`

export interface FotoTreffer {
  /** nur in einem Bildausschnitt gefunden (z. B. Beilage am Rand) */
  beilage?: boolean
  lm: Lebensmittel
  p: number // Wahrscheinlichkeit 0..1
}

export type LadeStatus = (info: { phase: string; prozent?: number }) => void

type Transformers = typeof import('@huggingface/transformers')
interface Modell {
  t: Transformers
  processor: Awaited<ReturnType<Transformers['AutoProcessor']['from_pretrained']>>
  vision: Awaited<ReturnType<Transformers['CLIPVisionModelWithProjection']['from_pretrained']>>
  labels: Lebensmittel[]
  textEmb: Float32Array[] // normiert, ein Vektor pro Label
}

let laden: Promise<Modell> | undefined
let tModul: Promise<Transformers> | undefined
const labelsMitFoto = () => LEBENSMITTEL.filter((l) => l.clip)

function bibliothek(): Promise<Transformers> {
  tModul ??= import('@huggingface/transformers').then((t) => {
    t.env.allowLocalModels = false
    t.env.useBrowserCache = true
    sessionStorage.removeItem('snapkcal-neu-geladen')
    return t
  }).catch((e) => {
    tModul = undefined
    // Typisch nach einem Update: die alte App sucht eine Datei, die es nicht mehr gibt → neu laden
    if (!sessionStorage.getItem('snapkcal-neu-geladen')) {
      sessionStorage.setItem('snapkcal-neu-geladen', '1')
      location.reload()
    }
    throw new Error(`App-Dateien nicht ladbar (${e instanceof Error ? e.message : e}). App ganz schließen und neu öffnen.`)
  })
  return tModul
}

function fortschritt(status: LadeStatus | undefined, phase: string) {
  return (info: { status: string; progress?: number }) => {
    if (info.status === 'progress_total' && typeof info.progress === 'number') status?.({ phase, prozent: Math.round(info.progress) })
  }
}

function speichereLokal(schluessel: string, emb: Float32Array[]) {
  try {
    const u8 = new Uint8Array(zuInt8(emb).buffer)
    let bin = ''
    for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode(...u8.subarray(i, i + 0x8000))
    localStorage.setItem(EMB_KEY, JSON.stringify({ schluessel, daten: btoa(bin) }))
  } catch {
    /* Speicher voll – dann beim nächsten Mal neu */
  }
}

/** Vorab beim Build berechnete Text-Vektoren (public/clip/) – passt der Schlüssel? */
async function vorberechnet(labels: Lebensmittel[]): Promise<Float32Array[] | undefined> {
  try {
    const info = await (await fetch('./clip/text.json', { cache: 'no-cache' })).json() as { schluessel: string; n: number }
    if (info.schluessel !== schluesselFuer(labels) || info.n !== labels.length) return undefined
    const bin = await (await fetch('./clip/text.bin', { cache: 'no-cache' })).arrayBuffer()
    return ausInt8(new Int8Array(bin), labels.length)
  } catch {
    return undefined
  }
}

async function textVektoren(t: Transformers, labels: Lebensmittel[], status?: LadeStatus): Promise<Float32Array[]> {
  for (const alt of ['snapkcal-clip-emb-v1-' + MODELL, 'snapkcal-clip-emb-v2-' + MODELL]) localStorage.removeItem(alt)
  const schluessel = schluesselFuer(labels)
  try {
    const o = JSON.parse(localStorage.getItem(EMB_KEY) ?? 'null') as { schluessel: string; daten: string } | null
    if (o?.schluessel === schluessel) return ausInt8(new Int8Array(Uint8Array.from(atob(o.daten), (c) => c.charCodeAt(0)).buffer), labels.length)
  } catch {
    /* neu holen */
  }
  const fertig = await vorberechnet(labels)
  if (fertig) {
    speichereLokal(schluessel, fertig)
    return fertig
  }
  // Notlösung: auf dem Handy selbst rechnen (dauert, braucht das Text-Modell)
  status?.({ phase: 'Lade Text-Modell (einmalig)' })
  const tokenizer = await t.AutoTokenizer.from_pretrained(MODELL)
  const textModel = await t.CLIPTextModelWithProjection.from_pretrained(MODELL, {
    dtype: 'q8', device: 'wasm', progress_callback: fortschritt(status, 'Lade Text-Modell (einmalig)'),
  })
  const emb = await textVektorenRechnen(tokenizer as never, textModel as never, labels,
    (a) => status?.({ phase: 'Lerne Lebensmittel (einmalig)', prozent: Math.round(a * 100) }))
  await textModel.dispose()
  speichereLokal(schluessel, emb)
  return emb
}

export function modellLaden(status?: LadeStatus): Promise<Modell> {
  if (!laden) {
    laden = (async () => {
      status?.({ phase: 'Starte Bilderkennung' })
      const t = await bibliothek()
      const labels = labelsMitFoto()
      const textEmb = await textVektoren(t, labels, status)
      status?.({ phase: 'Lade Bild-Modell' })
      const processor = await t.AutoProcessor.from_pretrained(MODELL)
      const vision = await t.CLIPVisionModelWithProjection.from_pretrained(MODELL, {
        // quantisiert (~90 MB statt ~350 MB), läuft per WebAssembly auf jedem Handy
        dtype: 'q8', device: 'wasm', progress_callback: fortschritt(status, 'Lade Bild-Modell'),
      })
      status?.({ phase: 'Bereit', prozent: 100 })
      localStorage.setItem(BEREIT_KEY, '1')
      return { t, processor, vision, labels, textEmb }
    })().catch((e) => {
      laden = undefined
      throw e
    })
  }
  return laden
}

export const modellWarSchonGeladen = () => localStorage.getItem(BEREIT_KEY) === '1'

// ── Download mit MB-Anzeige (Einstellungen) ─────────────────────────────
export interface DownloadStand {
  phase: 'aus' | 'laedt' | 'startet' | 'test' | 'bereit' | 'fehler'
  geladen: number // Bytes
  gesamt: number // Bytes (geschätzt, bis die Server-Größe bekannt ist)
  text?: string
}
let stand: DownloadStand = { phase: modellWarSchonGeladen() ? 'bereit' : 'aus', geladen: 0, gesamt: 0 }
const hoerer = new Set<() => void>()
const setze = (z: Partial<DownloadStand>) => {
  stand = { ...stand, ...z }
  hoerer.forEach((f) => f())
}
export const downloadAbo = (f: () => void) => {
  hoerer.add(f)
  return () => void hoerer.delete(f)
}
export const downloadStand = () => stand
let downloadLauf: Promise<void> | undefined

/** Eine Datei in den Cache der Bibliothek laden und dabei Bytes zählen */
async function holen(cache: Cache, url: string, schaetzung: number, plus: (n: number) => void, groesse: (echt: number) => void) {
  const vorhanden = await cache.match(url)
  if (vorhanden) {
    const n = Number(vorhanden.headers.get('content-length')) || schaetzung
    groesse(n)
    plus(n)
    return
  }
  const res = await fetch(url)
  if (!res.ok || !res.body) {
    if (res.status === 404) return groesse(0) // gibt's nicht → überspringen
    throw new Error(`Download fehlgeschlagen (${res.status}) – Internet prüfen`)
  }
  const n = Number(res.headers.get('content-length')) || schaetzung
  groesse(n)
  const zaehler = new TransformStream<Uint8Array, Uint8Array>({ transform(chunk, c) { plus(chunk.byteLength); c.enqueue(chunk) } })
  // nur die nötigen Kopfzeilen übernehmen (komprimierte Antworten sind hier schon entpackt)
  const headers = new Headers({ 'content-type': res.headers.get('content-type') ?? 'application/octet-stream' })
  if (!res.headers.get('content-encoding') && res.headers.get('content-length')) headers.set('content-length', res.headers.get('content-length')!)
  await cache.put(url, new Response(res.body.pipeThrough(zaehler), { status: 200, headers }))
}

/** Alles für die Foto-Erkennung laden (mit Fortschritt), danach starten und mit einem Testbild prüfen */
export function modellHerunterladen(): Promise<void> {
  downloadLauf ??= (async () => {
    try {
      setze({ phase: 'laedt', geladen: 0, gesamt: 0, text: undefined })
      await navigator.storage?.persist?.().catch(() => false)
      const t = await bibliothek()
      const labels = labelsMitFoto()
      const ohneTextModell = !!(await vorberechnet(labels))
      const wasm = (t.env.backends.onnx as { wasm?: { wasmPaths?: { wasm?: string; mjs?: string } } }).wasm?.wasmPaths
      const dateien: [string, number][] = [
        [HF('config.json'), 5e3],
        [HF('preprocessor_config.json'), 1e3],
        [HF('onnx/vision_model_quantized.onnx'), 88e6],
        ...(wasm?.wasm ? [[wasm.wasm, 27e6] as [string, number]] : []),
        ...(wasm?.mjs ? [[wasm.mjs, 5e4] as [string, number]] : []),
        ...(ohneTextModell ? [] : [
          [HF('tokenizer.json'), 2.2e6], [HF('tokenizer_config.json'), 1e3], [HF('special_tokens_map.json'), 1e3],
          [HF('onnx/text_model_quantized.onnx'), 64e6],
        ] as [string, number][]),
      ]
      const groessen = dateien.map(([, s]) => s)
      const summe = () => groessen.reduce((a, b) => a + b, 0)
      setze({ gesamt: summe() })
      const cache = await caches.open(CACHE)
      let geladen = 0
      for (const [i, [url, s]] of dateien.entries()) {
        await holen(cache, url, s,
          (n) => { geladen += n; setze({ geladen: Math.min(geladen, summe()) }) },
          (echt) => { groessen[i] = echt; setze({ gesamt: summe() }) })
      }
      setze({ phase: 'startet', geladen: summe(), text: 'Starte Bilderkennung …' })
      const m = await modellLaden(({ phase, prozent }) => setze({ text: prozent !== undefined && prozent < 100 ? `${phase} … ${prozent} %` : `${phase} …` }))
      // Probelauf mit einem kleinen Testbild: klappt die Rechnung wirklich?
      setze({ phase: 'test', text: 'Probelauf …' })
      const c = document.createElement('canvas')
      c.width = c.height = 64
      const g = c.getContext('2d')!
      g.fillStyle = '#e8b04a'
      g.fillRect(0, 0, 64, 64)
      const blob = await new Promise<Blob>((ok, f) => c.toBlob((b) => (b ? ok(b) : f(new Error('Testbild fehlgeschlagen'))), 'image/png'))
      await bildWahrscheinlichkeiten(m, blob)
      setze({ phase: 'bereit', text: undefined })
    } catch (e) {
      localStorage.removeItem(BEREIT_KEY)
      setze({ phase: 'fehler', text: e instanceof Error ? e.message : String(e) })
      throw e
    } finally {
      downloadLauf = undefined
    }
  })()
  return downloadLauf
}

/** Alles löschen (Speicher frei machen / komplett neu laden) */
export async function modellLoeschen() {
  laden = undefined
  localStorage.removeItem(BEREIT_KEY)
  localStorage.removeItem(EMB_KEY)
  await caches.delete(CACHE).catch(() => false)
  setze({ phase: 'aus', geladen: 0, gesamt: 0, text: undefined })
}

/** Wie viel Platz die Erkennung gerade belegt (Bytes) */
export async function modellGroesse(): Promise<number> {
  try {
    const cache = await caches.open(CACHE)
    let n = 0
    for (const r of await cache.keys()) n += Number((await cache.match(r))?.headers.get('content-length')) || 0
    return n
  } catch {
    return 0
  }
}

/** Wahrscheinlichkeiten aller Lebensmittel für ein Bild (CLIP, Softmax) */
async function bildWahrscheinlichkeiten(m: Modell, foto: Blob): Promise<number[]> {
  const bild = await m.t.RawImage.fromBlob(foto)
  const eingabe = await m.processor(bild)
  const { image_embeds } = await m.vision(eingabe)
  const bv = normiere(image_embeds.data as Float32Array)
  // CLIP-Skalierung (logit_scale ≈ 100) und Softmax über alle Lebensmittel
  const logits = m.textEmb.map((te) => {
    let s = 0
    for (let k = 0; k < te.length; k++) s += te[k] * bv[k]
    return s * 100
  })
  const max = Math.max(...logits)
  const ex = logits.map((l) => Math.exp(l - max))
  const sum = ex.reduce((a, b) => a + b, 0)
  return ex.map((e) => e / sum)
}

/** Bildausschnitt als JPEG (für Teller mit mehreren Sachen) */
async function ausschnitt(foto: Blob, x: number, y: number, b: number, h: number): Promise<Blob> {
  const bmp = await createImageBitmap(foto)
  const c = document.createElement('canvas')
  const sx = Math.round(bmp.width * x), sy = Math.round(bmp.height * y)
  const sw = Math.round(bmp.width * b), sh = Math.round(bmp.height * h)
  c.width = Math.min(512, sw)
  c.height = Math.round((c.width / sw) * sh)
  c.getContext('2d')!.drawImage(bmp, sx, sy, sw, sh, 0, 0, c.width, c.height)
  bmp.close()
  return new Promise((ok, fehler) => c.toBlob((b) => (b ? ok(b) : fehler(new Error('Ausschnitt fehlgeschlagen'))), 'image/jpeg', 0.85))
}

/**
 * Foto erkennen. Ganzes Bild + 4 überlappende Viertel: so tauchen auch Beilagen auf
 * (Pommes neben dem Schnitzel), die im Gesamtbild untergehen.
 * Ergebnis: Hauptgericht zuerst, danach Beilagen mit eigener Wahrscheinlichkeit.
 */
export async function fotoErkennen(foto: Blob, status?: LadeStatus, anzahl = 6, mehrteilig = true): Promise<FotoTreffer[]> {
  const m = await modellLaden(status)
  status?.({ phase: 'Erkenne Foto' })
  const ganz = await bildWahrscheinlichkeiten(m, foto)
  const punkte = ganz.slice()
  const beilage = new Set<number>()
  if (mehrteilig) {
    const teile: [number, number][] = [[0, 0], [0.4, 0], [0, 0.4], [0.4, 0.4]]
    for (const [i, [x, y]] of teile.entries()) {
      status?.({ phase: 'Suche Beilagen', prozent: Math.round(((i + 1) / teile.length) * 100) })
      const p = await bildWahrscheinlichkeiten(m, await ausschnitt(foto, x, y, 0.6, 0.6))
      // Top-Treffer eines Ausschnitts zählt (abgeschwächt) mit
      let top = 0
      for (let k = 1; k < p.length; k++) if (p[k] > p[top]) top = k
      const wert = p[top] * 0.6
      if (wert > punkte[top]) {
        punkte[top] = wert
        if (ganz[top] < 0.1) beilage.add(top)
      }
    }
  }
  return punkte
    .map((p, i) => ({ lm: m.labels[i], p, beilage: beilage.has(i) }))
    .sort((a, b) => b.p - a.p)
    .slice(0, anzahl)
}
