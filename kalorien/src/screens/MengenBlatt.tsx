import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Lebensmittel } from '../erkennung/lebensmittel'
import { komponenteAus, zubereiten, ZUBEREITUNG_ARTEN, type Komponente } from '../erkennung/text'
import { naehrwerte, portionsAuswahl } from '../erkennung/suche'
import ZahlFeld from '../ui/ZahlFeld'
import Icon from '../ui/Icon'
import { fmt } from '../ui/format'
import { useRunterwischen } from '../ui/runterwischen'

const ZUB = [
  ['paniert', ZUBEREITUNG_ARTEN.PANIERT],
  ['gebraten', ZUBEREITUNG_ARTEN.GEBRATEN],
  ['überbacken', ZUBEREITUNG_ARTEN.UEBERBACKEN],
  ['light', ZUBEREITUNG_ARTEN.LIGHT],
] as const

/** Bottom-Sheet: Portion/Menge wählen, optional Zubereitung, Live-Nährwerte */
export default function MengenBlatt({ lm, start, zu, hinzu, ersetzen, knopf }: {
  lm: Lebensmittel
  start?: number
  zu: () => void
  hinzu: (k: Komponente) => void
  ersetzen?: boolean
  /** Beschriftung des Knopfs (Standard: Hinzufügen) */
  knopf?: string
}) {
  const portionen = useMemo(() => portionsAuswahl(lm), [lm])
  const [basis, setBasis] = useState(start ?? lm.portion) // g/ml einer gewählten Einheit
  const [anzahl, setAnzahl] = useState(1)
  const [gramm, setGramm] = useState(start ?? lm.portion)
  const [zub, setZub] = useState<string[]>([])
  const e = lm.getraenk ? 'ml' : 'g'

  const lmZ = useMemo(() => zubereiten(lm, ZUB.filter(([n]) => zub.includes(n)).map(([, z]) => z)), [lm, zub])
  const n = naehrwerte(lmZ, gramm)
  const moeglicheZub = lm.getraenk ? [] : ZUB.filter(([n2, z]) => n2 === 'light' || !z.schonDrin?.test(lm.id.replace(/-/g, '')))

  const einheitWaehlen = (g: number) => { setBasis(g); setGramm(Math.round(g * anzahl)) }
  const anzahlSetzen = (a: number) => { setAnzahl(a); if (a > 0) setGramm(Math.round(basis * a)) }

  const wischRef = useRunterwischen(zu)

  return createPortal(
    <div className="blatt-hg" onClick={zu}>
      <div ref={wischRef} className="blatt" role="dialog" aria-label={`Menge für ${lm.name}`} onClick={(ev) => ev.stopPropagation()}>
        <div className="blatt-griff" />
        <div className="karte-kopf">
          <div style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0 }}>{lmZ.name}</h2>
            <div className="klein">{fmt(lmZ.kcal)} kcal pro 100 {e}{lm.kategorie ? ` · ${lm.kategorie}` : ''}</div>
          </div>
          <button className="geist rund" aria-label="Schließen" onClick={zu}><Icon name="x" /></button>
        </div>

        <div className="chips">
          {portionen.map((p) => (
            <button key={p.name} className={p.g === basis ? 'chip aktiv' : 'chip'} onClick={() => einheitWaehlen(p.g)}>{p.name}</button>
          ))}
        </div>

        <div className="mengen-zeile">
          <label>
            <span className="klein">Anzahl</span>
            <div className="stepper">
              <button className="sekundaer rund" aria-label="Weniger" onClick={() => anzahlSetzen(Math.max(0.5, anzahl - (anzahl > 1 ? 1 : 0.5)))}>−</button>
              <span className="stepper-wert">{fmt(anzahl, 1)}</span>
              <button className="sekundaer rund" aria-label="Mehr" onClick={() => anzahlSetzen(anzahl < 1 ? anzahl + 0.5 : anzahl + 1)}>+</button>
            </div>
          </label>
          <label>
            <span className="klein">Menge in {e}</span>
            <ZahlFeld wert={gramm} stellen={0} setWert={(g) => setGramm(g)} aria-label={`Menge in ${e}`} />
          </label>
        </div>

        {moeglicheZub.length > 0 && (
          <div className="chips" style={{ marginTop: 10 }}>
            {moeglicheZub.map(([name]) => (
              <button key={name} className={zub.includes(name) ? 'chip aktiv' : 'chip'}
                onClick={() => setZub(zub.includes(name) ? zub.filter((x) => x !== name) : [...zub, name])}>{name}</button>
            ))}
          </div>
        )}

        <div className="erkannt-summe blatt-summe">
          <span>{fmt(n.kcal)} kcal</span>
          <span className="klein">E {fmt(n.eiweiss_g)} g · KH {fmt(n.kohlenhydrate_g)} g · F {fmt(n.fett_g)} g</span>
        </div>
        <button className="gross" disabled={gramm <= 0} onClick={() => hinzu(komponenteAus(lmZ, gramm))}>
          {knopf ?? (ersetzen ? 'Übernehmen' : 'Hinzufügen')}
        </button>
      </div>
    </div>,
    document.body,
  )
}
