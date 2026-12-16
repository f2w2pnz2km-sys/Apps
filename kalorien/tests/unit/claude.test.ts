import { describe, expect, it } from 'vitest'
import {
  alsKomponente, antwortLesen, AnweisungStattAntwort, ANWEISUNG_MARKE, ergebnisSumme, vorlageMitBild, vorlageNochmal, vorlageOhneInfos,
} from '../../src/claudeApp'

const NEU = {
  name: 'Putenschnitzel mit Pommes',
  lebensmittel: [
    { name: 'Putenschnitzel paniert', menge: 180, einheit: 'g', kcal: 380, eiweiss_g: 42, kohlenhydrate_g: 14, fett_g: 16, mikro: { salz_g: 1.2, eisen_mg: null } },
    { name: 'Pommes', menge: 150, einheit: 'g', kcal: 435, eiweiss_g: 5.1, kohlenhydrate_g: 54, fett_g: 21.3 },
    { name: 'Cola', menge: 330, einheit: 'ml', kcal: 139, eiweiss_g: 0, kohlenhydrate_g: 35, fett_g: 0 },
  ],
  sicherheit: 'mittel',
  rueckfrage: null,
}
const ALT = { name: 'Döner', portion: '1 groß', gramm: 450, ml: null, kcal: 780, eiweiss_g: 38, kohlenhydrate_g: 70, fett_g: 36, sicherheit: 'hoch', bestandteile: ['Fladenbrot', 'Fleisch'], rueckfrage: null, mikro: { salz_g: 4 } }

