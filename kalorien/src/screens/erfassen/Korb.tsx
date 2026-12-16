// Mahlzeit-Korb unten: Teile antippen = Menge ändern, × = entfernen.
// „Eintragen“ speichert direkt (schnell), „Prüfen“ öffnet alle Details.
import { createPortal } from 'react-dom'
import { summieren } from '../../erkennung/text'
import { ohneKlammer, type KorbTeil } from '../../speichern'
import Icon from '../../ui/Icon'
import { fmt } from '../../ui/format'

export default function Korb({ korb, bearbeiten, entfernen, eintragen, pruefen }: {
  korb: KorbTeil[]
  bearbeiten: (i: number) => void
  entfernen: (i: number) => void
  eintragen: () => void
  pruefen: () => void
}) {
  if (!korb.length) return null
  const s = summieren(korb.map((t) => t.k).filter((k) => !k.enthalten))
  return createPortal(
    <div className="korb" role="region" aria-label="Deine Mahlzeit">
      <div className="korb-teile">
        {korb.map((t, i) => (
          <span key={i} className={t.k.enthalten ? 'korb-teil enthalten' : 'korb-teil'}>
            <button className="korb-name" onClick={() => bearbeiten(i)}>
              {ohneKlammer(t.k.name)} <span className="klein">{t.k.enthalten ? 'inkl.' : t.k.einheit === '%' ? `${fmt(t.k.kcal)} kcal` : `${fmt(t.k.menge)} ${t.k.einheit}`}</span>
            </button>
            <button className="korb-weg" aria-label={`${t.k.name} entfernen`} onClick={() => entfernen(i)}><Icon name="x" size={14} /></button>
          </span>
        ))}
      </div>
      <div className="korb-knoepfe">
        <button className="sekundaer" onClick={pruefen}>Prüfen</button>
        <button className="gross" onClick={eintragen}>Eintragen · {fmt(s.kcal)} kcal</button>
      </div>
    </div>,
    document.body,
  )
}
