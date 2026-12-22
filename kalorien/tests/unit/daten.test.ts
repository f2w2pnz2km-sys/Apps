// Migration (DB-Version 4 → 5) und Sicherung hin und zurück – mit fake-indexeddb
import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import Dexie from 'dexie'

describe('Migration auf Version 5', () => {
  it('übernimmt alte Einträge, Fotos und Einstellungen', async () => {
    // alte Datenbank wie in der bisherigen App (Version 4)
    const alt = new Dexie('snapkcal')
    alt.version(1).stores({ eintraege: '++id, datum, zeitpunkt, typ', fotos: '++id', wasser: 'datum', einstellungen: 'id' })
    alt.version(2).stores({ favoriten: '++id, &schluessel, anzahl, zuletzt' })
    alt.version(3).stores({ gewicht: 'datum' })
    alt.version(4).stores({ eigene: '++id, &schluessel, name' })
    await alt.open()
    const fotoId = await alt.table('fotos').add({ blob: new Blob(['x'], { type: 'image/jpeg' }) })
    await alt.table('eintraege').bulkAdd([
      { zeitpunkt: 1, datum: '2026-01-01', typ: 'Mittag', name: 'Mit Foto', beschreibung: '', fotoId, kcal: 500, eiweiss_g: 1, kohlenhydrate_g: 1, fett_g: 1, quelle: 'Claude', korrigiert: false },
      { zeitpunkt: 2, datum: '2026-01-02', typ: 'Abend', name: 'Ohne Foto', beschreibung: '', kcal: 300, eiweiss_g: 1, kohlenhydrate_g: 1, fett_g: 1, quelle: 'manuell', korrigiert: false },
    ])
    await alt.table('einstellungen').put({ id: 'main', kcal_ziel: 1900, design: 'dunkel', proxy_url: '', proxy_token: '' })
    alt.close()

    const { db, ladeEinstellungen, fotoIdsVon } = await import('../../src/db')
    await db.open()
    expect(db.verno).toBe(5)
    const e = await db.eintraege.orderBy('zeitpunkt').toArray()
    expect(e).toHaveLength(2)
    expect(e[0].fotoIds).toEqual([fotoId])
    expect(fotoIdsVon(e[0])).toEqual([fotoId])
    expect(fotoIdsVon(e[1])).toEqual([])
    const s = await ladeEinstellungen()
    expect(s.kcal_ziel).toBe(1900)
    expect(s.design).toBe('dunkel')
    expect(s.auto_scan).toBe(true)
    expect(s.glaeser.length).toBeGreaterThan(0)
    // neue Tabellen gibt es
    expect(await db.vorlagen.count()).toBe(0)
    // neue Einstellungen bekommen Standardwerte
    expect(s).toMatchObject({ zielgewicht_kg: 0, wasser_eigen: false, bereich_an: true, bereich_von: 2800, bereich_bis: 3200 })
  })
})

describe('Sicherung', () => {
  it('hin und zurück mit allen Tabellen und Fotos', async () => {
    const { db } = await import('../../src/db')
    const { sicherungDaten, sicherungPruefen, sicherungEinspielen } = await import('../../src/sicherung')
    await db.vorlagen.add({ name: 'Mein Frühstück', typ: 'Frühstück', teile: [], erstellt: 1 })
    await db.tage.put({ datum: '2026-01-01', vollstaendig: true, notiz: 'Test' })
    const vorher = await sicherungDaten(true)
    const text = JSON.stringify(vorher)
    const v = sicherungPruefen(text)
    expect(v).toMatchObject({ eintraege: 2, fotos: 1, von: '2026-01-01', bis: '2026-01-02' })

    await db.eintraege.clear(); await db.vorlagen.clear(); await db.tage.clear(); await db.fotos.clear()
    expect(await sicherungEinspielen(v.daten)).toBe(2)
    expect(await db.eintraege.count()).toBe(2)
    expect((await db.vorlagen.toArray())[0].name).toBe('Mein Frühstück')
    expect((await db.tage.get('2026-01-01'))?.notiz).toBe('Test')
    const f = await db.fotos.toArray()
    expect(f).toHaveLength(1)
    expect(await f[0].blob.text()).toBe('x')
  })

  it('liest alte Sicherungen (Version 1, ein Foto pro Eintrag)', async () => {
    const { db } = await import('../../src/db')
    const { sicherungPruefen, sicherungEinspielen } = await import('../../src/sicherung')
    const alt = {
      app: 'snapkcal', version: 1, erstellt: '2025-05-01T10:00:00Z',
      eintraege: [
        { id: 7, zeitpunkt: 5, datum: '2025-04-30', typ: 'Snack', name: 'Apfel', beschreibung: '', fotoId: 3, kcal: 80, eiweiss_g: 0, kohlenhydrate_g: 20, fett_g: 0, quelle: 'Erkennung', korrigiert: false },
        { id: 8, zeitpunkt: 6, datum: '2025-04-30', typ: 'Snack', name: 'Birne', beschreibung: '', fotoId: 99, kcal: 90, eiweiss_g: 0, kohlenhydrate_g: 22, fett_g: 0, quelle: 'Erkennung', korrigiert: false },
      ],
      wasser: [{ datum: '2025-04-30', ml: 500 }],
      einstellungen: [{ id: 'main', kcal_ziel: 2100 }],
      favoriten: [], gewicht: [], eigene: [],
      fotos: [{ id: 3, data: 'data:image/jpeg;base64,' + btoa('foto') }],
    }
    const v = sicherungPruefen(JSON.stringify(alt))
    await sicherungEinspielen(v.daten)
    const e = await db.eintraege.toArray()
    expect(e.find((x) => x.name === 'Apfel')?.fotoIds).toEqual([3])
    expect(e.find((x) => x.name === 'Birne')?.fotoId).toBeUndefined() // Foto fehlte in der Sicherung
    const s = await db.einstellungen.get('main')
    expect(s?.kcal_ziel).toBe(2100)
    expect(s?.auto_scan).toBe(true) // neue Felder mit Standard
  })

  it('lehnt fremde Dateien ab', async () => {
    const { sicherungPruefen } = await import('../../src/sicherung')
    expect(() => sicherungPruefen('{"foo":1}')).toThrow(/keine SnapKcal/)
    expect(() => sicherungPruefen('kein json')).toThrow(/kein JSON/)
  })

  it('Löschen ist rückgängig machbar (mit Fotos)', async () => {
    const { db, eintraegeLoeschen } = await import('../../src/db')
    const fid = await db.fotos.add({ blob: new Blob(['y']) }) as number
    const id = await db.eintraege.add({ zeitpunkt: 9, datum: '2026-02-02', typ: 'Mittag', name: 'Weg', beschreibung: '', fotoId: fid, fotoIds: [fid], kcal: 1, eiweiss_g: 0, kohlenhydrate_g: 0, fett_g: 0, quelle: 'manuell', korrigiert: false }) as number
    const zurueck = await eintraegeLoeschen([id])
    expect(await db.eintraege.get(id)).toBeUndefined()
    expect(await db.fotos.get(fid)).toBeUndefined()
    await zurueck()
    expect((await db.eintraege.get(id))?.name).toBe('Weg')
    expect(await db.fotos.get(fid)).toBeDefined()
  })
})
