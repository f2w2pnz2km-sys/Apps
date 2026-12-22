import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { dauerText, letzteEintraege, letzteMahlzeit } from '../fasten'
import Icon from '../ui/Icon'

/** Klein am Rand der Ring-Karte: so lange ist die letzte Mahlzeit her */
export default function EssenPause() {
  const [jetzt, setJetzt] = useState(() => Date.now())
  useEffect(() => {
    const neu = () => setJetzt(Date.now())
    const t = window.setInterval(neu, 30_000)
    document.addEventListener('visibilitychange', neu)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', neu) }
  }, [])
  // gerade Eingetragenes kann etwas neuer sein als der letzte Takt der Uhr
  const letzte = useLiveQuery(async () => letzteMahlzeit(await letzteEintraege(), Date.now()), [])
  if (!letzte) return null
  const text = dauerText(jetzt - letzte)
  return <span className="essen-pause" role="img" aria-label={`Seit ${text} nichts gegessen`}><Icon name="uhr" size={12} />{text}</span>
}
