// Foto-Erkennung direkt auf dem Gerät (kein Server, keine Kosten).
//
// Verfahren: CLIP (Bild-Text-Modell von OpenAI, als ONNX für den Browser).
// 1. Für jedes Lebensmittel der Datenbank wird einmalig ein Text-Vektor
//    berechnet („a photo of french fries, a type of food.“) und gespeichert.
// 2. Pro Foto wird nur der Bild-Vektor berechnet und mit allen
//    Lebensmittel-Vektoren verglichen (Kosinus-Ähnlichkeit → Softmax).
// 3. Ergebnis: die wahrscheinlichsten Lebensmittel mit Prozentwert.
//
// Das Modell wird beim ersten Mal von Hugging Face geladen und danach vom
// Browser zwischengespeichert. Es erkennt WAS auf dem Foto ist, die MENGE
// kommt aus Text, Größenangabe oder typischer Portion.

import { LEBENSMITTEL, type Lebensmittel } from './lebensmittel'

const MODELL = 'Xenova/clip-vit-base-patch16'
const VORLAGEN = ['a photo of {}, a type of food.', 'a close-up photo of {} on a plate.']
const EMB_KEY = `snapkcal-clip-emb-v1-${MODELL}`

export interface FotoTreffer {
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

function normiere(v: Float32Array): Float32Array {
  let s = 0
  for (const x of v) s += x * x
  const n = Math.sqrt(s) || 1
  return v.map((x) => x / n)
}

function fortschritt(status: LadeStatus | undefined, phase: string) {
  return (info: { status: string; progress?: number }) => {
    if (info.status === 'progress_total' && typeof info.progress === 'number') status?.({ phase, prozent: Math.round(info.progress) })
  }
}

async function textVektoren(t: Transformers, labels: Lebensmittel[], status?: LadeStatus): Promise<Float32Array[]> {
  const gespeichert = localStorage.getItem(EMB_KEY)
  const schluessel = labels.map((l) => l.id + ':' + l.clip).join('|')
  if (gespeichert) {
    try {
      const o = JSON.parse(gespeichert) as { schluessel: string; emb: number[][] }
      if (o.schluessel === schluessel) return o.emb.map((e) => Float32Array.from(e))
    } catch {
      /* neu berechnen */
    }
  }
  status?.({ phase: 'Lade Text-Modell (einmalig)' })
  const tokenizer = await t.AutoTokenizer.from_pretrained(MODELL)
  const textModel = await t.CLIPTextModelWithProjection.from_pretrained(MODELL, {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: fortschritt(status, 'Lade Text-Modell (einmalig)'),
  })
  const emb: Float32Array[] = []
  const schritt = 16
  for (let i = 0; i < labels.length; i += schritt) {
    status?.({ phase: 'Lerne Lebensmittel (einmalig)', prozent: Math.round((i / labels.length) * 100) })
    const teil = labels.slice(i, i + schritt)
    // Mittelwert über mehrere Satzvorlagen → robustere Vektoren
    const summe = teil.map(() => new Float32Array(512))
    for (const v of VORLAGEN) {
      const eingabe = tokenizer(teil.map((l) => v.replace('{}', l.clip)), { padding: true, truncation: true })
      const { text_embeds } = await textModel(eingabe)
      const d = text_embeds.data as Float32Array
      const dim = text_embeds.dims[1]
      teil.forEach((_, j) => {
        const e = normiere(d.slice(j * dim, (j + 1) * dim))
        for (let k = 0; k < dim; k++) summe[j][k] += e[k]
      })
    }
    summe.forEach((s) => emb.push(normiere(s)))
  }
  await textModel.dispose()
  try {
    localStorage.setItem(EMB_KEY, JSON.stringify({ schluessel, emb: emb.map((e) => Array.from(e, (x) => Math.round(x * 1e4) / 1e4)) }))
  } catch {
    /* Speicher voll – dann beim nächsten Mal neu */
  }
  return emb
}

export function modellLaden(status?: LadeStatus): Promise<Modell> {
  if (!laden) {
    laden = (async () => {
      status?.({ phase: 'Starte Bilderkennung' })
      const t = await import('@huggingface/transformers')
      t.env.allowLocalModels = false
      t.env.useBrowserCache = true
      const labels = LEBENSMITTEL.filter((l) => l.clip)
      const textEmb = await textVektoren(t, labels, status)
      status?.({ phase: 'Lade Bild-Modell (einmalig)' })
      const processor = await t.AutoProcessor.from_pretrained(MODELL)
      const vision = await t.CLIPVisionModelWithProjection.from_pretrained(MODELL, {
        // quantisiert (~90 MB statt ~350 MB), läuft per WebAssembly auf jedem Handy
        dtype: 'q8',
        device: 'wasm',
        progress_callback: fortschritt(status, 'Lade Bild-Modell (einmalig)'),
      })
      status?.({ phase: 'Bereit', prozent: 100 })
      localStorage.setItem('snapkcal-clip-bereit', '1')
      return { t, processor, vision, labels, textEmb }
    })().catch((e) => {
      laden = undefined
      throw e
    })
  }
  return laden
}

export const modellWarSchonGeladen = () => localStorage.getItem('snapkcal-clip-bereit') === '1'

export async function fotoErkennen(foto: Blob, status?: LadeStatus, anzahl = 5): Promise<FotoTreffer[]> {
  const m = await modellLaden(status)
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
  return ex
    .map((e, i) => ({ lm: m.labels[i], p: e / sum }))
    .sort((a, b) => b.p - a.p)
    .slice(0, anzahl)
}
