// Kurze Einführung beim ersten Start (überspringbar). Erscheint nicht, wenn schon Einträge da sind.
import { useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { einstellungenSetzen } from '../db'
import { downloadAbo, downloadStand, DOWNLOAD_MB, modellHerunterladen } from '../erkennung/foto'
import type { Ansicht } from '../App'
import Icon from '../ui/Icon'

const SCHRITTE = [
  { icon: 'herz', titel: 'Willkommen bei SnapKcal', text: 'Dein Ernährungstagebuch – alles bleibt auf diesem iPhone. Kein Konto, keine Werbung, kostenlos.' },
  { icon: 'ziele', titel: 'Dein Bedarf', text: 'Mit Geschlecht, Größe, Gewicht und Alter rechnet die App deine Ziele aus. Geht auch später unter „Ziele“.' },
  { icon: 'kamera', titel: 'Foto-Erkennung', text: `Ein Foto vom Teller – die App erkennt, was drauf ist. Dafür einmalig ca. ${DOWNLOAD_MB} MB laden (am besten im WLAN). Läuft danach offline.` },
  { icon: 'links', titel: 'Wischen', text: 'Auf „Heute“ links/rechts wischen wechselt den Tag. Einträge nach links wischen = löschen, nach rechts = nochmal essen, lange drücken = mehr. Blätter nach unten wegziehen.' },
  { icon: 'funken', titel: 'Claude fragen', text: '„Mit Bild“ schickt dein Foto samt Anweisung an die Claude-App. „Ohne Infos“ kopiert nur die Anweisung – du schreibst dein Essen in Claude. Antwort kopieren, zurück in die App, „Antwort einfügen“.' },
]

export default function Einfuehrung({ geh }: { geh: (a: Ansicht) => void }) {
  const [i, setI] = useState(0)
  const dl = useSyncExternalStore(downloadAbo, downloadStand)
  const fertig = () => einstellungenSetzen({ einfuehrung_fertig: true })
  const s = SCHRITTE[i]
  return createPortal(
    <div className="einfuehrung" role="dialog" aria-modal="true" aria-label="Einführung">
      <div className="einfuehrung-karte">
        <button className="geist einfuehrung-weg" onClick={fertig}>Überspringen</button>
        <div className="einfuehrung-icon"><Icon name={s.icon} size={34} /></div>
        <h1>{s.titel}</h1>
        <p>{s.text}</p>
        {i === 1 && <button className="sekundaer voll" onClick={async () => { await fertig(); geh({ screen: 'ziele' }) }}>Profil jetzt ausfüllen</button>}
        {i === 2 && (dl.phase === 'aus' || dl.phase === 'fehler') && (
          <button className="sekundaer voll" onClick={() => modellHerunterladen().catch(() => {})}><Icon name="download" size={20} /> Jetzt laden (läuft im Hintergrund)</button>
        )}
        {i === 2 && (dl.phase === 'laedt' || dl.phase === 'startet' || dl.phase === 'test') && (
          <p className="klein">Lädt … {dl.gesamt ? `${Math.round((dl.geladen / dl.gesamt) * 100)} %` : ''} – du kannst schon weitermachen.</p>
        )}
        {i === 2 && dl.phase === 'bereit' && <p className="klein"><Icon name="check" size={14} /> Foto-Erkennung ist bereit.</p>}
        <div className="einfuehrung-punkte" aria-hidden="true">{SCHRITTE.map((_, j) => <span key={j} className={j === i ? 'an' : ''} />)}</div>
        <div className="aktionen reihe">
          {i > 0 && <button className="sekundaer" onClick={() => setI(i - 1)}>Zurück</button>}
          {i < SCHRITTE.length - 1
            ? <button onClick={() => setI(i + 1)}>Weiter</button>
            : <button onClick={fertig}>Los geht's</button>}
        </div>
      </div>
    </div>,
    document.body,
  )
}
