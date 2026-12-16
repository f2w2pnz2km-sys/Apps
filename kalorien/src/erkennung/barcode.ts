// Barcode → Open Food Facts (freie Lebensmitteldatenbank, kostenlos, kein Schlüssel)
import type { Lebensmittel } from './lebensmittel'
import { mikroAusOff } from '../mikro'
import { mikroErgaenzen, mikro100NachName } from '../mikroSchaetzen'
import { db } from '../db'
// Barcode-Leser (WebAssembly) aus der App selbst laden statt von einem fremden Server → geht auch offline
import zxingWasm from 'zxing-wasm/reader/zxing_reader.wasm?url'

type Detektor = { detect: (q: ImageBitmapSource) => Promise<{ rawValue: string }[]> }
let detektorLaden: Promise<Detektor> | undefined
const FORMATE = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] as const

export function detektor(): Promise<Detektor> {
  detektorLaden ??= (async () => {
    const { BarcodeDetector, prepareZXingModule } = await import('barcode-detector/ponyfill')
    prepareZXingModule({ overrides: { locateFile: (pfad: string, prefix: string) => (pfad.endsWith('.wasm') ? zxingWasm : prefix + pfad) } })
    return new BarcodeDetector({ formats: [...FORMATE] }) as unknown as Detektor
  })().catch((e) => {
    detektorLaden = undefined
    throw e
  })
  return detektorLaden
}

export async function barcodeAusFoto(foto: Blob): Promise<string | undefined> {
  const d = await detektor()
  const bmp = await createImageBitmap(foto)
  try {
    const codes = await d.detect(bmp)
    return codes[0]?.rawValue
  } finally {
    bmp.close()
  }
}

/** Ein Videobild nach einem Barcode durchsuchen (Live-Kamera) */
export async function barcodeAusVideo(video: HTMLVideoElement): Promise<string | undefined> {
  if (video.readyState < 2 || !video.videoWidth) return undefined
  const d = await detektor()
  const codes = await d.detect(video)
  const c = codes.find((x) => /^\d{8,14}$/.test(x.rawValue))
  return c?.rawValue
}

interface OffProdukt {
  product_name?: string
  product_name_de?: string
  brands?: string
  serving_quantity?: number | string
  product_quantity?: number | string
  categories_tags?: string[]
  nutriments?: Record<string, number | string | undefined>
}

const zahl = (v: unknown) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

/** Produkt zum Barcode: erst lokal gemerkt (offline), dann Open Food Facts – gefundene Produkte werden gemerkt */
export async function produktLaden(code: string): Promise<Lebensmittel> {
  const sauber = code.replace(/\D/g, '')
  if (sauber.length < 8) throw new Error('Barcode zu kurz')
  const lokal = await db.produkte.get(sauber).catch(() => undefined)
  if (lokal) {
    void db.produkte.update(sauber, { zuletzt: Date.now() })
    return lokal.lm
  }
  if (!navigator.onLine) throw new Error('Offline – dieses Produkt ist noch nicht gespeichert. Nummer merken oder später nochmal scannen.')
  const lm = await produktOnline(sauber)
  await db.produkte.put({ code: sauber, lm, zuletzt: Date.now() }).catch(() => {})
  return lm
}

async function produktOnline(sauber: string): Promise<Lebensmittel> {
  const felder = 'product_name,product_name_de,brands,serving_quantity,product_quantity,categories_tags,nutriments'
  const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${sauber}.json?fields=${felder}`)
  if (!r.ok && r.status !== 404) throw new Error(`Open Food Facts nicht erreichbar (${r.status})`)
  const j = (await r.json()) as { status?: number; product?: OffProdukt }
  const p = j.product
  if (!j.status || !p) throw new Error('Produkt nicht in Open Food Facts gefunden')
  const n = p.nutriments ?? {}
  let kcal = zahl(n['energy-kcal_100g'])
  if (!kcal && n['energy_100g']) kcal = zahl(n['energy_100g']) / 4.184 // kJ → kcal
  if (!kcal) throw new Error('Produkt gefunden, aber ohne Nährwerte')
  const getraenk = (p.categories_tags ?? []).some((c) => c === 'en:beverages' || c.startsWith('en:drinks'))
  const portion = zahl(p.serving_quantity) || zahl(p.product_quantity) || 100
  const name = [p.brands?.split(',')[0]?.trim(), p.product_name_de || p.product_name].filter(Boolean).join(' – ') || `Produkt ${sauber}`
  return {
    id: `off:${sauber}`, name, syn: [], clip: '', getraenk,
    kcal: Math.round(kcal), eiweiss: zahl(n.proteins_100g), kh: zahl(n.carbohydrates_100g), fett: zahl(n.fat_100g),
    portion: Math.min(portion, 1000), stueck: zahl(p.serving_quantity) || undefined,
    // Was der Hersteller nicht angibt (meist Vitamine/Mineralstoffe), kommt als Richtwert aus der Datenbank
    mikro: mikroErgaenzen(mikroAusOff(n), mikro100NachName(p.product_name_de || p.product_name || '')),
  }
}

/** Textsuche in Open Food Facts (für Markenprodukte, die nicht in der App-Datenbank sind).
 *  Kostenlos; OFF bittet um sparsame Nutzung, deshalb nur auf Knopfdruck. */
export async function produkteSuchen(text: string): Promise<Lebensmittel[]> {
  const felder = 'code,product_name,product_name_de,brands,serving_quantity,product_quantity,categories_tags,nutriments'
  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(text)}&search_simple=1&action=process&json=1&page_size=20&lc=de&cc=de&fields=${felder}`
  const r = await fetch(url)
  if (!r.ok) throw new Error(`Open Food Facts nicht erreichbar (${r.status})`)
  const j = (await r.json()) as { products?: (OffProdukt & { code?: string })[] }
  const liste: Lebensmittel[] = []
  for (const p of j.products ?? []) {
    const n = p.nutriments ?? {}
    let kcal = zahl(n['energy-kcal_100g'])
    if (!kcal && n['energy_100g']) kcal = zahl(n['energy_100g']) / 4.184
    const name = [p.brands?.split(',')[0]?.trim(), p.product_name_de || p.product_name].filter(Boolean).join(' – ')
    if (!kcal || !name || !p.code) continue
    const getraenk = (p.categories_tags ?? []).some((c) => c === 'en:beverages' || c.startsWith('en:drinks'))
    const portion = zahl(p.serving_quantity) || zahl(p.product_quantity) || 100
    liste.push({
      id: `off:${p.code}`, name, syn: [], clip: '', getraenk, kategorie: 'Open Food Facts',
      kcal: Math.round(kcal), eiweiss: zahl(n.proteins_100g), kh: zahl(n.carbohydrates_100g), fett: zahl(n.fat_100g),
      portion: Math.min(portion, 1000), stueck: zahl(p.serving_quantity) || undefined,
      portionen: zahl(p.product_quantity) && zahl(p.product_quantity) !== portion ? [{ name: 'Packung', g: zahl(p.product_quantity) }] : undefined,
      mikro: mikroErgaenzen(mikroAusOff(n), mikro100NachName(p.product_name_de || p.product_name || '')),
    })
  }
  return liste
}
