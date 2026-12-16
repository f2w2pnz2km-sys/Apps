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
import { BILD_DTYPE, HINTERGRUND, MODELL, ausInt8, schluesselFuer, textEintraege, textVektorenRechnen, zuInt8 } from './clipBasis'
import {
  analyseVerfeinern, bildVektoren, erkennen, leuchtKarte,
  type Abbruch, type Analyse, type FotoTreffer, type LeuchtKarte, type Modell, type ScanMeldung,
} from './fotoKern'

const EMB_KEY = `snapkcal-mclip-emb-v1-${MODELL}`
const BEREIT_KEY = `snapkcal-foto-bereit-${MODELL}`
const ALT_BEREIT = 'snapkcal-clip-bereit' // altes CLIP-Modell
const CACHE = 'transformers-cache' // derselbe Speicher, den die Bibliothek nutzt
const HF = (datei: string) => `https://huggingface.co/${MODELL}/resolve/main/${datei}`

export type { FotoTreffer } from './fotoKern'
export type LadeStatus = (info: { phase: string; prozent?: number }) => void

type Transformers = typeof import('@huggingface/transformers')

let laden: Promise<Modell> | undefined
let tModul: Promise<Transformers> | undefined
export const labelsMitFoto = () => LEBENSMITTEL.filter((l) => l.clip)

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
      // Gescannt wird im Web Worker – das Modell hier wieder freigeben (spart Speicher auf dem iPhone).
      // Fällt der Worker aus, lädt der Rückfall es bei Bedarf aus dem Browser-Speicher neu.
      if (typeof Worker !== 'undefined') {
        laden = undefined
        await (m.vision as unknown as { dispose?: () => Promise<unknown> }).dispose?.().catch(() => {})
      }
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
// Die eigentliche Rechnung steckt in fotoKern.ts. Hier: Hauptthread-Weg (Rückfall, wenn der
// Web Worker auf einem Gerät nicht zuverlässig läuft).

let letzteAnalyse: Analyse | undefined

/** Foto im Hauptthread erkennen (Rückfall). Ergebnis wie fotoErkennen. */
export async function fotoErkennenHier(foto: Blob, status?: (s: ScanMeldung) => void, abbruch?: Abbruch): Promise<FotoTreffer[]> {
  const m = await modellLaden(status)
  const { treffer, analyse } = await erkennen(m, foto, status, abbruch)
  letzteAnalyse = analyse
  return treffer
}

/** Leuchten im Hauptthread: sofort aus den vorhandenen Ausschnitten, optional verfeinert */
export async function leuchtenHier(idx: number[], fein: boolean, status?: (s: ScanMeldung) => void, abbruch?: Abbruch): Promise<LeuchtKarte[]> {
  const a = letzteAnalyse
  if (!a) return idx.map(() => null)
  if (fein) await analyseVerfeinern(await modellLaden(), a, status, abbruch)
  return idx.map((i) => leuchtKarte(a, i))
}

/** Alte Schnittstelle: Foto erkennen (Hauptthread) */
export async function fotoErkennen(foto: Blob, status?: LadeStatus): Promise<FotoTreffer[]> {
  return fotoErkennenHier(foto, status)
}

/** Text-Vektoren für den Worker (aus dem lokalen Speicher, sonst vorberechnet/neu) */
export async function textVektorenFuerWorker(status?: LadeStatus): Promise<Float32Array[]> {
  const t = await bibliothek()
  return textVektoren(t, labelsMitFoto(), status)
}
