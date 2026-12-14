import { useState } from 'react'
import Heute from './screens/Heute'
import Erfassen from './screens/Erfassen'
import Verlauf from './screens/Verlauf'
import EinstellungenScreen from './screens/Einstellungen'
import Pruefen from './screens/Pruefen'
import { datumKey } from './db'

export type Ansicht =
  | { screen: 'heute' }
  | { screen: 'erfassen' }
  | { screen: 'verlauf' }
  | { screen: 'einstellungen' }
  | { screen: 'bearbeiten'; id: number }

export default function App() {
  const [ansicht, setAnsicht] = useState<Ansicht>({ screen: 'heute' })
  const [tag, setTag] = useState(datumKey())
  const geh = (a: Ansicht) => {
    setAnsicht(a)
    window.scrollTo(0, 0)
  }

  return (
    <div className="app">
      <main>
        {ansicht.screen === 'heute' && <Heute tag={tag} setTag={setTag} geh={geh} />}
        {ansicht.screen === 'erfassen' && <Erfassen fertig={() => geh({ screen: 'heute' })} />}
        {ansicht.screen === 'verlauf' && (
          <Verlauf
            oeffneTag={(d) => {
              setTag(d)
              geh({ screen: 'heute' })
            }}
          />
        )}
        {ansicht.screen === 'einstellungen' && <EinstellungenScreen />}
        {ansicht.screen === 'bearbeiten' && (
          <Pruefen eintragId={ansicht.id} fertig={() => geh({ screen: 'heute' })} />
        )}
      </main>
      <nav className="leiste">
        <button className={ansicht.screen === 'heute' ? 'aktiv' : ''} onClick={() => { setTag(datumKey()); geh({ screen: 'heute' }) }}>
          <span>🏠</span>Heute
        </button>
        <button className={ansicht.screen === 'verlauf' ? 'aktiv' : ''} onClick={() => geh({ screen: 'verlauf' })}>
          <span>📅</span>Verlauf
        </button>
        <button className="kamera" aria-label="Erfassen" onClick={() => geh({ screen: 'erfassen' })}>
          📷
        </button>
        <button className={ansicht.screen === 'einstellungen' ? 'aktiv' : ''} onClick={() => geh({ screen: 'einstellungen' })}>
          <span>⚙️</span>Einstellungen
        </button>
      </nav>
    </div>
  )
}
