import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { einstellungenSetzen, type Einstellungen } from '../db'
import { dauerText, fastenStand, letzteEintraege } from '../fasten'
import { menue } from '../ui/dialoge'
import Icon from '../ui/Icon'

const uhr = (ms: number) => new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })

/** Fasten-Uhr: zählt von selbst ab der letzten Mahlzeit */
export default function FastenKarte({ e }: { e: Einstellungen }) {
  const [jetzt, setJetzt] = useState(() => Date.now())
  useEffect(() => {
    const neu = () => setJetzt(Date.now())
    const t = window.setInterval(neu, 30_000)
    document.addEventListener('visibilitychange', neu)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', neu) }
  }, [])
  const eintraege = useLiveQuery(() => letzteEintraege(), [])
  if (!eintraege) return null
  const h = e.fasten_stunden
  // Gerade Eingetragenes kann ein paar Sekunden neuer sein als der letzte Takt der Uhr
  const s = fastenStand(eintraege, h, Math.max(jetzt, ...eintraege.map((x) => (x.zeitpunkt < jetzt + 30_000 ? x.zeitpunkt : 0))))
  const anteil = s ? Math.min(1, Math.max(0, (jetzt - s.letzte) / (s.ziel - s.letzte))) : 0
  const geschafft = !!s && jetzt >= s.ziel

  async function einstellen() {
    const w = await menue('Fasten-Uhr', [
      ...[12, 14, 16, 18].map((x) => ({ label: `${x}:${24 - x} – ${x} Stunden Pause${x === h ? ' ✓' : ''}`, wert: String(x) })),
      { label: 'Karte ausblenden', wert: 'aus' },
    ], 'Zählt automatisch ab deinem letzten Eintrag mit Kalorien. Nicht geeignet in der Schwangerschaft, bei Diabetes oder Essstörungen – dann bitte ärztlich abklären.')
    if (w === 'aus') await einstellungenSetzen({ heute_karten: e.heute_karten.map((k) => (k.id === 'fasten' ? { ...k, an: false } : k)) })
    else if (w) await einstellungenSetzen({ fasten_stunden: Number(w) })
  }

  return (
    <button className="karte fasten-karte" onClick={() => void einstellen()} aria-label="Fasten-Uhr einstellen">
      <span className="fasten-zeile">
        <Icon name="uhr" size={16} />
        <span className="fasten-zeit">{s ? <><b>{dauerText(jetzt - s.letzte)}</b> ohne Essen</> : 'Fasten-Uhr startet mit dem nächsten Eintrag'}</span>
        {s && <span className="klein">{geschafft ? `${h} h geschafft ✓` : `${h} h um ${uhr(s.ziel)}`}</span>}
      </span>
      {s && <span className="balken-bahn"><span className={geschafft ? 'balken-fuell voll' : 'balken-fuell'} style={{ width: `${anteil * 100}%` }} /></span>}
    </button>
  )
}
