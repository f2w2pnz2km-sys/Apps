import { createPortal } from 'react-dom'
import { summe, type Eintrag, type Einstellungen } from '../db'
import { tagMikro } from '../mikroTag'
import MikroListe from '../ui/MikroListe'
import Icon from '../ui/Icon'
import { fmt, tagTitel } from '../ui/format'
import { useRunterwischen } from '../ui/runterwischen'

/** Bottom-Sheet: alles, was an einem Tag gegessen wurde – Makros und Mikronährstoffe */
export default function NaehrstoffBlatt({ tag, eintraege, ziel, kcalZiel, zu }: {
  tag: string
  eintraege: Eintrag[]
  ziel: Einstellungen
  kcalZiel: number
  zu: () => void
}) {
  const s = summe(eintraege)
  const t = tagMikro(eintraege)
  const makros = [
    { name: 'Kalorien', wert: s.kcal, ziel: kcalZiel, einheit: 'kcal', farbe: 'var(--akzent)' },
    { name: 'Eiweiß', wert: s.eiweiss_g, ziel: ziel.eiweiss_ziel_g, einheit: 'g', farbe: 'var(--eiweiss)' },
    { name: 'Kohlenhydrate', wert: s.kohlenhydrate_g, ziel: ziel.kohlenhydrate_ziel_g, einheit: 'g', farbe: 'var(--kh)' },
    { name: 'Fett', wert: s.fett_g, ziel: ziel.fett_ziel_g, einheit: 'g', farbe: 'var(--fett)' },
  ]

  const wischRef = useRunterwischen(zu)

  return createPortal(
    <div className="blatt-hg" onClick={zu}>
      <div ref={wischRef} className="blatt" role="dialog" aria-label="Nährstoffe" onClick={(ev) => ev.stopPropagation()}>
        <div className="blatt-griff" />
        <div className="karte-kopf">
          <div>
            <h2 style={{ margin: 0 }}>Nährstoffe</h2>
            <div className="klein">{tagTitel(tag)} · {eintraege.length} {eintraege.length === 1 ? 'Eintrag' : 'Einträge'}</div>
          </div>
          <button className="geist rund" aria-label="Schließen" onClick={zu}><Icon name="x" /></button>
        </div>

        <div className="mikro-gruppe">
          <h3>Makros</h3>
          {makros.map((m) => (
            <div key={m.name} className="mikro-zeile">
              <div className="mikro-kopf">
                <span className="mikro-name">{m.name}</span>
                <span className="mikro-wert"><b>{fmt(m.wert)} {m.einheit}</b><span className="klein"> / {fmt(m.ziel)} {m.einheit}</span></span>
              </div>
              <div className="balken-bahn">
                <div className={`balken-fuell${m.wert > m.ziel * 1.05 ? ' ueber' : ''}`} style={{ width: `${Math.min(100, m.ziel ? (m.wert / m.ziel) * 100 : 0)}%`, background: m.wert > m.ziel * 1.05 ? undefined : m.farbe }} />
              </div>
            </div>
          ))}
        </div>

        {!eintraege.length ? (
          <p className="klein">Noch nichts eingetragen.</p>
        ) : (
          <MikroListe mikro={t.summe} geschlecht={ziel.geschlecht} quellen={t.quellen} />
        )}

        {t.ohne.length > 0 && (
          <p className="tipp warn klein" style={{ marginTop: 12 }}>
            <Icon name="info" size={18} />
            <span>Ohne Mikro-Werte ({fmt((1 - t.abdeckung) * 100)} % der kcal): {t.ohne.slice(0, 5).join(', ')}{t.ohne.length > 5 ? ` + ${t.ohne.length - 5} weitere` : ''}. Diese fehlen in den Summen.</span>
          </p>
        )}
        <p className="klein mikro-fuss">
          Tippe auf einen Nährstoff, um zu sehen, woher er kam. Werte sind Richtwerte (Durchschnitt pro Lebensmittel oder Schätzung von Claude), keine Laborwerte.
          Tagesziele: DGE-Referenzwerte für Erwachsene{ziel.geschlecht ? ` (${ziel.geschlecht === 'w' ? 'Frau' : 'Mann'})` : ' (Mann – Geschlecht im Profil eintragen)'}; Zucker WHO-Obergrenze.
        </p>
      </div>
    </div>,
    document.body,
  )
}
