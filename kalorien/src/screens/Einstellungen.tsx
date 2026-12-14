import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { allesLoeschen, db, ladeEinstellungen, type Einstellungen } from '../db'
import { modellLaden, modellWarSchonGeladen } from '../erkennung/foto'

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
  const blob = new Blob(['﻿' + [kopf.join(';'), ...zeilen].join('\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `snapkcal-export-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export default function EinstellungenScreen() {
  const [e, setE] = useState<Einstellungen>()
  const [gespeichert, setGespeichert] = useState(false)
  const [fotoStatus, setFotoStatus] = useState(modellWarSchonGeladen() ? 'Bereit (offline verfügbar)' : 'Noch nicht geladen')
  const favs = useLiveQuery(() => db.favoriten.orderBy('anzahl').reverse().toArray(), []) ?? []
  useEffect(() => {
    ladeEinstellungen().then(setE)
  }, [])
  if (!e) return null

  const zahl = (k: keyof Einstellungen, label: string) => (
    <label className="feld zahl">
      {label}
      <input type="number" inputMode="numeric" value={e[k] as number}
        onChange={(ev) => { setE({ ...e, [k]: Number(ev.target.value) }); setGespeichert(false) }} />
    </label>
  )

  async function speichern() {
    await db.einstellungen.put(e!)
    setGespeichert(true)
  }

  return (
    <section>
      <h1>Einstellungen</h1>

      <div className="karte">
        <h2>Tagesziele</h2>
        <div className="raster">
          {zahl('kcal_ziel', 'kcal')}
          {zahl('eiweiss_ziel_g', 'Eiweiß g')}
          {zahl('kohlenhydrate_ziel_g', 'KH g')}
          {zahl('fett_ziel_g', 'Fett g')}
          {zahl('wasser_ziel_ml', 'Wasser ml')}
        </div>
      </div>

      <div className="karte">
        <h2>Foto-Erkennung</h2>
        <p className="klein">Läuft komplett auf deinem Handy – kostenlos, ohne Konto. Das Modell wird einmalig geladen (ca. 150 MB, am besten im WLAN) und danach offline genutzt.</p>
        <p className="klein"><b>Status:</b> {fotoStatus}</p>
        <button className="sekundaer voll" onClick={() => {
          setFotoStatus('Starte …')
          modellLaden(({ phase, prozent }) => setFotoStatus(prozent !== undefined && prozent < 100 ? `${phase} … ${prozent} %` : phase))
            .then(() => setFotoStatus('Bereit (offline verfügbar)'))
            .catch((err) => setFotoStatus(`Fehler: ${err instanceof Error ? err.message : err}`))
        }}>Jetzt laden / prüfen</button>
      </div>

      <div className="karte">
        <h2>Gelernte Lebensmittel ({favs.length})</h2>
        <p className="klein">Alles, was du speicherst, merkt sich die App mit deinen Werten. Beim nächsten Mal reicht der Name.</p>
        <div className="liste">
          {favs.slice(0, 50).map((f) => (
            <div key={f.id} className="komp">
              <div className="komp-name">{f.name}<div className="klein">{f.kcal} kcal · {f.menge} {f.einheit} · {f.anzahl}×</div></div>
              <span />
              <button className="komp-weg" aria-label="Vergessen" onClick={() => db.favoriten.delete(f.id!)}>×</button>
            </div>
          ))}
        </div>
      </div>

      <details className="karte">
        <summary><b>Erweitert: KI über eigene API (kostenpflichtig, optional)</b></summary>
        <p className="klein">Nur nötig, wenn du statt der Claude-App einen eigenen Cloudflare Worker mit API-Schlüssel nutzen willst (kostet pro Anfrage). Adresse und <code>APP_TOKEN</code> bleiben nur auf diesem Gerät.</p>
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
      </details>

      <div className="aktionen">
        <button className="gross" onClick={speichern}>{gespeichert ? '✓ Gespeichert' : 'Speichern'}</button>
      </div>

      <div className="karte">
        <h2>Daten</h2>
        <div className="aktionen">
          <button className="sekundaer" onClick={csvExport}>CSV exportieren</button>
          <button className="gefahr" onClick={async () => {
            if (confirm('Wirklich alle Einträge, Fotos und Wasserdaten löschen?')) await allesLoeschen()
          }}>Alle Daten löschen</button>
        </div>
        <p className="klein">Alle Daten liegen nur lokal auf diesem Gerät. Foto- und Text-Erkennung laufen auf dem Handy. Nur wenn du „Claude-App“ nutzt, teilst du Foto und Text selbst mit Claude; beim Barcode geht nur die Nummer an Open Food Facts.</p>
      </div>
    </section>
  )
}
