// Barcode → Open Food Facts (freie Lebensmitteldatenbank, kostenlos, kein Schlüssel)
import type { Lebensmittel } from './lebensmittel'
import { mikroAusOff } from '../mikro'
import { mikroErgaenzen, mikro100NachName } from '../mikroSchaetzen'
import { db, eigenesAlsLebensmittel } from '../db'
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

/** Barcode ist gültig, aber es gibt keine (brauchbaren) Daten dazu */
export class ProduktUnbekannt extends Error {}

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
    // selbst angelegt → aktuelle Werte nehmen, falls es inzwischen geändert wurde
    const eigenId = /^eigen:(\d+)$/.exec(lokal.lm.id)?.[1]
    const eigen = eigenId ? await db.eigene.get(Number(eigenId)).catch(() => undefined) : undefined
    return eigen ? eigenesAlsLebensmittel(eigen) : lokal.lm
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
  if (!j.status || !p) throw new ProduktUnbekannt('Produkt nicht in Open Food Facts gefunden')
  const lm = ausOff(sauber, p)
  if (!lm) throw new ProduktUnbekannt('Produkt gefunden, aber ohne Nährwerte')
  return lm
}

/** Open-Food-Facts-Produkt → Lebensmittel (undefined, wenn die Kalorien fehlen) */
export function ausOff(code: string, p: OffProdukt): Lebensmittel | undefined {
  const n = p.nutriments ?? {}
  let kcal = zahl(n['energy-kcal_100g'])
  if (!kcal && n['energy_100g']) kcal = zahl(n['energy_100g']) / 4.184 // kJ → kcal
  if (!kcal) return undefined
  const getraenk = (p.categories_tags ?? []).some((c) => c === 'en:beverages' || c.startsWith('en:drinks'))
  const packung = zahl(p.product_quantity)
  // Ohne Portionsangabe: kleine Packung (Becher, Riegel, Dose) = eine Portion, sonst 100 g bzw. ein Glas
  const portion = zahl(p.serving_quantity) || (packung && packung <= (getraenk ? 500 : 250) ? packung : getraenk ? 200 : 100)
  const name = [p.brands?.split(',')[0]?.trim(), p.product_name_de || p.product_name].filter(Boolean).join(' – ') || `Produkt ${code}`
  return {
    id: `off:${code}`, name, syn: [], clip: '', getraenk,
    kcal: Math.round(kcal), eiweiss: zahl(n.proteins_100g), kh: zahl(n.carbohydrates_100g), fett: zahl(n.fat_100g),
    portion: Math.min(portion, 1000), stueck: zahl(p.serving_quantity) || undefined,
    portionen: packung && packung !== portion ? [{ name: 'Packung', g: packung }] : undefined,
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
    if (!p.code || !(p.product_name_de || p.product_name)) continue
    const lm = ausOff(p.code, p)
    if (lm) liste.push({ ...lm, kategorie: 'Open Food Facts' })
  }
  return liste
}
