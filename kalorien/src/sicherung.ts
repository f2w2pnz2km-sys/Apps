// Sicherung (JSON) erstellen und einspielen – alte Sicherungen (Version 1) bleiben lesbar.
import { datumKey, db, STANDARD_EINSTELLUNGEN, type Eintrag } from './db'

export const SICHERUNG_VERSION = 2

export interface SicherungsDaten {
  app: 'snapkcal'
  version: number
  erstellt: string
  eintraege: Eintrag[]
  wasser?: unknown[]
  einstellungen?: unknown[]
  favoriten?: unknown[]
  gewicht?: unknown[]
  eigene?: unknown[]
  // seit Version 2
  tage?: unknown[]
  vorlagen?: unknown[]
  produkte?: unknown[]
  fotos?: { id: number; data: string }[]
}

export async function blobZuDataUrl(b: Blob): Promise<string> {
  const u8 = new Uint8Array(await b.arrayBuffer())
  let bin = ''
  for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode(...u8.subarray(i, i + 0x8000))
  return `data:${b.type || 'application/octet-stream'};base64,${btoa(bin)}`
}

async function dataUrlZuBlob(d: string): Promise<Blob> {
  const [kopf, daten] = d.split(',')
  const typ = /data:([^;]+)/.exec(kopf)?.[1] ?? 'image/jpeg'
  const bin = atob(daten ?? '')
  const u8 = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i)
  return new Blob([u8], { type: typ })
}

export async function sicherungDaten(mitFotos: boolean): Promise<SicherungsDaten> {
  const fotos = mitFotos
    ? await Promise.all((await db.fotos.toArray()).map(async (f) => ({ id: f.id!, data: await blobZuDataUrl(f.blob) })))
    : []
  return {
    app: 'snapkcal',
    version: SICHERUNG_VERSION,
    erstellt: new Date().toISOString(),
    eintraege: await db.eintraege.toArray(),
    wasser: await db.wasser.toArray(),
    einstellungen: await db.einstellungen.toArray(),
    favoriten: await db.favoriten.toArray(),
    gewicht: await db.gewicht.toArray(),
    eigene: await db.eigene.toArray(),
    tage: await db.tage.toArray(),
    vorlagen: await db.vorlagen.toArray(),
    produkte: await db.produkte.toArray(),
    fotos,
  }
}

/** Datei prüfen und Vorschau berechnen (noch nichts ändern) */
export function sicherungPruefen(text: string): { daten: SicherungsDaten; eintraege: number; fotos: number; von?: string; bis?: string; erstellt?: string } {
  let d: SicherungsDaten
  try {
    d = JSON.parse(text)
  } catch {
    throw new Error('Die Datei ist keine gültige Sicherung (kein JSON).')
  }
  if (d?.app !== 'snapkcal' || !Array.isArray(d.eintraege)) throw new Error('Das ist keine SnapKcal-Sicherung.')
  const daten = d.eintraege.map((e) => e.datum).filter(Boolean).sort()
  return { daten: d, eintraege: d.eintraege.length, fotos: d.fotos?.length ?? 0, von: daten[0], bis: daten[daten.length - 1], erstellt: d.erstellt }
}

/** Alle Daten durch die Sicherung ersetzen */
export async function sicherungEinspielen(d: SicherungsDaten): Promise<number> {
  const fotos = await Promise.all((d.fotos ?? []).map(async (f) => ({ id: f.id, blob: await dataUrlZuBlob(f.data) })))
  const fotoIdsDa = new Set(fotos.map((f) => f.id))
  const eintraege = d.eintraege.map((e) => {
    // Fotos, die nicht mitgesichert wurden, weglassen – Eintrag bleibt
    const ids = (e.fotoIds?.length ? e.fotoIds : e.fotoId ? [e.fotoId] : []).filter((id) => fotoIdsDa.has(id))
    return { ...e, fotoIds: ids.length ? ids : undefined, fotoId: ids[0] }
  })
  const tabellen = [db.eintraege, db.fotos, db.wasser, db.einstellungen, db.favoriten, db.gewicht, db.eigene, db.tage, db.vorlagen, db.produkte]
  await db.transaction('rw', tabellen, async () => {
    await Promise.all(tabellen.filter((t) => t !== db.einstellungen).map((t) => t.clear()))
    await db.fotos.bulkPut(fotos)
    await db.eintraege.bulkPut(eintraege)
    await db.wasser.bulkPut((d.wasser ?? []) as never[])
    await db.favoriten.bulkPut((d.favoriten ?? []) as never[])
    await db.gewicht.bulkPut((d.gewicht ?? []) as never[])
    await db.eigene.bulkPut((d.eigene ?? []) as never[])
    await db.tage.bulkPut((d.tage ?? []) as never[])
    await db.vorlagen.bulkPut((d.vorlagen ?? []) as never[])
    await db.produkte.bulkPut((d.produkte ?? []) as never[])
    const e0 = d.einstellungen?.[0] as Record<string, unknown> | undefined
    if (e0) await db.einstellungen.put({ ...STANDARD_EINSTELLUNGEN, ...e0, id: 'main' })
  })
  return eintraege.length
}

export function herunterladen(inhalt: BlobPart, typ: string, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([inhalt], { type: typ }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000) // iOS fragt erst nach, die Datei muss so lange da sein
}

export const heuteStr = () => datumKey()

/** Sicherung als Datei speichern (und merken, wann). Gibt false zurück, wenn abgebrochen wurde.
 *  Als Home-Bildschirm-App auf dem iPhone über das Teilen-Menü („In Dateien sichern“), sonst als Download. */
export async function sicherungSpeichern(mitFotos: boolean): Promise<boolean> {
  const inhalt = JSON.stringify(await sicherungDaten(mitFotos))
  const name = `snapkcal-sicherung-${heuteStr()}.json`
  const datei = new File([inhalt], name, { type: 'application/json' })
  let geteilt = false
  if ((navigator as Navigator & { standalone?: boolean }).standalone && navigator.canShare?.({ files: [datei] })) {
    try {
      await navigator.share({ files: [datei] })
      geteilt = true
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false
      // z. B. Tipp zu lange her (große Sicherung) → normaler Download
    }
  }
  if (!geteilt) herunterladen(inhalt, 'application/json', name)
  const e = await db.einstellungen.get('main')
  await db.einstellungen.put({ ...STANDARD_EINSTELLUNGEN, ...e, id: 'main', letzte_sicherung: Date.now() })
  return true
}

export async function csvExport() {
  const kopf = ['datum', 'uhrzeit', 'typ', 'name', 'beschreibung', 'gramm', 'ml', 'kcal', 'eiweiss_g', 'kohlenhydrate_g', 'fett_g', 'quelle', 'ki_sicherheit', 'korrigiert']
  const esc = (v: unknown) => {
    const s = v === undefined || v === null ? '' : String(v)
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const zeilen = (await db.eintraege.orderBy('zeitpunkt').toArray()).map((e) =>
    [
      e.datum,
      new Date(e.zeitpunkt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }),
      e.typ, e.name, e.beschreibung, e.gramm, e.ml, e.kcal, e.eiweiss_g, e.kohlenhydrate_g, e.fett_g,
      e.quelle, e.ki_sicherheit, e.korrigiert ? 'ja' : 'nein',
    ].map(esc).join(';'),
  )
  herunterladen('﻿' + [kopf.join(';'), ...zeilen].join('\n'), 'text/csv;charset=utf-8', `snapkcal-export-${heuteStr()}.csv`)
}
