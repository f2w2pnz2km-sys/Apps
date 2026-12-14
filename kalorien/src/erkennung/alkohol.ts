// Alkoholgehalt (Vol-%) der Getränke – Richtwerte; Longdrinks/Cocktails nach typischem Rezept.
// Reiner Alkohol in g = ml × Vol-% / 100 × 0,789
import { LEBENSMITTEL, LM_NACH_ID } from './lebensmittel'
import { norm } from './text'
import type { Eintrag } from '../db'

const VOL: Record<string, number> = {
  // Bier
  bier: 4.9, radler: 2.5, 'bier-flasche': 4.9, 'bier-mass': 5.5, weizenbier: 5.3, 'craft-beer': 6.5, mixbier: 2.5,
  pils: 4.9, helles: 5, koelsch: 4.8, altbier: 4.8, 'weizen-hell': 5.3, 'weizen-dunkel': 5.3, dunkel: 4.8, bockbier: 7,
  heineken: 5, corona: 4.5, desperados: 5.9, diesel: 2.5, russ: 2.7, mixery: 2.5, cider: 5, 'cider-flasche': 4.5,
  // Wein & Sekt
  wein: 12, sekt: 11, rotwein: 13, weisswein: 12, weinschorle: 6, gluehwein: 9, 'rotwein-trocken': 13, 'rotwein-lieblich': 11,
  'weisswein-trocken': 12, 'weisswein-lieblich': 10, rose: 11.5, federweisser: 6, 'sekt-trocken': 11, 'sekt-halbtrocken': 11,
  prosecco: 10.5, champagner: 12, portwein: 19, sangria: 7, eierpunsch: 8,
  // Spirituosen & Likör
  schnaps: 38, likoer: 20, shot: 25, wodka: 37.5, gin: 40, rum: 37.5, 'bacardi-razz': 32, whisky: 40, tequila: 38,
  jaegermeister: 35, ouzo: 38, sambuca: 38, korn: 32, obstler: 40, weinbrand: 36, absinth: 55, 'likoer-sahne': 17,
  amaretto: 28, eierlikoer: 20, 'licor-43': 31, malibu: 21, pfeffi: 18, limoncello: 30, campari: 25, 'aperol-pur': 11,
  wermut: 15, 'blue-curacao': 25, pfirsichlikoer: 18,
  // Longdrinks (4 cl auf ca. 250 ml)
  longdrink: 6, 'bacardi-cola': 6, 'bacardi-razz-sprite': 5, 'bacardi-razz-cola': 5, 'bacardi-fanta': 6, 'wodka-energy': 6,
  'wodka-o': 6, 'wodka-lemon': 6, 'wodka-sprite': 6, 'wodka-cola': 6, 'wodka-maracuja': 6, 'whisky-cola': 6.4,
  'whisky-cola-zero': 6.4, 'gin-tonic': 6.4, 'gin-lemon': 6.4, 'korn-cola': 5, 'jaeger-energy': 5.6, 'jaeger-cola': 5.6,
  'malibu-maracuja': 3.4, 'tequila-o': 6, 'ouzo-cola': 6, 'campari-orange': 5, 'moscow-mule': 8, 'dark-stormy': 8,
  'lillet-wild-berry': 4, 'bloody-mary': 8,
  // Cocktails
  cocktail: 10, 'cocktail-sahne': 8, aperol: 9, mojito: 8, caipirinha: 14, 'aperol-spritz': 9, hugo: 7, 'sex-on-the-beach': 8,
  'tequila-sunrise': 7, 'long-island': 14, 'pina-colada': 6, 'white-russian': 15, 'mai-tai': 15, margarita: 18,
  cosmopolitan: 18, negroni: 24, 'martini-cocktail': 30, 'whisky-sour': 15, 'blue-lagoon': 7,
  // Fertig gemischt
  'longdrink-dose-10': 10, 'longdrink-dose-5': 5, 'hard-seltzer': 4.5,
}

// Gespeicherte Namen (auch von gelernten Favoriten) → Datenbank-Eintrag
const NACH_NAME = new Map(LEBENSMITTEL.filter((l) => VOL[l.id]).map((l) => [norm(l.name), l.id]))

export function volVon(lmId: string, name: string): number {
  return VOL[lmId] ?? VOL[NACH_NAME.get(norm(name)) ?? ''] ?? 0
}

/** Reiner Alkohol in g und Anzahl alkoholischer Getränke eines Eintrags */
export function alkoholVon(e: Eintrag): { g: number; drinks: number } {
  const teile = e.komponenten?.length
    ? e.komponenten.filter((k) => !k.enthalten && k.einheit === 'ml').map((k) => ({ id: k.lmId, name: k.name, ml: k.menge }))
    : e.ml ? [{ id: '', name: e.name, ml: e.ml }] : []
  let g = 0
  let drinks = 0
  for (const t of teile) {
    const vol = volVon(t.id, t.name)
    if (!vol || t.ml <= 0) continue
    g += t.ml * (vol / 100) * 0.789
    // „2 Bier“ als 1 l gespeichert zählt als 2 Getränke
    const portion = LM_NACH_ID.get(t.id)?.portion ?? LM_NACH_ID.get(NACH_NAME.get(norm(t.name)) ?? '')?.portion
    drinks += portion ? Math.max(1, Math.round(t.ml / portion)) : 1
  }
  return { g, drinks }
}

export function alkoholSumme(liste: Eintrag[]) {
  return liste.reduce((a, e) => { const x = alkoholVon(e); return { g: a.g + x.g, drinks: a.drinks + x.drinks } }, { g: 0, drinks: 0 })
}
