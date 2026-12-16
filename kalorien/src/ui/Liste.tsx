// Gruppierte Liste wie in den iPhone-Einstellungen + Schalter
import type { ReactNode } from 'react'
import Icon from './Icon'

export function ListeGruppe({ titel, fuss, children }: { titel?: string; fuss?: ReactNode; children: ReactNode }) {
  return (
    <div className="lgruppe">
      {titel && <div className="lgruppe-titel">{titel}</div>}
      <div className="lgruppe-inhalt">{children}</div>
      {fuss && <div className="lgruppe-fuss">{fuss}</div>}
    </div>
  )
}

/** Eine Zeile: Icon, Name, aktueller Wert, Pfeil (wenn klickbar) – oder rechts ein eigenes Element */
export function ListeZeile({ icon, farbe, name, unter, wert, onClick, rechts, gefahr, pfeil = !!onClick }: {
  icon?: string
  farbe?: string
  name: ReactNode
  unter?: ReactNode
  wert?: ReactNode
  onClick?: () => void
  rechts?: ReactNode
  gefahr?: boolean
  pfeil?: boolean
}) {
  const inhalt = (
    <>
      {icon && <span className="lzeile-icon" style={farbe ? { background: farbe } : undefined}><Icon name={icon} size={18} /></span>}
      <span className="lzeile-text">
        <span className={gefahr ? 'lzeile-name gefahr-text' : 'lzeile-name'}>{name}</span>
        {unter && <span className="klein">{unter}</span>}
      </span>
      {wert !== undefined && <span className="lzeile-wert">{wert}</span>}
      {rechts}
      {pfeil && <span className="lzeile-pfeil"><Icon name="rechts" size={18} /></span>}
    </>
  )
  return onClick
    ? <button className="lzeile" onClick={onClick}>{inhalt}</button>
    : <div className="lzeile">{inhalt}</div>
}

/** iOS-artiger Schalter (echte Checkbox – VoiceOver liest „Schalter, an/aus“) */
export function Schalter({ an, setAn, label }: { an: boolean; setAn: (an: boolean) => void; label: string }) {
  return (
    <label className="schalter">
      <input type="checkbox" role="switch" aria-label={label} checked={an} onChange={(e) => setAn(e.target.checked)} />
      <span className="schalter-bahn" aria-hidden="true" />
    </label>
  )
}

/** Zeile mit Schalter */
export function SchalterZeile({ icon, farbe, name, unter, an, setAn }: {
  icon?: string; farbe?: string; name: string; unter?: ReactNode; an: boolean; setAn: (an: boolean) => void
}) {
  return <ListeZeile icon={icon} farbe={farbe} name={name} unter={unter} rechts={<Schalter an={an} setAn={setAn} label={name} />} />
}

/** Auswahl als Segment (kurz) */
export function Segment<T extends string>({ wert, setWert, optionen, label }: {
  wert: T; setWert: (w: T) => void; optionen: readonly (readonly [T, string])[]; label: string
}) {
  return (
    <div className="segment voll-breit" role="radiogroup" aria-label={label}>
      {optionen.map(([w, t]) => (
        <button key={w} role="radio" aria-checked={wert === w} className={wert === w ? 'aktiv' : ''} onClick={() => setWert(w)}>{t}</button>
      ))}
    </div>
  )
}
