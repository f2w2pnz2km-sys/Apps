import { useState } from 'react'
import { createPortal } from 'react-dom'
import { db, eigenesAlsLebensmittel } from '../db'
import type { Lebensmittel } from '../erkennung/lebensmittel'
import { norm } from '../erkennung/text'
import ZahlFeld from '../ui/ZahlFeld'
import Icon from '../ui/Icon'
import { toast } from '../ui/toast'

/** Eigenes Lebensmittel anlegen (Werte von der Packung) – oder Schnelleintrag (nur kcal) */
export default function EigenesBlatt({ name: start, schnell, zu, gespeichert }: {
  name: string
  schnell?: boolean
  zu: () => void
  gespeichert: (lm: Lebensmittel) => void
}) {
  const [name, setName] = useState(start)
  const [bezug, setBezug] = useState<'100' | 'portion'>('100')
  const [einheit, setEinheit] = useState<'g' | 'ml'>('g')
  const [portion, setPortion] = useState(100)
  const [portionName, setPortionName] = useState('Portion')
  const [kcal, setKcal] = useState(0)
  const [e, setE] = useState(0)
  const [kh, setKh] = useState(0)
  const [f, setF] = useState(0)
  const [fehler, setFehler] = useState<string>()

  async function speichern() {
    setFehler(undefined)
    if (schnell) {
      gespeichert({ id: 'schnell', name: name.trim() || 'Schnelleintrag', syn: [], clip: '', kcal, eiweiss: e, kh, fett: f, portion: 100 })
      return
    }
    const n = name.trim()
    if (!n) return setFehler('Bitte einen Namen eingeben.')
    if (portion <= 0) return setFehler('Bitte eine Portionsgröße eingeben.')
    const k = bezug === 'portion' ? 100 / portion : 1
    const r = (x: number) => Math.round(x * k * 10) / 10
    const schluessel = norm(n)
    const alt = await db.eigene.where('schluessel').equals(schluessel).first()
    const eintrag = {
      ...(alt?.id !== undefined ? { id: alt.id } : {}),
      schluessel, name: n, einheit, kcal: Math.round(kcal * k), eiweiss: r(e), kh: r(kh), fett: r(f),
      portion, portionName: portionName.trim() || 'Portion', erstellt: alt?.erstellt ?? Date.now(),
    }
    const id = await db.eigene.put(eintrag)
    toast(alt ? `„${n}“ aktualisiert` : `„${n}“ gespeichert`)
    gespeichert(eigenesAlsLebensmittel({ ...eintrag, id: id as number }))
  }

  const pro = schnell ? 'gesamt' : bezug === '100' ? `pro 100 ${einheit}` : `pro ${portionName || 'Portion'}`
  return createPortal(
    <div className="blatt-hg" onClick={zu}>
      <div className="blatt" role="dialog" aria-label={schnell ? 'Schnelleintrag' : 'Eigenes Lebensmittel'} onClick={(ev) => ev.stopPropagation()}>
        <div className="blatt-griff" />
        <div className="karte-kopf">
          <h2 style={{ margin: 0 }}>{schnell ? 'Schnelleintrag' : 'Eigenes Lebensmittel'}</h2>
          <button className="geist rund" aria-label="Schließen" onClick={zu}><Icon name="x" /></button>
        </div>
        {schnell && <p className="klein" style={{ marginTop: -6 }}>Nur Kalorien bekannt? Einfach eintragen – Makros sind optional.</p>}

        <label className="feld">
          <span>Name</span>
          <input value={name} placeholder={schnell ? 'z. B. Kantinenessen' : 'z. B. Proteinriegel Cookie'} onChange={(ev) => setName(ev.target.value)} />
        </label>

        {!schnell && (
          <>
            <div className="segment" style={{ display: 'flex', margin: '10px 0' }}>
              <button style={{ flex: 1 }} className={einheit === 'g' ? 'aktiv' : ''} onClick={() => setEinheit('g')}>Essen (g)</button>
              <button style={{ flex: 1 }} className={einheit === 'ml' ? 'aktiv' : ''} onClick={() => setEinheit('ml')}>Getränk (ml)</button>
            </div>
            <div className="mengen-zeile">
              <label className="feld"><span>Portion heißt</span><input value={portionName} onChange={(ev) => setPortionName(ev.target.value)} /></label>
              <label className="feld"><span>Portion in {einheit}</span><ZahlFeld wert={portion} stellen={0} setWert={setPortion} /></label>
            </div>
            <div className="segment" style={{ display: 'flex', margin: '10px 0 4px' }}>
              <button style={{ flex: 1 }} className={bezug === '100' ? 'aktiv' : ''} onClick={() => setBezug('100')}>Werte pro 100 {einheit}</button>
              <button style={{ flex: 1 }} className={bezug === 'portion' ? 'aktiv' : ''} onClick={() => setBezug('portion')}>pro Portion</button>
            </div>
          </>
        )}

        <div className="naehr-gitter">
          <label className="feld"><span>kcal {pro}</span><ZahlFeld wert={kcal} stellen={0} setWert={setKcal} aria-label="Kalorien" /></label>
          <label className="feld"><span>Eiweiß g</span><ZahlFeld wert={e} setWert={setE} aria-label="Eiweiß" /></label>
          <label className="feld"><span>Kohlenh. g</span><ZahlFeld wert={kh} setWert={setKh} aria-label="Kohlenhydrate" /></label>
          <label className="feld"><span>Fett g</span><ZahlFeld wert={f} setWert={setF} aria-label="Fett" /></label>
        </div>
        {fehler && <p className="fehler">{fehler}</p>}
        <button className="gross" disabled={kcal <= 0} onClick={speichern}>
          {schnell ? 'Hinzufügen' : 'Speichern & Menge wählen'}
        </button>
        {!schnell && <p className="klein" style={{ textAlign: 'center' }}>Wird unter „Meine“ gespeichert und in der Suche gefunden.</p>}
      </div>
    </div>,
    document.body,
  )
}
