import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { alkoholSumme } from '../erkennung/alkohol'
import { fmt, wochenStart } from './format'

/** Dezente Zeile: reiner Alkohol heute / diese Woche / diesen Monat */
export default function AlkoholZeile({ tag, immer }: { tag: string; immer?: boolean }) {
  const woche = wochenStart(tag)
  const monat = tag.slice(0, 8) + '01'
  const von = woche < monat ? woche : monat
  const liste = useLiveQuery(() => db.eintraege.where('datum').between(von, tag, true, true).toArray(), [von, tag])
  if (!liste) return null
  const heute = alkoholSumme(liste.filter((e) => e.datum === tag))
  const w = alkoholSumme(liste.filter((e) => e.datum >= woche))
  const m = alkoholSumme(liste.filter((e) => e.datum >= monat))
  if (!m.drinks && !w.drinks && !immer) return null
  const teil = (titel: string, x: { g: number; drinks: number }) => (
    <span><b>{titel}</b> {x.drinks ? `${x.drinks} ${x.drinks === 1 ? 'Drink' : 'Drinks'} · ${fmt(x.g)} g` : '–'}</span>
  )
  return (
    <div className="alkohol-zeile" aria-label="Alkohol">
      <span className="alkohol-titel">🍺 Alkohol (reiner Alkohol)</span>
      <div className="alkohol-werte">
        {teil('Heute', heute)}
        {teil('Woche', w)}
        {teil('Monat', m)}
      </div>
    </div>
  )
}
