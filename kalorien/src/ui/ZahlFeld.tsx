import { useEffect, useState } from 'react'
import { fmt } from './format'

/** Zahlenfeld, das deutsches Komma versteht (iPhone-Tastatur: „75,5“) */
export function zahlLesen(s: string): number {
  const n = Number(s.replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : NaN
}

export default function ZahlFeld({ wert, setWert, stellen = 1, placeholder, ...rest }: {
  wert: number | undefined
  setWert: (n: number) => void
  stellen?: number
  placeholder?: string
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const anzeige = (n?: number) => (n ? fmt(n, stellen).replace(/\./g, '') : '')
  const [text, setText] = useState(anzeige(wert))
  // von außen geändert (z. B. Speichern/Import) → übernehmen, solange es nicht nur die eigene Eingabe ist
  useEffect(() => {
    if (zahlLesen(text) !== (wert || 0) && !(text === '' && !wert)) setText(anzeige(wert))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wert])
  return (
    <input
      {...rest}
      type="text"
      inputMode={stellen ? 'decimal' : 'numeric'}
      placeholder={placeholder}
      value={text}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d,.\s]/g, '')
        setText(t)
        const n = zahlLesen(t)
        setWert(t.trim() === '' || Number.isNaN(n) ? 0 : n)
      }}
    />
  )
}
