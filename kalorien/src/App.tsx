import { useState } from 'react'
import Heute from './screens/Heute'
import Erfassen from './screens/Erfassen'
import Statistik from './screens/Statistik'
import Ziele from './screens/Ziele'
import EinstellungenScreen from './screens/Einstellungen'
import Pruefen from './screens/Pruefen'
import Icon from './ui/Icon'
import { datumKey, type MahlzeitTyp } from './db'

export type Ansicht =
  | { screen: 'heute' }
  | { screen: 'erfassen'; typ?: MahlzeitTyp }
  | { screen: 'statistik' }
  | { screen: 'ziele' }
  | { screen: 'einstellungen' }
  | { screen: 'bearbeiten'; id: number }

const TABS: { screen: 'heute' | 'statistik' | 'ziele' | 'einstellungen'; titel: string; icon: string }[] = [
  { screen: 'heute', titel: 'Heute', icon: 'heute' },
  { screen: 'statistik', titel: 'Verlauf', icon: 'woche' },
  { screen: 'ziele', titel: 'Ziele', icon: 'ziele' },
  { screen: 'einstellungen', titel: 'Mehr', icon: 'mehr' },
]

export default function App() {
  const [ansicht, setAnsicht] = useState<Ansicht>({ screen: 'heute' })
  const [tag, setTag] = useState(datumKey())
  const geh = (a: Ansicht) => {
    setAnsicht(a)
    window.scrollTo(0, 0)
  }
  const tab = (t: (typeof TABS)[number]) => (
    <button
      key={t.screen}
      className={ansicht.screen === t.screen ? 'aktiv' : ''}
      onClick={() => {
        if (t.screen === 'heute') setTag(datumKey())
        geh({ screen: t.screen })
      }}
    >
      <Icon name={t.icon} />
      {t.titel}
    </button>
  )

  return (
    <div className="app">
      <main key={ansicht.screen} className="einblenden">
        {ansicht.screen === 'heute' && <Heute tag={tag} setTag={setTag} geh={geh} />}
        {ansicht.screen === 'erfassen' && <Erfassen typStart={ansicht.typ} tag={tag} fertig={() => geh({ screen: 'heute' })} />}
        {ansicht.screen === 'statistik' && (
          <Statistik
            oeffneTag={(d) => {
              setTag(d)
              geh({ screen: 'heute' })
            }}
          />
        )}
        {ansicht.screen === 'ziele' && <Ziele />}
        {ansicht.screen === 'einstellungen' && <EinstellungenScreen />}
        {ansicht.screen === 'bearbeiten' && <Pruefen eintragId={ansicht.id} fertig={() => geh({ screen: 'heute' })} />}
      </main>
      <nav className="leiste" aria-label="Navigation">
        {tab(TABS[0])}
        {tab(TABS[1])}
        <button className="kamera" aria-label="Essen erfassen" onClick={() => geh({ screen: 'erfassen' })}>
          <Icon name="kamera" size={28} />
        </button>
        {tab(TABS[2])}
        {tab(TABS[3])}
      </nav>
    </div>
  )
}
