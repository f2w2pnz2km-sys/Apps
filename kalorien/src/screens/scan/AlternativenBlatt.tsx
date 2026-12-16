import { useMemo, useState } from 'react'
import Blatt from '../../ui/Blatt'
import Icon from '../../ui/Icon'
import { fmt } from '../../ui/format'
import { suchen } from '../../erkennung/suche'
import type { Lebensmittel } from '../../erkennung/lebensmittel'

/** Erkannten Namen korrigieren: andere Treffer aus dem Foto + Suche */
export default function AlternativenBlatt({ aktuell, andere, extra, waehlen, zu }: {
  aktuell: Lebensmittel
  andere: Lebensmittel[]
  extra: Lebensmittel[]
  waehlen: (lm: Lebensmittel) => void
  zu: () => void
}) {
  const [q, setQ] = useState('')
  const treffer = useMemo(() => (q.trim() ? suchen(q, extra, new Map(), 20).map((t) => t.lm) : []), [q, extra])
  const zeile = (lm: Lebensmittel) => (
    <button key={lm.id} className="ergebnis-text alt-zeile" onClick={() => waehlen(lm)}>
      <span className="ergebnis-name">{lm.name}</span>
      <span className="klein">{fmt(lm.kcal)} kcal pro 100 {lm.getraenk ? 'ml' : 'g'}{lm.kategorie ? ` · ${lm.kategorie}` : ''}</span>
    </button>
  )
  return (
    <Blatt titel="Was ist es wirklich?" unter={`Erkannt: ${aktuell.name}`} zu={zu}>
      <div className="suchfeld" style={{ marginBottom: 12 }}>
        <Icon name="suche" size={20} />
        <input type="search" autoFocus enterKeyHint="search" aria-label="Lebensmittel suchen" placeholder="Suchen, z. B. Reis"
          value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {q.trim() ? (
        treffer.length ? <div className="ergebnisse">{treffer.map(zeile)}</div> : <div className="leer">Nichts gefunden. Anders schreiben oder unten bei „Fehlt etwas?“ beschreiben.</div>
      ) : (
        <>
          {andere.length > 0 && <div className="foto-abschnitt">Auch im Foto möglich</div>}
          <div className="ergebnisse">{andere.map(zeile)}</div>
        </>
      )}
    </Blatt>
  )
}
