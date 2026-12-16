// Kalender-Blatt: Monat, Tage mit Einträgen markiert, keine Zukunft
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, datumKey } from '../db'
import Blatt from './Blatt'
import Icon from './Icon'
import { zuDatum } from './format'

const pad = (n: number) => String(n).padStart(2, '0')

export default function Kalender({ tag, wahl, zu, titel = 'Tag wählen', wochenstart = 'mo' }: {
  tag: string
  wahl: (t: string) => void
  zu: () => void
  titel?: string
  wochenstart?: 'mo' | 'so'
}) {
  const heute = datumKey()
  const d0 = zuDatum(tag)
  const [jahr, setJahr] = useState(d0.getFullYear())
  const [monat, setMonat] = useState(d0.getMonth())
  const von = `${jahr}-${pad(monat + 1)}-01`
  const tageImMonat = new Date(jahr, monat + 1, 0).getDate()
  const bis = `${jahr}-${pad(monat + 1)}-${pad(tageImMonat)}`
  const mitEintrag = useLiveQuery(async () => new Set((await db.eintraege.where('datum').between(von, bis, true, true).uniqueKeys()) as string[]), [von, bis])
  const ersterWt = new Date(jahr, monat, 1).getDay() // 0 = So
  const versatz = wochenstart === 'mo' ? (ersterWt + 6) % 7 : ersterWt
  const kopf = wochenstart === 'mo' ? ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'] : ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']
  const zukunftMonat = `${jahr}-${pad(monat + 1)}` >= heute.slice(0, 7)
  const blaettern = (r: number) => {
    const d = new Date(jahr, monat + r, 1)
    setJahr(d.getFullYear())
    setMonat(d.getMonth())
  }
  return (
    <Blatt titel={titel} zu={zu}>
      <div className="kal-kopf">
        <button className="pfeil" aria-label="Voriger Monat" onClick={() => blaettern(-1)}><Icon name="links" /></button>
        <b>{new Date(jahr, monat, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</b>
        <button className="pfeil" aria-label="Nächster Monat" disabled={zukunftMonat} onClick={() => blaettern(1)}><Icon name="rechts" /></button>
      </div>
      <div className="kal-gitter" role="grid">
        {kopf.map((k) => <span key={k} className="kal-wt">{k}</span>)}
        {Array.from({ length: versatz }, (_, i) => <span key={'l' + i} />)}
        {Array.from({ length: tageImMonat }, (_, i) => {
          const t = `${jahr}-${pad(monat + 1)}-${pad(i + 1)}`
          const zukunft = t > heute
          return (
            <button key={t} disabled={zukunft} aria-label={zuDatum(t).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }) + (mitEintrag?.has(t) ? ', mit Einträgen' : '')}
              aria-current={t === tag ? 'date' : undefined}
              className={`kal-tag${t === tag ? ' gewaehlt' : ''}${t === heute ? ' heute' : ''}`} onClick={() => wahl(t)}>
              {i + 1}
              {mitEintrag?.has(t) && <i className="kal-punkt" />}
            </button>
          )
        })}
      </div>
      <button className="sekundaer voll" onClick={() => wahl(heute)}>Heute</button>
    </Blatt>
  )
}
