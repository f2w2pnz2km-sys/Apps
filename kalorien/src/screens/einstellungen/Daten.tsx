// Daten: Speicher nach Fotos, Modell und Einträgen; alte Fotos löschen (Einträge bleiben);
// Sicherung, Einspielen mit Vorschau, CSV, alles löschen.
import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { allesLoeschen, db, ladeEinstellungen, type Eintrag, type Foto } from '../../db'
import { modellGroesse } from '../../erkennung/foto'
import { csvExport, sicherungEinspielen, sicherungPruefen, sicherungSpeichern } from '../../sicherung'
import { ListeGruppe, ListeZeile } from '../../ui/Liste'
import { frage, menue } from '../../ui/dialoge'
import { fehlerText, toast, toastRueckgaengig } from '../../ui/toast'
import { fmt, tagVerschieben, zuDatum } from '../../ui/format'
import { datumKey } from '../../db'

const mb = (b: number) => (b < 1e6 ? `${fmt(b / 1e3)} KB` : `${fmt(b / 1e6, b < 1e7 ? 1 : 0)} MB`)
const datumText = (t?: string) => (t ? zuDatum(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' }) : '–')

export default function Daten() {
  const [groessen, setGroessen] = useState<{ fotos: number; modell: number; eintraege: number; gesamt?: number; quote?: number; dauerhaft: boolean }>()
  const [neu, setNeu] = useState(0)
  const anzahl = useLiveQuery(async () => ({ eintraege: await db.eintraege.count(), fotos: await db.fotos.count() }), [])
  const einst = useLiveQuery(ladeEinstellungen)
  const dateiRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let weg = false
    ;(async () => {
      let fotos = 0
      await db.fotos.each((f) => { fotos += f.blob.size })
      let eintraege = 0
      await db.eintraege.each((e) => { eintraege += JSON.stringify(e).length })
      const modell = await modellGroesse()
      const est = await navigator.storage?.estimate?.()
      const dauerhaft = (await navigator.storage?.persisted?.()) ?? false
      if (!weg) setGroessen({ fotos, modell, eintraege, gesamt: est?.usage, quote: est?.quota, dauerhaft })
    })()
    return () => { weg = true }
  }, [neu])

  async function alteFotosLoeschen() {
    const w = await menue('Alte Fotos löschen', [
      { label: 'Älter als 30 Tage', wert: '30' },
      { label: 'Älter als 90 Tage', wert: '90' },
      { label: 'Älter als 1 Jahr', wert: '365' },
      { label: 'Alle Fotos', wert: 'alle', gefahr: true },
    ], 'Die Einträge bleiben, nur die Fotos verschwinden.')
    if (!w) return
    const grenze = w === 'alle' ? '9999-12-31' : tagVerschieben(datumKey(), -Number(w))
    const betroffen = (await db.eintraege.where('datum').below(grenze).toArray()).filter((e) => e.fotoId || e.fotoIds?.length)
    const ids = [...new Set(betroffen.flatMap((e) => e.fotoIds?.length ? e.fotoIds : e.fotoId ? [e.fotoId] : []))]
    if (!ids.length) return toast('Keine passenden Fotos gefunden')
    const gesichertFotos = (await db.fotos.bulkGet(ids)).filter((f): f is Foto => !!f)
    const gesichertEintraege: Pick<Eintrag, 'id' | 'fotoId' | 'fotoIds'>[] = betroffen.map((e) => ({ id: e.id, fotoId: e.fotoId, fotoIds: e.fotoIds }))
    await db.transaction('rw', db.eintraege, db.fotos, async () => {
      await db.fotos.bulkDelete(ids)
      for (const e of betroffen) await db.eintraege.update(e.id!, { fotoId: undefined, fotoIds: undefined })
    })
    setNeu((n) => n + 1)
    toastRueckgaengig(`${fmt(ids.length)} Fotos gelöscht`, async () => {
      await db.transaction('rw', db.eintraege, db.fotos, async () => {
        await db.fotos.bulkPut(gesichertFotos)
        for (const e of gesichertEintraege) await db.eintraege.update(e.id!, { fotoId: e.fotoId, fotoIds: e.fotoIds })
      })
      setNeu((n) => n + 1)
    })
  }

  async function einspielen(f?: File) {
    if (!f) return
    try {
      const v = sicherungPruefen(await f.text())
      const ok = await frage({
        titel: 'Sicherung einspielen?',
        text: <>
          <b>{fmt(v.eintraege)} Einträge</b> von {datumText(v.von)} bis {datumText(v.bis)}, {fmt(v.fotos)} Fotos
          {v.erstellt ? <>, erstellt am {new Date(v.erstellt).toLocaleDateString('de-DE')}</> : null}.
          <br />Alle jetzigen Daten werden dabei ersetzt. Tipp: vorher selbst eine Sicherung machen.
        </>,
        ok: 'Einspielen',
        gefahr: true,
      })
      if (!ok) return
      const n = await sicherungEinspielen(v.daten)
      toast(`Sicherung eingespielt: ${fmt(n)} Einträge`)
      setNeu((x) => x + 1)
    } catch (e) {
      toast(`Fehler: ${fehlerText(e)}`)
    }
  }

  const letzte = einst?.letzte_sicherung ? new Date(einst.letzte_sicherung).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }) : 'noch nie'
  const g = groessen
  const summe = g ? g.fotos + g.modell + g.eintraege : 0

  return (
    <>
      <ListeGruppe titel="Speicher" fuss={g && !g.dauerhaft ? 'Tipp: App zum Home-Bildschirm hinzufügen – dann löscht iOS die Daten nicht so leicht.' : 'Alles liegt nur auf diesem Gerät.'}>
        {g ? (
          <>
            <div className="lzeile block">
              <div className="speicher-balken" role="img" aria-label={`Fotos ${mb(g.fotos)}, Foto-Modell ${mb(g.modell)}, Einträge ${mb(g.eintraege)}`}>
                <span style={{ flex: g.fotos || 0.001, background: 'var(--eiweiss)' }} />
                <span style={{ flex: g.modell || 0.001, background: 'var(--kh)' }} />
                <span style={{ flex: g.eintraege || 0.001, background: 'var(--fett)' }} />
              </div>
            </div>
            <ListeZeile name="Fotos" unter={`${fmt(anzahl?.fotos ?? 0)} Stück`} wert={mb(g.fotos)} />
            <ListeZeile name="Foto-Modell" wert={mb(g.modell)} />
            <ListeZeile name="Einträge & Listen" unter={`${fmt(anzahl?.eintraege ?? 0)} Einträge`} wert={mb(g.eintraege)} />
            <ListeZeile name="Zusammen" wert={mb(Math.max(summe, g.gesamt ?? 0))} />
          </>
        ) : <div className="lzeile"><div className="platzhalter" style={{ height: 20, width: '100%', margin: 0 }} /></div>}
        <ListeZeile name="Alte Fotos löschen" unter="Einträge bleiben erhalten" onClick={alteFotosLoeschen} />
      </ListeGruppe>

      <ListeGruppe titel="Sicherung" fuss={`Letzte Sicherung: ${letzte}. Die Datei z. B. in „Dateien“ oder iCloud ablegen.`}>
        <ListeZeile icon="download" name="Sicherung mit Fotos" onClick={() => sicherungSpeichern(true).then((ok) => ok && toast('Sicherung gespeichert'))} />
        <ListeZeile icon="download" name="Sicherung ohne Fotos (klein)" onClick={() => sicherungSpeichern(false).then((ok) => ok && toast('Sicherung gespeichert'))} />
        <ListeZeile icon="upload" name="Sicherung einspielen" unter="Mit Vorschau vor dem Ersetzen" onClick={() => dateiRef.current?.click()} />
        <ListeZeile icon="daten" name="CSV für Excel" onClick={csvExport} />
      </ListeGruppe>
      <input ref={dateiRef} type="file" accept="application/json,.json" hidden onChange={(ev) => { const f = ev.target.files?.[0]; ev.target.value = ''; void einspielen(f) }} />

      <ListeGruppe titel="Gefahrenzone" fuss="Profil und Ziele bleiben. Das lässt sich nicht rückgängig machen.">
        <ListeZeile name="Alle Daten löschen" gefahr pfeil={false} onClick={async () => {
          if (!(await frage({ titel: 'Wirklich alles löschen?', text: 'Alle Einträge, Fotos, Wasser, Gewicht, Vorlagen und gelernten Lebensmittel werden gelöscht. Das lässt sich NICHT rückgängig machen.', ok: 'Alles löschen', gefahr: true }))) return
          await allesLoeschen()
          toast('Alle Daten gelöscht')
          setNeu((n) => n + 1)
        }} />
      </ListeGruppe>
    </>
  )
}
