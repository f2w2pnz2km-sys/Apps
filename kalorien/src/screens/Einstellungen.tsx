import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { allesLoeschen, db, ladeEinstellungen, type Einstellungen } from '../db'
import { modellLaden, modellWarSchonGeladen } from '../erkennung/foto'
import Icon from '../ui/Icon'
import { fmt } from '../ui/format'
import { icsErstellen } from '../erinnerung'
import { toast } from '../ui/toast'

function herunterladen(inhalt: BlobPart, typ: string, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([inhalt], { type: typ }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
const heuteStr = () => new Date().toISOString().slice(0, 10)

async function csvExport() {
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

const blobZuDataUrl = (b: Blob) =>
  new Promise<string>((ok, fehler) => {
    const r = new FileReader()
    r.onload = () => ok(String(r.result))
    r.onerror = () => fehler(r.error)
    r.readAsDataURL(b)
  })

async function sicherungErstellen(mitFotos: boolean) {
  const fotos = mitFotos
    ? await Promise.all((await db.fotos.toArray()).map(async (f) => ({ id: f.id, data: await blobZuDataUrl(f.blob) })))
    : []
  const daten = {
    app: 'snapkcal',
    version: 1,
    erstellt: new Date().toISOString(),
    eintraege: await db.eintraege.toArray(),
    wasser: await db.wasser.toArray(),
    einstellungen: await db.einstellungen.toArray(),
    favoriten: await db.favoriten.toArray(),
    gewicht: await db.gewicht.toArray(),
    eigene: await db.eigene.toArray(),
    fotos,
  }
  herunterladen(JSON.stringify(daten), 'application/json', `snapkcal-sicherung-${heuteStr()}.json`)
}

async function sicherungEinlesen(datei: File) {
  const d = JSON.parse(await datei.text())
  if (d?.app !== 'snapkcal' || !Array.isArray(d.eintraege)) throw new Error('Das ist keine SnapKcal-Sicherung.')
  const fotos: { id: number; blob: Blob }[] = await Promise.all(
    (d.fotos ?? []).map(async (f: { id: number; data: string }) => ({ id: f.id, blob: await (await fetch(f.data)).blob() })),
  )
  const fotoIds = new Set(fotos.map((f) => f.id))
  await db.transaction('rw', [db.eintraege, db.fotos, db.wasser, db.einstellungen, db.favoriten, db.gewicht, db.eigene], async () => {
    await Promise.all([db.eintraege.clear(), db.fotos.clear(), db.wasser.clear(), db.favoriten.clear(), db.gewicht.clear(), db.eigene.clear()])
    await db.fotos.bulkPut(fotos)
    // Einträge ohne mitgesichertes Foto behalten, aber ohne Foto-Verweis
    await db.eintraege.bulkPut(d.eintraege.map((e: { fotoId?: number }) => (e.fotoId && !fotoIds.has(e.fotoId) ? { ...e, fotoId: undefined } : e)))
    await db.wasser.bulkPut(d.wasser ?? [])
    await db.favoriten.bulkPut(d.favoriten ?? [])
    await db.gewicht.bulkPut(d.gewicht ?? [])
    await db.eigene.bulkPut(d.eigene ?? [])
    if (d.einstellungen?.[0]) await db.einstellungen.put(d.einstellungen[0])
  })
  return d.eintraege.length as number
}

export default function EinstellungenScreen() {
  const [e, setE] = useState<Einstellungen>()
  const [gespeichert, setGespeichert] = useState(false)
  const [fotoStatus, setFotoStatus] = useState(modellWarSchonGeladen() ? 'Bereit, offline verfügbar' : 'Noch nicht geladen')
  const [meldung, setMeldung] = useState<string>()
  const [speicher, setSpeicher] = useState<{ belegt: number; dauerhaft: boolean }>()
  const dateiRef = useRef<HTMLInputElement>(null)
  const [erinnerungen, setErinnerungen] = useState([
    { an: true, titel: 'Frühstück eintragen', zeit: '09:00' },
    { an: true, titel: 'Mittagessen eintragen', zeit: '13:30' },
    { an: true, titel: 'Abendessen eintragen', zeit: '20:00' },
    { an: false, titel: 'Wasser trinken', zeit: '16:00' },
    { an: false, titel: 'Wiegen (morgens, nüchtern)', zeit: '07:00' },
  ])
  const favs = useLiveQuery(() => db.favoriten.orderBy('anzahl').reverse().toArray(), []) ?? []
  const eigene = useLiveQuery(() => db.eigene.orderBy('name').toArray(), []) ?? []
  const anzahl = useLiveQuery(async () => ({ eintraege: await db.eintraege.count(), fotos: await db.fotos.count() }), [])

  useEffect(() => {
    ladeEinstellungen().then(setE)
    ;(async () => {
      const s = await navigator.storage?.estimate?.()
      const dauerhaft = (await navigator.storage?.persisted?.()) ?? false
      setSpeicher({ belegt: s?.usage ?? 0, dauerhaft })
    })()
  }, [])
  if (!e) return null

  async function apiSpeichern() {
    // nur die API-Felder schreiben, Ziele/Profil nicht überschreiben
    const aktuell = await ladeEinstellungen()
    await db.einstellungen.put({ ...aktuell, proxy_url: e!.proxy_url, proxy_token: e!.proxy_token })
    setGespeichert(true)
  }

  return (
    <section>
      <h1>Mehr</h1>

      <div className="karte">
        <h2>Darstellung</h2>
        <div className="segment" style={{ display: 'flex' }}>
          {([['system', 'Automatisch'], ['hell', 'Hell'], ['dunkel', 'Dunkel']] as const).map(([w, t]) => (
            <button key={w} style={{ flex: 1 }} className={e.design === w ? 'aktiv' : ''} onClick={async () => {
              setE({ ...e, design: w })
              await db.einstellungen.put({ ...(await ladeEinstellungen()), design: w })
            }}>{t}</button>
          ))}
        </div>
      </div>

      <div className="karte">
        <h2>Erinnerungen</h2>
        <p className="klein" style={{ marginTop: 0 }}>
          Web-Apps dürfen auf dem iPhone ohne Server keine Mitteilungen planen. Deshalb kommen die Erinnerungen in deinen Kalender:
          Datei laden → öffnen → „Alle hinzufügen“. Täglich, mit Hinweis zur Uhrzeit.
        </p>
        {erinnerungen.map((r, i) => (
          <label key={r.titel} className="erinnerung">
            <input type="checkbox" checked={r.an} onChange={(x) => setErinnerungen(erinnerungen.map((y, j) => (j === i ? { ...y, an: x.target.checked } : y)))} />
            <span>{r.titel}</span>
            <input type="time" value={r.zeit} onChange={(x) => setErinnerungen(erinnerungen.map((y, j) => (j === i ? { ...y, zeit: x.target.value } : y)))} />
          </label>
        ))}
        <button className="sekundaer voll" disabled={!erinnerungen.some((r) => r.an && r.zeit)} onClick={() => {
          const ics = icsErstellen(erinnerungen.filter((r) => r.an && r.zeit), location.href.split('#')[0])
          herunterladen(ics, 'text/calendar;charset=utf-8', 'snapkcal-erinnerungen.ics')
          toast('Kalender-Datei geladen – öffnen und hinzufügen')
        }}><Icon name="download" size={18} /> Zum Kalender hinzufügen</button>
        <p className="klein" style={{ marginBottom: 0 }}>Wieder loswerden: im Kalender einen Termin öffnen → „Termin löschen“ → „Alle zukünftigen“.</p>
      </div>

      <div className="karte">
        <div className="karte-kopf">
          <h2>Foto-Erkennung</h2>
          {modellWarSchonGeladen() && <span className="chip statisch"><Icon name="check" size={14} /> bereit</span>}
        </div>
        <p className="klein" style={{ marginTop: 0 }}>
          Läuft komplett auf deinem Handy: kostenlos, ohne Konto, ohne Internet nach dem ersten Laden.
          Das Modell wird einmal geladen (ca. 150 MB, am besten im WLAN).
        </p>
        <p className="klein"><b>Status:</b> {fotoStatus}</p>
        <button className="sekundaer voll" onClick={() => {
          setFotoStatus('Starte …')
          modellLaden(({ phase, prozent }) => setFotoStatus(prozent !== undefined && prozent < 100 ? `${phase} … ${prozent} %` : phase))
            .then(() => setFotoStatus('Bereit, offline verfügbar'))
            .catch((err) => setFotoStatus(`Fehler: ${err instanceof Error ? err.message : err}`))
        }}><Icon name="download" size={18} /> Jetzt laden / prüfen</button>
      </div>

      <details className="karte">
        <summary><h2 style={{ margin: 0 }}>Gelernte Lebensmittel ({favs.length})</h2></summary>
        <p className="klein" style={{ marginTop: 0 }}>Alles, was du speicherst, merkt sich die App mit deinen Werten. Beim nächsten Mal reicht der Name.</p>
        {favs.length === 0 && <div className="leer">Noch nichts gelernt.</div>}
        <div className="liste">
          {favs.map((f) => (
            <div key={f.id} className="komp">
              <div className="komp-name">{f.name}<div className="klein">{fmt(f.kcal)} kcal · {fmt(f.menge)} {f.einheit} · {f.anzahl}× gegessen</div></div>
              <span />
              <button className="komp-weg" aria-label={`${f.name} vergessen`} onClick={() => db.favoriten.delete(f.id!)}><Icon name="muell" size={18} /></button>
            </div>
          ))}
        </div>
      </details>

      <details className="karte">
        <summary><h2 style={{ margin: 0 }}>Eigene Lebensmittel ({eigene.length})</h2></summary>
        <p className="klein" style={{ marginTop: 0 }}>Selbst angelegt (Erfassen → „Meine“). Werte pro 100 g bzw. ml.</p>
        {eigene.length === 0 && <div className="leer">Noch keine angelegt.</div>}
        <div className="liste">
          {eigene.map((f) => (
            <div key={f.id} className="komp">
              <div className="komp-name">{f.name}<div className="klein">{fmt(f.kcal)} kcal/100 {f.einheit} · {f.portionName} {fmt(f.portion)} {f.einheit}</div></div>
              <span />
              <button className="komp-weg" aria-label={`${f.name} löschen`} onClick={() => db.eigene.delete(f.id!)}><Icon name="muell" size={18} /></button>
            </div>
          ))}
        </div>
      </details>

      <div className="karte">
        <h2>Daten & Sicherung</h2>
        <p className="klein" style={{ marginTop: 0 }}>
          {anzahl ? `${fmt(anzahl.eintraege)} Einträge, ${fmt(anzahl.fotos)} Fotos` : ''}
          {speicher ? ` · ${fmt(speicher.belegt / 1e6, 1)} MB belegt` : ''}
          {speicher && !speicher.dauerhaft ? ' · Tipp: App zum Home-Bildschirm hinzufügen, dann löscht iOS die Daten nicht so leicht.' : ''}
        </p>
        <div className="aktionen">
          <button className="sekundaer" onClick={() => sicherungErstellen(true)}><Icon name="download" size={18} /> Sicherung mit Fotos</button>
          <button className="sekundaer" onClick={() => sicherungErstellen(false)}><Icon name="download" size={18} /> Sicherung ohne Fotos (klein)</button>
          <button className="sekundaer" onClick={() => dateiRef.current?.click()}><Icon name="upload" size={18} /> Sicherung einspielen</button>
          <input ref={dateiRef} type="file" accept="application/json,.json" hidden onChange={async (ev) => {
            const f = ev.target.files?.[0]
            ev.target.value = ''
            if (!f || !confirm('Sicherung einspielen? Alle aktuellen Daten werden dabei ersetzt.')) return
            try {
              const n = await sicherungEinlesen(f)
              setMeldung(`Sicherung eingespielt: ${fmt(n)} Einträge.`)
              ladeEinstellungen().then(setE)
            } catch (err) {
              setMeldung(`Fehler: ${err instanceof Error ? err.message : err}`)
            }
          }} />
          <button className="sekundaer" onClick={csvExport}><Icon name="download" size={18} /> CSV für Excel</button>
        </div>
        {meldung && <p className={meldung.startsWith('Fehler') ? 'fehler' : 'tipp'}>{meldung}</p>}
        <button className="gefahr voll" onClick={async () => {
          if (confirm('Wirklich alle Einträge, Fotos, Wasser, Gewicht und gelernten Lebensmittel löschen? Profil und Ziele bleiben.')) {
            await allesLoeschen()
            setMeldung('Alle Daten gelöscht.')
          }
        }}><Icon name="muell" size={18} /> Alle Daten löschen</button>
      </div>

      <div className="karte">
        <h2>Datenschutz</h2>
        <p className="klein" style={{ margin: 0 }}>
          Alles liegt nur auf diesem Gerät. Foto- und Text-Erkennung laufen auf dem Handy.
          Nur wenn du „Claude-App“ nutzt, teilst du Foto und Text selbst mit Claude; beim Barcode geht nur die Nummer an Open Food Facts.
        </p>
      </div>

      <details className="karte">
        <summary><h2 style={{ margin: 0 }}>Erweitert: eigene API</h2></summary>
        <p className="klein" style={{ marginTop: 0 }}>
          Optional und kostenpflichtig (pro Anfrage). Nicht nötig – die Claude-App übers Abo ist kostenlos.
          Adresse und <code>APP_TOKEN</code> bleiben nur auf diesem Gerät.
        </p>
        <label className="feld">
          Worker-URL
          <input type="url" placeholder="https://snapkcal-proxy.<name>.workers.dev" value={e.proxy_url}
            onChange={(ev) => { setE({ ...e, proxy_url: ev.target.value.trim() }); setGespeichert(false) }} />
        </label>
        <label className="feld">
          App-Token
          <input type="password" value={e.proxy_token}
            onChange={(ev) => { setE({ ...e, proxy_token: ev.target.value.trim() }); setGespeichert(false) }} />
        </label>
        <button className="voll" onClick={apiSpeichern}>{gespeichert ? <><Icon name="check" size={18} /> Gespeichert</> : 'Speichern'}</button>
      </details>

      <p className="klein" style={{ textAlign: 'center' }}>SnapKcal · Version {__APP_VERSION__}</p>
    </section>
  )
}
