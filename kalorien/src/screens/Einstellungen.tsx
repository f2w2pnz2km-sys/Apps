import { useEffect, useState } from 'react'
import { allesLoeschen, db, ladeEinstellungen, type Einstellungen } from '../db'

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
        <h2>KI-Schätzung</h2>
        <p className="klein">Adresse deines Cloudflare Workers und das App-Token, das du dort als <code>APP_TOKEN</code> hinterlegt hast. Bleibt nur auf diesem Gerät.</p>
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
      </div>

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
        <p className="klein">Alle Daten liegen nur lokal auf diesem Gerät. Nur Foto und Text gehen zur Schätzung kurz an die KI.</p>
      </div>
    </section>
  )
}
