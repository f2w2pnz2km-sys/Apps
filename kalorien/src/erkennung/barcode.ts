// Barcode → Open Food Facts (freie Lebensmitteldatenbank, kostenlos, kein Schlüssel)
import type { Lebensmittel } from './lebensmittel'
import { mikroAusOff } from '../mikro'
import { mikroErgaenzen, mikro100NachName } from '../mikroSchaetzen'

export async function barcodeAusFoto(foto: Blob): Promise<string | undefined> {
  const { BarcodeDetector } = await import('barcode-detector/ponyfill')
  const detector = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] })
  const bmp = await createImageBitmap(foto)
  try {
    const codes = await detector.detect(bmp)
    return codes[0]?.rawValue
  } finally {
    bmp.close()
  }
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

export async function produktLaden(code: string): Promise<Lebensmittel> {
  const sauber = code.replace(/\D/g, '')
  if (sauber.length < 8) throw new Error('Barcode zu kurz')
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
