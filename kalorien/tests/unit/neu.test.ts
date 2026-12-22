// Tagesziel, Fasten-Uhr, Prognose, Nährstoff-Bericht
import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { STANDARD_EINSTELLUNGEN, db, favoritMerken, kartenErgaenzen, type Eintrag, type Einstellungen, type Gewicht } from '../../src/db'
import { mitBerechnetenZielen } from '../../src/bedarf'
import { bereich, zielFuerTag } from '../../src/tagesziel'
import { dauerText, fastenStand } from '../../src/fasten'
import { prognose, trendProWoche } from '../../src/prognose'
import { naehrstoffBericht } from '../../src/naehrstoffBericht'
import { ausOff } from '../../src/erkennung/barcode'
import { LM_NACH_ID } from '../../src/erkennung/lebensmittel'
import { tagVerschieben } from '../../src/ui/format'

const profil: Einstellungen = { ...STANDARD_EINSTELLUNGEN, geschlecht: 'm', groesse_cm: 180, gewicht_kg: 85, geburtsdatum: '1995-05-05', aktivitaet: 1.55, ziel: 'abnehmen', kcal_ziel: 2300, kohlenhydrate_ziel_g: 250 }
const essen = (datum: string, kcal: number, mehr: Partial<Eintrag> = {}) => ({ datum, kcal, name: 'Test', typ: 'Mittag', eiweiss_g: 0, kohlenhydrate_g: 0, fett_g: 0, zeitpunkt: 0, ...mehr }) as Eintrag
// 2026-01-05 ist ein Montag
const MO = '2026-01-05', DI = '2026-01-06', MI = '2026-01-07'

describe('Tagesziel', () => {
  const genau = { ...profil, bereich_an: false }
  it('Kalorienbereich: Standard 2.800–3.200, unsinnige Werte zählen nicht', () => {
    expect(bereich(profil)).toEqual({ von: 2800, bis: 3200 })
    expect(bereich(genau)).toBeUndefined()
    expect(bereich({ ...profil, bereich_bis: 2000 })).toBeUndefined()
    // Kohlenhydrate passen zur Mitte des Bereichs; Wochen-Budget spielt keine Rolle
    expect(zielFuerTag({ ...profil, wochen_budget: true }, MI, MO, [essen(DI, 9000)])).toMatchObject({ kcal: 3000, ausgleich: 0, kohlenhydrate_g: 425 })
  })
  it('ohne Bereich genau das Grundziel', () => {
    expect(zielFuerTag(genau, MI, MO, [])).toMatchObject({ kcal: 2300, ausgleich: 0, kohlenhydrate_g: 250 })
  })
  it('Wochen-Budget: leere Tage zählen neutral, Ausreißer werden verteilt', () => {
    const e = { ...genau, wochen_budget: true }
    expect(zielFuerTag(e, MI, MO, [])).toMatchObject({ kcal: 2300, leereTage: 2 })
    expect(zielFuerTag(e, MI, MO, [essen(DI, 2800)])).toMatchObject({ kcal: 2200, ausgleich: -100, leereTage: 1 })
    expect(zielFuerTag(e, MI, MO, [essen(MO, 100), essen(DI, 100)]).kcal).toBeLessThanOrEqual(2300 * 1.3)
  })
})

describe('Ziele', () => {
  it('Neu berechnen ist stabil (keine Speicher-Schleife) und lässt eigenes Wasserziel stehen', () => {
    const e = { ...profil, ziele_auto: true, wasser_eigen: true, wasser_ziel_ml: 1234 }
    const a = mitBerechnetenZielen(e)
    expect(a.wasser_ziel_ml).toBe(1234)
    expect(mitBerechnetenZielen(a)).toEqual(a)
    expect(mitBerechnetenZielen({ ...e, wasser_eigen: false }).wasser_ziel_ml).not.toBe(1234)
  })
  it('neue Karten kommen in die gespeicherte Reihenfolge, alte Wahl bleibt', () => {
    const k = kartenErgaenzen([{ id: 'wasser', an: false }, { id: 'bilanz', an: true }, { id: 'mahlzeiten', an: true }])
    expect(k.find((x) => x.id === 'wasser')?.an).toBe(false)
    expect(k.find((x) => x.id === 'fasten')?.an).toBe(true)
    expect(new Set(k.map((x) => x.id)).size).toBe(k.length)
    expect(k.findIndex((x) => x.id === 'wasser')).toBeLessThan(k.findIndex((x) => x.id === 'bilanz'))
  })
})