describe('Claude-Antwort lesen', () => {
  it('liest das neue Format und rechnet die Summen selbst', () => {
    const e = antwortLesen('```json\n' + JSON.stringify(NEU) + '\n```')
    expect(e.altFormat).toBe(false)
    expect(e.lebensmittel).toHaveLength(3)
    expect(e.lebensmittel[2].einheit).toBe('ml')
    expect(ergebnisSumme(e)).toEqual({ kcal: 954, eiweiss_g: 47.1, kohlenhydrate_g: 103, fett_g: 37.3 })
    expect(e.lebensmittel[0].mikro?.sal).toBe(1.2)
  })

  it('liest das alte Format weiterhin', () => {
    const e = antwortLesen('```\n' + JSON.stringify(ALT) + '\n```')
    expect(e.altFormat).toBe(true)
    expect(e.name).toBe('Döner')
    expect(e.lebensmittel[0]).toMatchObject({ menge: 450, einheit: 'g', kcal: 780 })
    expect(e.bestandteile).toEqual(['Fladenbrot', 'Fleisch'])
  })

  it('nimmt bei mehreren Codeblöcken den letzten gültigen', () => {
    const erst = { ...NEU, name: 'Erste Version' }
    const zweit = { ...NEU, name: 'Korrigiert' }
    const text = 'Hier:\n```json\n' + JSON.stringify(erst) + '\n```\nKorrektur:\n```json\n' + JSON.stringify(zweit) + '\n```\n```json\n{ kaputt\n```'
    expect(antwortLesen(text).name).toBe('Korrigiert')
  })

  it('ignoriert Text drumherum und typografische Anführungszeichen', () => {
    const json = JSON.stringify(NEU).replace(/"/g, '“')
    expect(antwortLesen('Gern! Hier ist die Schätzung: ' + json + ' Guten Appetit').lebensmittel).toHaveLength(3)
  })

  it('erkennt Antworten ohne Codeblock-Zäune', () => {
    expect(antwortLesen('blabla ' + JSON.stringify(NEU) + ' bla').name).toBe('Putenschnitzel mit Pommes')
  })

  it('meldet, wenn noch die Anweisung in der Zwischenablage ist', () => {
    expect(() => antwortLesen(vorlageOhneInfos('Ich brate mit Öl'))).toThrow(AnweisungStattAntwort)
    expect(() => antwortLesen(vorlageMitBild({ fotos: 1, text: 'Pizza' }))).toThrow(AnweisungStattAntwort)
  })

  it('findet die Antwort auch, wenn die Anweisung mit kopiert wurde', () => {
    const text = vorlageOhneInfos() + 'Pizza\n\n```json\n' + JSON.stringify(NEU) + '\n```'
    expect(antwortLesen(text).name).toBe('Putenschnitzel mit Pommes')
  })

  it('liest eine Rückfrage ohne Lebensmittel', () => {
    const e = antwortLesen('```json\n{"name":"?","lebensmittel":[],"sicherheit":"niedrig","rueckfrage":"Wie groß war die Portion?"}\n```')
    expect(e.rueckfrage).toBe('Wie groß war die Portion?')
  })

  it('wirft verständlich bei Unsinn', () => {
    expect(() => antwortLesen('Was hast du gegessen?')).toThrow(/Codeblock/)
  })

  it('macht Bestandteile mit änderbarer Menge', () => {
    const k = alsKomponente({ name: 'Reis', menge: 200, einheit: 'g', kcal: 260, eiweiss_g: 5, kohlenhydrate_g: 56, fett_g: 0.6, mikro: { bal: 1 } })
    expect(k.pro100.kcal).toBe(130)
    expect(k.mikro100?.bal).toBe(0.5)
    const ohne = alsKomponente({ name: 'Soße', menge: 0, einheit: 'g', kcal: 80, eiweiss_g: 0, kohlenhydrate_g: 4, fett_g: 7 })
    expect(ohne).toMatchObject({ einheit: '%', menge: 100, kcal: 80 })
  })
})

describe('Vorlage „ohne Infos“', () => {
  it('enthält den geforderten Text, keine Foto-/Typ-Zeile und endet mit MEIN ESSEN + Zeilenumbruch', () => {
    const v = vorlageOhneInfos()
    expect(v.startsWith('Du schätzt Nährwerte für mein Ernährungstagebuch.')).toBe(true)
    expect(v).toContain('Vielleicht hänge ich auch Bilder an.')
    expect(v).toContain('Steht unten noch nichts und ist kein Bild dabei, antworte nur: „Was hast du gegessen?“')
    expect(v).not.toContain('Ich habe kein Foto.')
    expect(v).not.toContain('Mahlzeit-Typ')
    expect(v.endsWith(ANWEISUNG_MARKE + '\n')).toBe(true)
  })

  it('enthält außer den Dauer-Hinweisen keine Daten aus der App', () => {
    const ohne = vorlageOhneInfos('')
    const mit = vorlageOhneInfos('Ich brate meistens mit Öl\nMilch 1,5 %')
    // Unterschied sind genau die Hinweis-Zeilen, direkt über MEIN ESSEN
    expect(mit.replace('Das gilt bei mir immer:\nIch brate meistens mit Öl\nMilch 1,5 %\n', '')).toBe(ohne)
    expect(mit.indexOf('Milch 1,5 %')).toBeLessThan(mit.indexOf(ANWEISUNG_MARKE))
    // keine Zahlen außer denen im Format-Beispiel
    expect(ohne.replace(/```json[\s\S]*?```/, '')).not.toMatch(/\d{2,}/)
  })

  it('„mit Bild“ nimmt Text und Anzahl der Fotos mit', () => {
    const v = vorlageMitBild({ fotos: 3, text: 'Mensa, große Portion' })
    expect(v).toContain('3 Fotos')
    expect(v.endsWith('Mensa, große Portion')).toBe(true)
  })

  it('„Nochmal fragen“ schickt das bisherige Ergebnis mit', () => {
    const v = vorlageNochmal({ bisher: '{"name":"X"}', antwort: '300 g' })
    expect(v).toContain('{"name":"X"}')
    expect(v.trim().endsWith('Antwort auf deine Rückfrage: 300 g')).toBe(true)
  })
})
