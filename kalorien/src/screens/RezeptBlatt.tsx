import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { db, eigenesAlsLebensmittel } from '../db'
import type { Lebensmittel } from '../erkennung/lebensmittel'
import { baueIndex, norm, summieren, textErkennen } from '../erkennung/text'
import ZahlFeld from '../ui/ZahlFeld'
import Icon from '../ui/Icon'
import { fmt } from '../ui/format'
import { toast } from '../ui/toast'
import { useRunterwischen } from '../ui/runterwischen'

/** Rezept aus Zutaten anlegen: „500 g Nudeln, 400 g Hackfleisch, 1 Glas Tomatensoße“ → pro Portion */
export default function RezeptBlatt({ index, zu, gespeichert }: {
  index: ReturnType<typeof baueIndex>
  zu: () => void
  gespeichert: (lm: Lebensmittel) => void
}) {
  const [name, setName] = useState('')
  const [zutaten, setZutaten] = useState('')
  const [portionen, setPortionen] = useState(4)
  const [fehler, setFehler] = useState<string>()

  const ergebnis = useMemo(() => (zutaten.trim() ? textErkennen(zutaten, index) : undefined), [zutaten, index])
  const teile = (ergebnis?.komponenten ?? []).filter((k) => !k.enthalten && k.menge > 0)
  const gesamt = summieren(teile)
  const gramm = teile.reduce((a, k) => a + k.menge, 0)
  const p = Math.max(1, portionen || 1)

  async function speichern() {
    setFehler(undefined)
    const n = name.trim()
    if (!n) return setFehler('Bitte gib dem Rezept einen Namen.')
    if (!teile.length || gramm <= 0) return setFehler('Bitte Zutaten mit Mengen eintragen.')
    const f = 100 / gramm
    const r = (x: number) => Math.round(x * f * 10) / 10
    const schluessel = norm(n)
    const alt = await db.eigene.where('schluessel').equals(schluessel).first()
    const eintrag = {
      ...(alt?.id !== undefined ? { id: alt.id } : {}),
      schluessel, name: n, einheit: 'g' as const,
      kcal: Math.round(gesamt.kcal * f), eiweiss: r(gesamt.eiweiss_g), kh: r(gesamt.kohlenhydrate_g), fett: r(gesamt.fett_g),
      portion: Math.round(gramm / p), portionName: 'Portion', erstellt: alt?.erstellt ?? Date.now(),
    }
    const id = await db.eigene.put(eintrag)
    toast(`Rezept „${n}“ gespeichert`)
    gespeichert(eigenesAlsLebensmittel({ ...eintrag, id: id as number }))
  }

  const wischRef = useRunterwischen(zu)

  return createPortal(
    <div className="blatt-hg" onClick={zu}>
      <div ref={wischRef} className="blatt" role="dialog" aria-label="Rezept anlegen" onClick={(ev) => ev.stopPropagation()}>
        <div className="blatt-griff" />
        <div className="karte-kopf">
          <h2 style={{ margin: 0 }}>Rezept anlegen</h2>
          <button className="geist rund" aria-label="Schließen" onClick={zu}><Icon name="x" /></button>
        </div>
        <label className="feld">
          <span>Name</span>
          <input value={name} placeholder="z. B. Omas Lasagne" onChange={(ev) => setName(ev.target.value)} />
        </label>
        <label className="feld">
          <span>Zutaten (mit Mengen, durch Komma oder neue Zeile getrennt)</span>
          <textarea rows={4} value={zutaten} placeholder={'500 g Nudeln\n400 g Hackfleisch\n500 g Tomatensoße\n100 g Käse'} onChange={(ev) => setZutaten(ev.target.value)} />
        </label>
        <label className="feld">
          <span>Ergibt Portionen</span>
          <ZahlFeld wert={portionen} stellen={0} setWert={setPortionen} aria-label="Anzahl Portionen" />
        </label>

        {teile.length > 0 && (
          <div className="erkannt">
            {teile.map((k, i) => (
              <div key={i} className="erkannt-zeile">
                <span>{k.name}</span>
                <span className="klein">{fmt(k.menge)} {k.einheit}{k.explizit ? '' : ' (typisch)'} · {fmt(k.kcal)} kcal</span>
              </div>
            ))}
            {ergebnis && ergebnis.unbekannt.length > 0 && (
              <div className="erkannt-zeile unbekannt"><span>Nicht erkannt: {ergebnis.unbekannt.join(', ')}</span></div>
            )}
            <div className="erkannt-summe">
              <span>{fmt(gesamt.kcal / p)} kcal pro Portion</span>
              <span className="klein">{fmt(gramm / p)} g · E {fmt(gesamt.eiweiss_g / p)} · KH {fmt(gesamt.kohlenhydrate_g / p)} · F {fmt(gesamt.fett_g / p)}</span>
            </div>
          </div>
        )}
        {fehler && <p className="fehler">{fehler}</p>}
        <button className="gross" disabled={!teile.length} onClick={speichern}>Speichern & Menge wählen</button>
        <p className="klein" style={{ textAlign: 'center' }}>Landet unter „Meine“ und wird beim Tippen erkannt – auch „halbe Portion Omas Lasagne“.</p>
      </div>
    </div>,
    document.body,
  )
}