describe('Fasten-Uhr', () => {
  const H = 3600_000, T = new Date('2026-01-07T12:00:00').getTime()
  it('zählt ab der letzten Mahlzeit, schwarzer Kaffee zählt nicht', () => {
    const s = fastenStand([{ zeitpunkt: T - 16 * H, kcal: 600 }, { zeitpunkt: T - 22 * H, kcal: 500 }, { zeitpunkt: T - 2 * H, kcal: 4 }], 16, T)!
    expect(s.letzte).toBe(T - 16 * H)
    expect(s.ziel).toBe(T)
  })
  it('ohne aktuelle Einträge nichts', () => {
    expect(fastenStand([], 16, T)).toBeUndefined()
    expect(fastenStand([{ zeitpunkt: T - 50 * H, kcal: 500 }], 16, T)).toBeUndefined()
  })
  it('Dauer lesbar', () => { expect(dauerText(65 * 60_000)).toBe('1 h 05 min'); expect(dauerText(59 * 60_000)).toBe('59 min') })
})

describe('Prognose', () => {
  const HEUTE = '2026-03-01'
  const reihe = (proTag: number, n = 28): Gewicht[] => Array.from({ length: n }, (_, i) => ({ datum: tagVerschieben(HEUTE, i - n + 1), kg: 90 + proTag * i }))
  it('misst den Trend pro Woche', () => { expect(trendProWoche(reihe(-0.1), HEUTE)).toBeCloseTo(-0.7, 5) })
  it('rechnet Datum aus dem Trend', () => {
    const p = prognose(reihe(-0.1), { zielgewicht_kg: 80, ziel: 'abnehmen' }, HEUTE)!
    expect(p.art).toBe('trend')
    expect(p.datum! > HEUTE).toBe(true)
  })
  it('zu wenig Wiegungen → nach Plan; falsche Richtung; erreicht', () => {
    expect(prognose(reihe(0, 2), { zielgewicht_kg: 80, ziel: 'abnehmen' }, HEUTE)?.art).toBe('plan')
    // mit Kalorienbereich gibt es keinen Plan → kein erfundenes Datum
    expect(prognose(reihe(0, 2), { zielgewicht_kg: 80, ziel: 'abnehmen', bereich_an: true }, HEUTE)).toMatchObject({ art: 'zu-wenig' })
    expect(prognose(reihe(0.1), { zielgewicht_kg: 80, ziel: 'abnehmen' }, HEUTE)?.art).toBe('falsche-richtung')
    expect(prognose(reihe(0), { zielgewicht_kg: 80, ziel: 'abnehmen' }, HEUTE)?.art).toBe('unklar')
    expect(prognose(reihe(-0.1), { zielgewicht_kg: 89, ziel: 'abnehmen' }, HEUTE)?.art).toBe('erreicht')
    expect(prognose(reihe(-0.1), { zielgewicht_kg: 0, ziel: 'abnehmen' }, HEUTE)).toBeUndefined()
  })
})

describe('Nährstoff-Bericht', () => {
  it('findet zu viel und zu wenig', () => {
    const cola = [...LM_NACH_ID.values()].find((l) => l.name === 'Cola')!
    const liste = Array.from({ length: 3 }, (_, i) => essen(tagVerschieben(MO, i), 840, { name: 'Cola', mikro: { zuc: 212 } }))
    expect(cola).toBeDefined()
    const b = naehrstoffBericht(liste, 3, 'm')!
    expect(b.viel[0].n.key).toBe('zuc')
    expect(b.wenig.length).toBeGreaterThan(0)
    expect(b.wenig.some((w) => w.n.key === 'vD')).toBe(false)
  })
  it('leer → nichts', () => { expect(naehrstoffBericht([], 0, 'm')).toBeUndefined() })
})

describe('Barcode-Daten', () => {
  const n = { 'energy-kcal_100g': 370, proteins_100g: 10, carbohydrates_100g: 60, fat_100g: 7 }
  it('große Packung ohne Portionsangabe → 100 g, Packung wählbar', () => {
    const lm = ausOff('1', { product_name: 'Haferflocken', product_quantity: 500, nutriments: n })!
    expect(lm.portion).toBe(100)
    expect(lm.portionen).toEqual([{ name: 'Packung', g: 500 }])
  })
  it('Becher = eine Portion; kJ wird umgerechnet; ohne kcal nichts', () => {
    expect(ausOff('2', { product_name: 'Joghurt', product_quantity: 150, nutriments: n })?.portion).toBe(150)
    expect(ausOff('3', { product_name: 'X', nutriments: { energy_100g: 418.4 } })?.kcal).toBe(100)
    expect(ausOff('4', { product_name: 'X', nutriments: {} })).toBeUndefined()
  })
})

describe('Häufig gegessen', () => {
  it('Bearbeiten zählt nicht als nochmal gegessen', async () => {
    const e = essen(MO, 200, { name: 'Zählprobe', gramm: 100 })
    await favoritMerken(e); await favoritMerken(e)
    await favoritMerken({ ...e, kcal: 250 }, { zaehlen: false })
    const f = (await db.favoriten.toArray()).find((x) => x.name === 'Zählprobe')
    expect(f).toMatchObject({ anzahl: 2, kcal: 250 })
  })
})
