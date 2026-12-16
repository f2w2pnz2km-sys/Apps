// Foto-Erkennung direkt auf dem Gerät (kein Server, keine Kosten).
//
// Verfahren (überarbeitet, Dezember 2026):
// 1. Objekt-Suche (regionen.ts, ohne KI): findet einzelne Sachen auf Teller/Tisch über
//    Farbe und Abgrenzung – z. B. Möhre, Apfel und Gurke als drei Bereiche – und misst,
//    wie viel vom Bild Essen ist.
// 2. Bild-KI MobileCLIP-S2 schaut sich an: das ganze Foto, 4 Viertel, ein 3×3-Raster
//    und jeden gefundenen Bereich (bis zu 24 Ausschnitte). Jeder Ausschnitt wird mit
//    allen Lebensmitteln UND „Hintergrund“ (Teller, Tisch, Hand …) verglichen.
// 3. Pro Lebensmittel zählt der beste Ausschnitt → so tauchen auch kleine Beilagen auf.
//    Fast gleiche Treffer (Möhre / Möhrensticks) werden zusammengelegt.
// 4. Sichere Treffer (≥ 35 %) werden direkt vorgeschlagen, der Rest als „vielleicht“.
// 5. Menge: aus der Essensfläche im Bild (kalibriert an 240 gewogenen Tellern),
//    gemischt mit der typischen Portion; Stückware auf ganze Stück gerundet.
//
// Gemessen (Testfotos, die beim Einstellen nicht benutzt wurden):
// gefundene Zutaten 38 % → 59 %, Gramm-Fehler (Median) 59 % → 41 %.
//
// Das Modell wird beim ersten Mal von Hugging Face geladen und danach vom
// Browser zwischengespeichert.

import { LEBENSMITTEL, type Lebensmittel } from './lebensmittel'
import { BILD_DTYPE, HINTERGRUND, MODELL, ausInt8, normiere, schluesselFuer, textEintraege, textVektorenRechnen, zuInt8 } from './clipBasis'
import { ausschnittFuer, regionenFinden } from './regionen'

const EMB_KEY = `snapkcal-mclip-emb-v1-${MODELL}`
const BEREIT_KEY = `snapkcal-foto-bereit-${MODELL}`
const ALT_BEREIT = 'snapkcal-clip-bereit' // altes CLIP-Modell
const CACHE = 'transformers-cache' // derselbe Speicher, den die Bibliothek nutzt
const HF = (datei: string) => `https://huggingface.co/${MODELL}/resolve/main/${datei}`

// Feinabstimmung (an Testfotos ermittelt, siehe Kommentar oben)
const TEMPERATUR = 50 // Skalierung der Ähnlichkeiten vor Softmax
const TOP_K = 3 // pro Ausschnitt zählen die 3 besten Lebensmittel
const SICHER = 0.35 // ab hier „erkannt“
const MIN_ZEIGEN = 0.04 // darunter gar nicht zeigen
const GLEICH = 0.93 // Text-Ähnlichkeit, ab der zwei Treffer als dasselbe gelten
// Menge aus Essensfläche: g ≈ 473 × Fläche^0,507 (Nutrition5k, Kamera von oben)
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
}

export type LadeStatus = (info: { phase: string; prozent?: number }) => void

