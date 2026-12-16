import { useEffect, useState, useSyncExternalStore } from 'react'
import { altesModellDa, downloadAbo, downloadStand, DOWNLOAD_MB, modellGroesse, modellHerunterladen, modellLoeschen } from '../erkennung/foto'
import Icon from '../ui/Icon'
import { fmt } from '../ui/format'
import { toast } from '../ui/toast'

const mb = (b: number) => fmt(b / 1e6, b < 10e6 ? 1 : 0)

/** Foto-Erkennung herunterladen: mit Fortschrittsbalken in MB, Probelauf, Löschen */
export default function FotoDownload() {
  const s = useSyncExternalStore(downloadAbo, downloadStand)
  const [belegt, setBelegt] = useState<number>()
  useEffect(() => {
    if (s.phase === 'bereit' || s.phase === 'aus') modellGroesse().then(setBelegt)
  }, [s.phase])

  const prozent = s.gesamt ? Math.min(100, Math.round((s.geladen / s.gesamt) * 100)) : 0
  const laeuft = s.phase === 'laedt' || s.phase === 'startet' || s.phase === 'test'
  const starten = () => modellHerunterladen().then(() => toast('Foto-Erkennung ist bereit')).catch(() => {})

  return (
    <div className="karte">
      <div className="karte-kopf">
        <h2>Foto-Erkennung</h2>
        {s.phase === 'bereit' && <span className="chip statisch"><Icon name="check" size={14} /> bereit</span>}
      </div>
      <p className="klein" style={{ marginTop: 0 }}>
        Läuft komplett auf deinem Handy: kostenlos, ohne Konto, nach dem Laden auch offline. Erkennt mehrere Sachen auf einem Foto und schätzt die Menge. Einmal herunterladen, am besten im WLAN.
      </p>

      {s.phase === 'aus' && (
        <button className="voll" onClick={starten}><Icon name="download" size={22} /> {altesModellDa() ? `Neue Version laden (ca. ${DOWNLOAD_MB} MB)` : `Jetzt herunterladen (ca. ${DOWNLOAD_MB} MB)`}</button>
      )}

      {laeuft && (
        <div className="download">
          <div className="download-zeile">
            <b>{s.phase === 'laedt' ? 'Lädt herunter …' : s.text ?? 'Starte …'}</b>
            <span className="zahl-tab">{s.phase === 'laedt' ? `${prozent} %` : ''}</span>
          </div>
          <div className="download-bahn" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={s.phase === 'laedt' ? prozent : undefined}>
            <div className={s.phase === 'laedt' ? 'download-fuell' : 'download-fuell unbestimmt'} style={{ width: s.phase === 'laedt' ? `${prozent}%` : '100%' }} />
          </div>
          <div className="klein zahl-tab">
            {s.phase === 'laedt' ? `${mb(s.geladen)} von ${mb(s.gesamt)} MB` : 'Fast fertig – das kann auf dem Handy ein paar Sekunden dauern.'}
          </div>
          <p className="klein" style={{ marginBottom: 0 }}>App dabei offen lassen und den Bildschirm an.</p>
        </div>
      )}

      {s.phase === 'fehler' && (
        <>
          <p className="fehler">Hat nicht geklappt: {s.text}</p>
          <button className="voll" onClick={starten}><Icon name="download" size={22} /> Nochmal versuchen</button>
          <p className="klein">Bereits geladene Teile bleiben gespeichert – es geht dort weiter.</p>
        </>
      )}

      {s.phase === 'bereit' && (
        <>
          <p className="klein"><b>✓ Getestet und einsatzbereit.</b>{belegt ? ` Belegt ca. ${mb(belegt)} MB.` : ''} Im Erfassen-Screen Foto machen → „Foto erkennen“.</p>
          <div className="plus-zeile">
            <button className="sekundaer" style={{ flex: 1 }} onClick={async () => { await modellLoeschen(); starten() }}>Neu laden</button>
            <button className="gefahr" style={{ flex: 1 }} onClick={async () => { await modellLoeschen(); toast('Foto-Erkennung gelöscht') }}>Löschen</button>
          </div>
        </>
      )}
    </div>
  )
}
