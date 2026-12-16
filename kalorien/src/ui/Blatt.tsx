import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import Icon from './Icon'
import { useRunterwischen } from './runterwischen'
import { useEbene } from './ebenen'

/** Bottom-Sheet: nach unten wegziehen, Tipp daneben oder Zurück schließt es. */
export default function Blatt({ titel, unter, zu, children, label, klasse, kopfRechts }: {
  titel?: ReactNode
  unter?: ReactNode
  zu: () => void
  children: ReactNode
  label?: string
  klasse?: string
  /** statt des X-Knopfs (z. B. „Fertig“) */
  kopfRechts?: ReactNode
}) {
  const wischRef = useRunterwischen(zu)
  useEbene(true, zu)
  return createPortal(
    <div className="blatt-hg" onClick={zu}>
      <div ref={wischRef} className={`blatt ${klasse ?? ''}`} role="dialog" aria-modal="true"
        aria-label={label ?? (typeof titel === 'string' ? titel : undefined)} onClick={(ev) => ev.stopPropagation()}>
        <div className="blatt-griff" />
        {(titel || unter) && (
          <div className="karte-kopf">
            <div style={{ minWidth: 0 }}>
              {titel && <h2 style={{ margin: 0 }}>{titel}</h2>}
              {unter && <div className="klein">{unter}</div>}
            </div>
            {kopfRechts ?? <button className="geist rund" aria-label="Schließen" onClick={zu}><Icon name="x" /></button>}
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body,
  )
}
