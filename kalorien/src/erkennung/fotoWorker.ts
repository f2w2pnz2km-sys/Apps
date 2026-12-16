// Web Worker: Foto-Erkennung abseits des Hauptthreads, damit Scan-Animation und Tippen flüssig bleiben.
// Lädt das Modell aus demselben Browser-Speicher wie der Download (kein zweiter Download).
import { BILD_DTYPE, MODELL, ausInt8 } from './clipBasis'
import { LEBENSMITTEL } from './lebensmittel'
import { analyseVerfeinern, erkennen, leuchtKarte, Abgebrochen, type Abbruch, type Analyse, type Modell, type ScanMeldung } from './fotoKern'

export type AnWorker =
  | { typ: 'start'; id: number; foto: Blob; text: Int8Array; n: number }
  | { typ: 'leuchten'; id: number; idx: number[]; fein: boolean }
  | { typ: 'abbrechen'; id: number }

export type VomWorker =
  | { typ: 'status'; id: number; s: ScanMeldung }
  | { typ: 'treffer'; id: number; treffer: import('./fotoKern').FotoTreffer[] }
  | { typ: 'leuchten'; id: number; karten: (Float32Array | null)[] }
  | { typ: 'fehler'; id: number; text: string; abgebrochen?: boolean }

const scope = self as unknown as { postMessage: (m: VomWorker) => void; onmessage: ((e: MessageEvent<AnWorker>) => void) | null }

let modell: Promise<Modell> | undefined
let analyse: Analyse | undefined
const abbrueche = new Map<number, Abbruch>()

function laden(text: Int8Array, n: number, melde: (s: ScanMeldung) => void): Promise<Modell> {
  modell ??= (async () => {
    melde({ phase: 'Starte Bilderkennung' })
    const t = await import('@huggingface/transformers')
    t.env.allowLocalModels = false
    t.env.useBrowserCache = true
    const processor = await t.AutoProcessor.from_pretrained(MODELL)
    let vision
    try {
      vision = await t.CLIPVisionModelWithProjection.from_pretrained(MODELL, { dtype: BILD_DTYPE, device: 'wasm' })
    } catch {
      vision = await t.CLIPVisionModelWithProjection.from_pretrained(MODELL, { dtype: 'fp32', device: 'wasm' })
    }
    const labels = LEBENSMITTEL.filter((l) => l.clip)
    return { t, processor, vision, labels, textEmb: ausInt8(text, n) }
  })().catch((e) => {
    modell = undefined
    throw e
  })
  return modell
}

scope.onmessage = async (e) => {
  const m = e.data
  if (m.typ === 'abbrechen') {
    const a = abbrueche.get(m.id)
    if (a) a.abgebrochen = true
    return
  }
  const abbruch: Abbruch = { abgebrochen: false }
  abbrueche.set(m.id, abbruch)
  const melde = (s: ScanMeldung) => scope.postMessage({ typ: 'status', id: m.id, s })
  try {
    if (m.typ === 'start') {
      const mod = await laden(m.text, m.n, melde)
      const r = await erkennen(mod, m.foto, melde, abbruch)
      analyse = r.analyse
      scope.postMessage({ typ: 'treffer', id: m.id, treffer: r.treffer })
    } else if (m.typ === 'leuchten') {
      if (!analyse || !modell) return scope.postMessage({ typ: 'leuchten', id: m.id, karten: m.idx.map(() => null) })
      if (m.fein) await analyseVerfeinern(await modell, analyse, melde, abbruch)
      scope.postMessage({ typ: 'leuchten', id: m.id, karten: m.idx.map((i) => leuchtKarte(analyse!, i)) })
    }
  } catch (err) {
    scope.postMessage({ typ: 'fehler', id: m.id, text: err instanceof Error ? err.message : String(err), abgebrochen: err instanceof Abgebrochen })
  } finally {
    abbrueche.delete(m.id)
  }
}
