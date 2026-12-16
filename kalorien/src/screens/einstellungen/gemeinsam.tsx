// Gemeinsames für die Einstellungs-Unterseiten
import type { ReactNode } from 'react'
import { einstellungenSetzen, EINSTELLUNGS_GRUPPEN, ladeEinstellungen, STANDARD_EINSTELLUNGEN, type Einstellungen } from '../../db'
import Icon from '../../ui/Icon'
import { frage } from '../../ui/Dialog'
import { toastRueckgaengig } from '../../ui/toast'

export function Unterseite({ titel, zurueck, children }: { titel: string; zurueck: () => void; children: ReactNode }) {
  return (
    <div className="unterseite">
      <div className="unterseite-kopf">
        <button className="zurueck-knopf" onClick={zurueck} aria-label="Zurück zu Mehr"><Icon name="links" size={22} /> Mehr</button>
      </div>
      <h1>{titel}</h1>
      {children}
    </div>
  )
}

/** „Auf Standard zurücksetzen“ für eine Gruppe – mit Rückgängig */
export function Zuruecksetzen({ gruppe, name }: { gruppe: keyof typeof EINSTELLUNGS_GRUPPEN; name: string }) {
  return (
    <button className="geist voll" onClick={async () => {
      if (!(await frage({ titel: `${name} zurücksetzen?`, text: 'Alle Einstellungen dieser Gruppe bekommen wieder ihre Standardwerte.', ok: 'Zurücksetzen' }))) return
      const alt = await ladeEinstellungen()
      const keys = EINSTELLUNGS_GRUPPEN[gruppe] as readonly (keyof Einstellungen)[]
      const vorher = Object.fromEntries(keys.map((k) => [k, alt[k]])) as Partial<Einstellungen>
      await einstellungenSetzen(Object.fromEntries(keys.map((k) => [k, STANDARD_EINSTELLUNGEN[k]])) as Partial<Einstellungen>)
      toastRueckgaengig(`${name}: Standard wiederhergestellt`, () => einstellungenSetzen(vorher))
    }}>
      <Icon name="zurueckdrehen" size={18} /> Auf Standard zurücksetzen
    </button>
  )
}

export const setzen = (teil: Partial<Einstellungen>) => einstellungenSetzen(teil)
