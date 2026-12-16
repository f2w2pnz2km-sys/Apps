// Vorschläge nach Uhrzeit und Gewohnheit – ein Tipp trägt ein (mit „Rückgängig“)
import { useLiveQuery } from 'dexie-react-hooks'
import { eintraegeLoeschen, type MahlzeitTyp } from '../../db'
import { vorschlaegeLaden, type Vorschlag } from '../../vorschlaege'
import { eintraegeAufTag, vorlageEintragen } from '../../vorlagen'
import Icon from '../../ui/Icon'
import { fmt } from '../../ui/format'
import { toastRueckgaengig } from '../../ui/toast'

export async function vorschlagEintragen(v: Vorschlag, tag: string, typ: MahlzeitTyp) {
  const ids = v.vorlage ? await vorlageEintragen(v.vorlage, tag, typ) : await eintraegeAufTag(v.eintraege, tag, typ)
  toastRueckgaengig(`${v.titel} eingetragen · ${fmt(v.kcal)} kcal`, async () => { await eintraegeLoeschen(ids) })
}

export default function Vorschlaege({ typ, tag, fertig }: { typ: MahlzeitTyp; tag: string; fertig: () => void }) {
  const liste = useLiveQuery(() => vorschlaegeLaden(typ), [typ])
  if (!liste?.length) return null
  return (
    <div className="karte vorschlaege">
      <div className="karte-kopf">
        <h2>Passt gerade</h2>
        <span className="klein">{typ} · ein Tipp trägt ein</span>
      </div>
      <div className="ergebnisse">
        {liste.slice(0, 4).map((v) => (
          <div key={v.schluessel} className="ergebnis">
            <div className="ergebnis-text statisch">
              <span className="ergebnis-name">{v.vorlage && <Icon name="stern" size={14} />} {v.titel}</span>
              <span className="klein">{v.unter.length > 48 ? v.unter.slice(0, 48) + '…' : v.unter} · {fmt(v.kcal)} kcal</span>
            </div>
            <button className="plus-rund" aria-label={`${v.titel} eintragen`} onClick={async () => { await vorschlagEintragen(v, tag, typ); fertig() }}>
              <Icon name="plus" size={20} />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
