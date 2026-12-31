import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { LEBENSMITTEL, LM_NACH_ID } from '../../src/erkennung/lebensmittel'
import { alkoholVon, volVon } from '../../src/erkennung/alkohol'
import { gruppeVon } from '../../src/erkennung/getraenkeGruppen'
import { baueIndex, textErkennen } from '../../src/erkennung/text'
import { suchen } from '../../src/erkennung/suche'
import { anteilSetzen, mischungAusClaude, mischungName, mischungRechnen, zutatDazu, zutatWeg } from '../../src/mischen'
import { antwortLesen, vorlageGetraenk } from '../../src/claudeApp'

const lm = (id: string) => LM_NACH_ID.get(id)!
const summe = (z: { anteil: number }[]) => z.reduce((a, x) => a + x.anteil, 0)
const fantaBerentzen = () => anteilSetzen(zutatDazu(zutatDazu([], lm('berentzen-apfel')), lm('fanta-rot')), 0, 10)

describe('Mischen', () => {
  it('10 % Berentzen + 90 % Fanta Rot in 300 ml', () => {
    const z = fantaBerentzen()
    expect(z.map((x) => x.anteil)).toEqual([10, 90])
    const r = mischungRechnen({ zutaten: z, ml: 300 })
    expect(r.komponenten.map((k) => k.menge)).toEqual([30, 270])
    expect(r.vol).toBeCloseTo(1.8)
    expect(r.alkoholG).toBeCloseTo(4.26, 2)
    expect(r.kcal).toBe(52 + 138)
    expect(mischungName(z)).toBe('Fanta Rot mit 10 % Berentzen Apfel')
  })
  it('drei Zutaten: Summe bleibt 100, Verhältnis bleibt auch nach ganz rechts und zurück', () => {
    let z = zutatDazu(fantaBerentzen(), lm('wodka'))
    expect(summe(z)).toBeCloseTo(100)
    const vorher = z[1].anteil / z[0].anteil
    z = anteilSetzen(anteilSetzen(z, 2, 99), 2, 20)
    expect(summe(z)).toBeCloseTo(100)
    expect(z[1].anteil / z[0].anteil).toBeCloseTo(vorher)
    expect(mischungRechnen({ zutaten: z, ml: 333 }).komponenten.reduce((a, k) => a + k.menge, 0)).toBe(333)
    expect(summe(zutatWeg(z, 1))).toBeCloseTo(100)
  })
  it('geänderte Vol-% ändern Alkohol und kcal', () => {
    const [z] = zutatDazu([], lm('wodka'))
    const a = mischungRechnen({ zutaten: [z], ml: 100 }), b = mischungRechnen({ zutaten: [{ ...z, vol: 47.5 }], ml: 100 })
    expect(b.kcal - a.kcal).toBe(55)
    expect(b.alkoholG).toBeGreaterThan(a.alkoholG)
  })
  it('liest ein Getränk von Claude', () => {
    expect(vorlageGetraenk()).toContain('alkohol_vol')
    const e = antwortLesen('```json\n{"name":"Mische","lebensmittel":[{"name":"Sprite","menge":240,"einheit":"ml","kcal":90,"eiweiss_g":0,"kohlenhydrate_g":22,"fett_g":0},{"name":"Hauslikör","menge":60,"einheit":"ml","kcal":120,"eiweiss_g":0,"kohlenhydrate_g":10,"fett_g":0,"alkohol_vol":25}],"sicherheit":"mittel","rueckfrage":null}\n```')
    const m = mischungAusClaude(e)!
    expect(m.ml).toBe(300)
    expect(m.zutaten.map((x) => Math.round(x.anteil))).toEqual([80, 20])
    expect(mischungRechnen(m)).toMatchObject({ kcal: 210 })
    expect(mischungRechnen(m).vol).toBeCloseTo(5)
  })
})

describe('Getränke-Datenbank', () => {
  it('keine doppelten ids, alle neuen Marken mit Vol-%', () => {
    const ids = LEBENSMITTEL.map((l) => l.id)
    expect(ids.length).toBe(new Set(ids).size)
    const ohne = LEBENSMITTEL.filter((l) => ['Schnaps & Likör', 'Longdrinks', 'Cocktails'].includes(gruppeVon(l) ?? '') && !volVon(l.id, l.name)).map((l) => l.id)
    expect(ohne).toEqual(['virgin-mojito'])
  })
  it('findet Berentzen und Fanta Rot, auch als Text', () => {
    expect(suchen('berentzen').filter((t) => t.lm.id.startsWith('berentzen')).length).toBe(8)
    expect(suchen('fanta rot')[0].lm.id).toBe('fanta-rot')
    const idx = baueIndex()
    for (const [t, id] of [['apfelkorn', 'berentzen-apfel'], ['captain morgan', 'captain-morgan'], ['bacardi cola', 'bacardi-cola'], ['jacky cola', 'whisky-cola'], ['fanta', 'fanta'], ['mett', 'hackfleisch'], ['aperol', 'aperol-spritz']])
      expect(textErkennen(t, idx).komponenten[0]?.lmId, t).toBe(id)
  })
})

describe('Speichern', () => {
  it('ein gemischtes Glas zählt als 1 Drink, auch aus „Zuletzt“ stimmt der Alkohol', async () => {
    const { db, mischungEintragen, favoritAlsLebensmittel, getraenkEintragen } = await import('../../src/db')
    const { komponenteAus } = await import('../../src/erkennung/text')
    const z = anteilSetzen(fantaBerentzen(), 0, 30)
    const r = mischungRechnen({ zutaten: z, ml: 300 })
    await mischungEintragen({ name: mischungName(z), komponenten: r.komponenten }, { datum: '2026-12-31', anzahl: 2 })
    const e = await db.eintraege.toArray()
    expect(e).toHaveLength(2)
    expect(e[0]).toMatchObject({ ml: 300, typ: 'Getränk', kcal: r.kcal })
    expect(alkoholVon(e[0]).drinks).toBe(1)
    expect(alkoholVon(e[0]).g).toBeCloseTo(r.alkoholG)
    const f = (await db.favoriten.toArray())[0]
    expect(f.vol).toBeCloseTo(5.4)
    await getraenkEintragen(komponenteAus(favoritAlsLebensmittel(f), 300), { datum: '2026-12-30' })
    const n = (await db.eintraege.where('datum').equals('2026-12-30').toArray())[0]
    expect(alkoholVon(n).g).toBeCloseTo(r.alkoholG, 1)
  })
})
