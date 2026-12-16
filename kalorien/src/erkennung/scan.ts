// Scan-Dienst für die Oberfläche: rechnet im Web Worker, fällt bei Problemen sauber
// auf den Hauptthread zurück (z. B. wenn ein iPhone den Worker nicht zuverlässig startet).
import { zuInt8 } from './clipBasis'
import { fotoErkennenHier, leuchtenHier, textVektorenFuerWorker } from './foto'
import { Abgebrochen, type Abbruch, type FotoTreffer, type LeuchtKarte, type ScanMeldung } from './fotoKern'
import type { AnWorker, VomWorker } from './fotoWorker'

const WORKER_AUS = 'snapkcal-worker-aus' // Gerät hatte Probleme mit dem Worker → direkt Hauptthread

let worker: Worker | undefined
let naechste = 1
let weg: 'worker' | 'hier' | undefined
const offen = new Map<number, { melde?: (s: ScanMeldung) => void; ok: (v: never) => void; fehler: (e: Error) => void }>()

function workerHolen(): Worker | undefined {
  if (worker) return worker
  try {
    if (localStorage.getItem(WORKER_AUS) === '1' || typeof Worker === 'undefined') return undefined
    worker = new Worker(new URL('./fotoWorker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<VomWorker>) => {
      const m = e.data
      const o = offen.get(m.id)
      if (!o) return
      if (m.typ === 'status') return o.melde?.(m.s)
      offen.delete(m.id)
      if (m.typ === 'fehler') o.fehler(m.abgebrochen ? new Abgebrochen() : new Error(m.text))
      else if (m.typ === 'treffer') o.ok(m.treffer as never)
      else o.ok(m.karten as never)
    }
    worker.onerror = (e) => {
      e.preventDefault?.()
      workerKaputt(new Error(e.message || 'Worker-Fehler'))
    }
    return worker
  } catch {
    return undefined
  }
}

function workerKaputt(e: Error) {
  worker?.terminate()
  worker = undefined
  for (const o of offen.values()) o.fehler(e)
  offen.clear()
}

function senden<T>(m: AnWorker, melde?: (s: ScanMeldung) => void, abbruch?: Abbruch): Promise<T> {
  const w = workerHolen()
  if (!w) return Promise.reject(new Error('kein Worker'))
  return new Promise<T>((ok, fehler) => {
    let zuletzt = Date.now()
    offen.set(m.id, { melde: (s) => { zuletzt = Date.now(); melde?.(s) }, ok: ok as (v: never) => void, fehler })
    let gemeldet = false
    const pruefen = window.setInterval(() => {
      if (!offen.has(m.id)) return clearInterval(pruefen)
      if (abbruch?.abgebrochen && !gemeldet) { gemeldet = true; w.postMessage({ typ: 'abbrechen', id: m.id } satisfies AnWorker) }
      // Wachhund: Worker meldet sich nicht mehr (z. B. vom System beendet) → Rückfall
      if (Date.now() - zuletzt > 60_000) { clearInterval(pruefen); workerKaputt(new Error('Worker antwortet nicht')) }
    }, 150)
    w.postMessage(m)
  })
}

/** Foto erkennen – im Worker, sonst im Hauptthread */
export async function scannen(foto: Blob, melde?: (s: ScanMeldung) => void, abbruch?: Abbruch): Promise<FotoTreffer[]> {
  if (weg !== 'hier' && workerHolen()) {
    try {
      const emb = await textVektorenFuerWorker(melde)
      if (abbruch?.abgebrochen) throw new Abgebrochen()
      const r = await senden<FotoTreffer[]>({ typ: 'start', id: naechste++, foto, text: zuInt8(emb), n: emb.length }, melde, abbruch)
      weg = 'worker'
      return r
    } catch (e) {
      if (e instanceof Abgebrochen) throw e
      // Worker lief nie erfolgreich → für dieses Gerät abschalten und hier rechnen
      if (weg !== 'worker') {
        try { localStorage.setItem(WORKER_AUS, '1') } catch { /* egal */ }
        workerKaputt(e as Error)
        weg = 'hier'
      } else throw e
    }
  }
  weg = 'hier'
  return fotoErkennenHier(foto, melde, abbruch)
}

/** Leucht-Karten für Treffer (idx = Label-Index). fein = zusätzliches Raster rechnen. */
export async function leuchten(idx: number[], fein: boolean, melde?: (s: ScanMeldung) => void, abbruch?: Abbruch): Promise<LeuchtKarte[]> {
  if (weg === 'worker') return senden<LeuchtKarte[]>({ typ: 'leuchten', id: naechste++, idx, fein }, melde, abbruch)
  return leuchtenHier(idx, fein, melde, abbruch)
}

/** Welcher Weg wird genutzt? (für Hilfe/Einstellungen) */
export const scanWeg = () => weg
