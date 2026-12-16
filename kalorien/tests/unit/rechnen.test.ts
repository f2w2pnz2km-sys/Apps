import { describe, expect, it } from 'vitest'
import { komponenteAus, mitMenge, summieren } from '../../src/erkennung/text'
import { LM_NACH_ID } from '../../src/erkennung/lebensmittel'
import { summe } from '../../src/db'
import { mengenSumme, nameAus } from '../../src/speichern'
import { typNachUhrzeit } from '../../src/mahlzeit'
import { gewohnheiten } from '../../src/vorschlaege'
import { karteAuswerten, KARTE, leuchtKarte } from '../../src/erkennung/fotoKern'
import { qualitaetAusPixeln } from '../../src/erkennung/bildqualitaet'
import { weitereEinheiten } from '../../src/erkennung/suche'
import type { Eintrag } from '../../src/db'

describe('Nährwert-Summen', () => {
  it('summiert Bestandteile und rundet sinnvoll', () => {
    const lm = [...LM_NACH_ID.values()][0]
    const a = komponenteAus(lm, 150), b = komponenteAus(lm, 50)
    const s = summieren([a, b])
    expect(s.kcal).toBe(Math.round(a.kcal + b.kcal))
    expect(mitMenge(a, 300).kcal).toBe(Math.round(lm.kcal * 3))
  })
  it('Tagessumme über Einträge', () => {
    const e = (kcal: number) => ({ kcal, eiweiss_g: 1, kohlenhydrate_g: 2, fett_g: 3 }) as Eintrag
    expect(summe([e(100), e(250.5)])).toEqual({ kcal: 350.5, eiweiss_g: 2, kohlenhydrate_g: 4, fett_g: 6 })
  })
  it('Mengen getrennt nach g und ml, enthaltene zählen nicht', () => {
    const lm = [...LM_NACH_ID.values()][0]
    const k = [komponenteAus(lm, 100), { ...komponenteAus(lm, 50), enthalten: true }, { ...komponenteAus(lm, 330), einheit: 'ml' as const }]
    expect(mengenSumme(k)).toEqual({ gramm: 100, ml: 330 })
    expect(nameAus(k)).toBe(lm.name)
  })
})

describe('Alltag', () => {
  it('Mahlzeit nach Uhrzeit', () => {
    const u = { Frühstück: '08:00', Mittag: '12:30', Snack: '16:00', Abend: '19:00' }
    const um = (h: number, m = 0) => typNachUhrzeit(u, new Date(2026, 0, 1, h, m))
    expect(um(7)).toBe('Frühstück')
    expect(um(12)).toBe('Mittag')
    expect(um(16)).toBe('Snack')
    expect(um(19, 30)).toBe('Abend')
    expect(um(23)).toBe('Snack')
  })
  it('erkennt Gewohnheiten (gleiches Frühstück an mehreren Tagen)', () => {
    const e = (datum: string, name: string, typ: Eintrag['typ'] = 'Frühstück') => ({ datum, name, typ, kcal: 200, eiweiss_g: 0, kohlenhydrate_g: 0, fett_g: 0 }) as Eintrag
    const liste = [e('2026-01-01', 'Müsli'), e('2026-01-01', 'Kaffee'), e('2026-01-02', 'Kaffee'), e('2026-01-02', 'Müsli'), e('2026-01-03', 'Toast'), e('2026-01-03', 'Pizza', 'Abend')]
    const v = gewohnheiten(liste, 'Frühstück')
    expect(v[0].unter).toMatch(/Müsli|Kaffee/)
    expect(v[0].kcal).toBe(400)
    expect(v[0].anzahl).toBe(2)
    expect(gewohnheiten(liste, 'Abend')).toHaveLength(0)
  })
  it('Haushalts-Einheiten', () => {
    const lm = [...LM_NACH_ID.values()].find((l) => !l.getraenk)!
    expect(weitereEinheiten(lm).map((x) => x.name.split(' ')[0])).toEqual(['Scheibe', 'Handvoll', 'EL', 'TL', 'Glas', 'Teller'])
  })
})

describe('Leuchten ehrlich', () => {
  it('kein Leuchten, wenn alle Ausschnitte gleich sind', () => {
    const boxen = [{ x: 0, y: 0, b: 0.6, h: 0.6 }, { x: 0.4, y: 0.4, b: 0.6, h: 0.6 }]
    expect(leuchtKarte({ boxen, probs: [Float32Array.of(0.5), Float32Array.of(0.5)] }, 0)).toBeNull()
  })
  it('Leuchten links oben, wenn nur dort ein Treffer ist', () => {
    const boxen = [{ x: 0, y: 0, b: 0.4, h: 0.4 }, { x: 0.6, y: 0, b: 0.4, h: 0.4 }, { x: 0, y: 0.6, b: 0.4, h: 0.4 }, { x: 0.6, y: 0.6, b: 0.4, h: 0.4 }]
    const k = leuchtKarte({ boxen, probs: [Float32Array.of(0.8), Float32Array.of(0.02), Float32Array.of(0.03), Float32Array.of(0.02)] }, 0)
    expect(k).not.toBeNull()
    expect(k![1 * KARTE + 1]).toBeGreaterThan(0.9)
    expect(k![(KARTE - 2) * KARTE + KARTE - 2]).toBeLessThan(0.1)
  })
  it('zu schwacher Treffer → kein Leuchten', () => {
    const s = new Float32Array(KARTE * KARTE), z = new Float32Array(KARTE * KARTE).fill(1)
    s[0] = 0.1
    expect(karteAuswerten(s, z, 0.1)).toBeNull()
  })
})

describe('Bildqualität', () => {
  it('erkennt dunkle und unscharfe Bilder', () => {
    const w = 40, h = 40
    const dunkel = new Uint8ClampedArray(w * h * 4).fill(10)
    expect(qualitaetAusPixeln(dunkel, w, h).problem).toBe('dunkel')
    const flach = new Uint8ClampedArray(w * h * 4).fill(140)
    expect(qualitaetAusPixeln(flach, w, h).problem).toBe('unscharf')
    const schach = new Uint8ClampedArray(w * h * 4)
    for (let i = 0; i < w * h; i++) schach.fill(((i % w) + Math.floor(i / w)) % 2 ? 230 : 40, i * 4, i * 4 + 4)
    expect(qualitaetAusPixeln(schach, w, h).problem).toBeUndefined()
  })
})