type Transformers = typeof import('@huggingface/transformers')
type Bild = InstanceType<Transformers['RawImage']>
interface Modell {
  t: Transformers
  processor: Awaited<ReturnType<Transformers['AutoProcessor']['from_pretrained']>>
  vision: Awaited<ReturnType<Transformers['CLIPVisionModelWithProjection']['from_pretrained']>>
  labels: Lebensmittel[]
  textEmb: Float32Array[] // normiert: erst Lebensmittel, dann Hintergrund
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

const anzahlTexte = (labels: Lebensmittel[]) => labels.length + HINTERGRUND.length

/** Vorab beim Build berechnete Text-Vektoren (public/clip/) – passt der Schlüssel? */
async function vorberechnet(labels: Lebensmittel[]): Promise<Float32Array[] | undefined> {
  try {
    const info = await (await fetch('./clip/text.json', { cache: 'no-cache' })).json() as { schluessel: string; n: number }
    if (info.schluessel !== schluesselFuer(labels) || info.n !== anzahlTexte(labels)) return undefined
    const bin = await (await fetch('./clip/text.bin', { cache: 'no-cache' })).arrayBuffer()
    return ausInt8(new Int8Array(bin), info.n)
  } catch {
    return undefined
  }
}

/** Alte Daten des früheren CLIP-Modells entfernen (Speicher frei machen) */
async function altesAufraeumen() {
  if (!localStorage.getItem(ALT_BEREIT) && !Object.keys(localStorage).some((k) => k.startsWith('snapkcal-clip-emb'))) return
  localStorage.removeItem(ALT_BEREIT)
  for (const k of Object.keys(localStorage)) if (k.startsWith('snapkcal-clip-emb')) localStorage.removeItem(k)
  try {
    const cache = await caches.open(CACHE)
    for (const r of await cache.keys()) if (r.url.includes('clip-vit-base-patch16')) await cache.delete(r)
  } catch {
    /* egal */
  }
}

async function textVektoren(t: Transformers, labels: Lebensmittel[], status?: LadeStatus): Promise<Float32Array[]> {
  const schluessel = schluesselFuer(labels)
  try {
    const o = JSON.parse(localStorage.getItem(EMB_KEY) ?? 'null') as { schluessel: string; daten: string } | null
    if (o?.schluessel === schluessel) {
      return ausInt8(new Int8Array(Uint8Array.from(atob(o.daten), (c) => c.charCodeAt(0)).buffer), anzahlTexte(labels))
    }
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
    dtype: 'fp16', device: 'wasm', progress_callback: fortschritt(status, 'Lade Text-Modell (einmalig)'),
  })
  const emb = await textVektorenRechnen(tokenizer as never, textModel as never, textEintraege(labels),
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
      void altesAufraeumen()
      const labels = labelsMitFoto()
      const textEmb = await textVektoren(t, labels, status)
      status?.({ phase: 'Lade Bild-Modell' })
      const processor = await t.AutoProcessor.from_pretrained(MODELL)
      let vision
      try {
        vision = await t.CLIPVisionModelWithProjection.from_pretrained(MODELL, {
          dtype: BILD_DTYPE, device: 'wasm', progress_callback: fortschritt(status, 'Lade Bild-Modell'),
        })
      } catch {
        // Falls fp16 auf diesem Gerät nicht läuft: volle Genauigkeit (größer, gleiches Ergebnis)
        vision = await t.CLIPVisionModelWithProjection.from_pretrained(MODELL, {
          dtype: 'fp32', device: 'wasm', progress_callback: fortschritt(status, 'Lade Bild-Modell'),
        })
      }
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
/** Hatte das alte Modell (vor dem Update) – dann einmal das neue laden */
export const altesModellDa = () => localStorage.getItem(ALT_BEREIT) === '1' && !modellWarSchonGeladen()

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

/** Ungefähre Downloadgröße in MB (für die Knöpfe) */
export const DOWNLOAD_MB = 100

/** Alles für die Foto-Erkennung laden (mit Fortschritt), danach starten und mit einem Testbild prüfen */
export function modellHerunterladen(): Promise<void> {
  downloadLauf ??= (async () => {
    try {
      setze({ phase: 'laedt', geladen: 0, gesamt: 0, text: undefined })
      await navigator.storage?.persist?.().catch(() => false)
      const t = await bibliothek()
      await altesAufraeumen()
      const labels = labelsMitFoto()
      const ohneTextModell = !!(await vorberechnet(labels))
      const wasm = (t.env.backends.onnx as { wasm?: { wasmPaths?: { wasm?: string; mjs?: string } } }).wasm?.wasmPaths
      const dateien: [string, number][] = [
        [HF('config.json'), 5e3],
        [HF('preprocessor_config.json'), 1e3],
        [HF(`onnx/vision_model_${BILD_DTYPE}.onnx`), 72e6],
        ...(wasm?.wasm ? [[wasm.wasm, 27e6] as [string, number]] : []),
        ...(wasm?.mjs ? [[wasm.mjs, 5e4] as [string, number]] : []),
        ...(ohneTextModell ? [] : [
          [HF('tokenizer.json'), 2.2e6], [HF('tokenizer_config.json'), 1e3], [HF('special_tokens_map.json'), 1e3],
          [HF('onnx/text_model_fp16.onnx'), 127e6],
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
      const d = new Uint8ClampedArray(64 * 64 * 3).fill(200)
      await bildVektoren(m, [new m.t.RawImage(d, 64, 64, 3)])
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
  localStorage.removeItem(ALT_BEREIT)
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

// ── Erkennung ─────────────────────────────────────────────────────────

/** Bild-Vektoren für mehrere Ausschnitte (in kleinen Paketen, damit das Handy flüssig bleibt) */
async function bildVektoren(m: Modell, bilder: Bild[], weiter?: (fertig: number) => void): Promise<Float32Array[]> {
  const aus: Float32Array[] = []
  for (let i = 0; i < bilder.length; i += 4) {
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

/** Bild mit weißem Rand quadratisch machen: so sieht die KI das ganze Foto (nichts wird abgeschnitten) */
function quadratisch(t: Transformers, bild: Bild): Bild {
  const s = Math.max(bild.width, bild.height)
  const ch = bild.channels
  const d = new Uint8ClampedArray(s * s * ch).fill(255)
  const ox = Math.floor((s - bild.width) / 2), oy = Math.floor((s - bild.height) / 2)
  for (let y = 0; y < bild.height; y++) d.set(bild.data.subarray(y * bild.width * ch, (y + 1) * bild.width * ch), ((y + oy) * s + ox) * ch)
  return new t.RawImage(d, s, s, ch as 3)
}

async function zuschneiden(bild: Bild, a: { x: number; y: number; b: number; h: number }): Promise<Bild | undefined> {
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

/**
 * Foto erkennen. Ergebnis: sichere Treffer zuerst (mit geschätzter Menge),
 * danach weitere Möglichkeiten.
 */
export async function fotoErkennen(foto: Blob, status?: LadeStatus, anzahl = 7): Promise<FotoTreffer[]> {
  const m = await modellLaden(status)
  const { t } = m
  status?.({ phase: 'Suche Sachen auf dem Foto' })
  const bild = await t.RawImage.fromBlob(foto)
  const { regionen, vordergrund } = regionenFinden(bild.data, bild.width, bild.height, bild.channels)

  // Ausschnitte: ganzes Bild, 4 Viertel, 3×3-Raster, gefundene Bereiche
  const boxen: { x: number; y: number; b: number; h: number }[] = []
  for (const [x, y] of [[0, 0], [0.4, 0], [0, 0.4], [0.4, 0.4]]) boxen.push({ x, y, b: 0.6, h: 0.6 })
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) boxen.push({ x: i * 0.275, y: j * 0.275, b: 0.45, h: 0.45 })
  const anzahlRaster = boxen.length
  for (const r of regionen) boxen.push(ausschnittFuer(r, bild.width / bild.height))
  const bilder: Bild[] = [quadratisch(t, bild)]
  const herkunft: ('ganz' | 'raster' | 'bereich')[] = ['ganz']
  for (const [i, b] of boxen.entries()) {
    const c = await zuschneiden(bild, b)
    if (!c) continue
    bilder.push(c)
    herkunft.push(i < anzahlRaster ? 'raster' : 'bereich')
  }

  status?.({ phase: 'Erkenne', prozent: 0 })
  const vektoren = await bildVektoren(m, bilder, (f) => status?.({ phase: 'Erkenne', prozent: Math.round((f / bilder.length) * 100) }))

  // Punkte je Lebensmittel: bester Ausschnitt zählt (Top 3 je Ausschnitt)
  const n = m.labels.length
  const punkte = new Float32Array(n)
  const imGanzen = new Float32Array(n)
  vektoren.forEach((v, c) => {
    const p = wahrscheinlichkeiten(m, v)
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
    p: punkte[i],
    sicher: punkte[i] >= SICHER || (r === 0 && punkte[i] >= 0.15),
    beilage: imGanzen[i] < 0.05 && punkte[i] >= 0.2,
  }))
  const mg = mengen(liste, vordergrund)
  return liste.map((x, i) => ({ ...x, ...mg[i] }))
}
