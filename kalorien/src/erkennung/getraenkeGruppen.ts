// Getränke nach Regal sortiert – für die Auswahl unter „Trinken“
import { LEBENSMITTEL, LM_NACH_ID, type Lebensmittel } from './lebensmittel'

export const GRUPPEN = [
  'Beliebt', 'Cola & Limo', 'Energy', 'Eistee', 'Saft & Schorle', 'Kaffee & Tee', 'Milch',
  'Bier', 'Wein & Sekt', 'Longdrinks', 'Cocktails', 'Schnaps & Likör', 'Wasser',
] as const
export type Gruppe = (typeof GRUPPEN)[number]

// Datenbank-Kategorie → Gruppe
const NACH_KATEGORIE: Record<string, Gruppe> = {
  Wasser: 'Wasser', Cola: 'Cola & Limo', Limonade: 'Cola & Limo', 'Energy Drinks': 'Energy', Eistee: 'Eistee',
  'Säfte & Schorlen': 'Saft & Schorle', 'Softdrinks & Säfte': 'Saft & Schorle', 'Kaffee & Tee': 'Kaffee & Tee',
  'Kaffee & Heißgetränke': 'Kaffee & Tee', 'Milch & Milchdrinks': 'Milch', 'Milch & Käse': 'Milch', Bier: 'Bier',
  'Wein & Sekt': 'Wein & Sekt', Cocktails: 'Cocktails', 'Fertig-Mischgetränke (Dose/Flasche)': 'Longdrinks',
}
// Einzelne ältere Einträge (ohne passende Kategorie)
const NACH_ID: Record<string, Gruppe> = {
  wasser: 'Wasser', mineralwasser: 'Wasser', kaffee: 'Kaffee & Tee', 'kaffee-milch': 'Kaffee & Tee', espresso: 'Kaffee & Tee',
  cappuccino: 'Kaffee & Tee', latte: 'Kaffee & Tee', tee: 'Kaffee & Tee', milch: 'Milch', 'milch-fettarm': 'Milch',
  hafermilch: 'Milch', kakao: 'Milch', proteinshake: 'Milch', milchshake: 'Milch', proteindrink: 'Milch', yfood: 'Milch',
  muellermilch: 'Milch', cola: 'Cola & Limo', 'cola-zero': 'Cola & Limo', limo: 'Cola & Limo', fanta: 'Cola & Limo',
  sprite: 'Cola & Limo', spezi: 'Cola & Limo', 'fritz-limo': 'Cola & Limo', 'zero-limo': 'Cola & Limo', 'ginger-ale': 'Cola & Limo',
  eistee: 'Eistee', energydrink: 'Energy', 'energy-zero': 'Energy', sportgetraenk: 'Energy',
  bier: 'Bier', 'bier-alkoholfrei': 'Bier', radler: 'Bier', 'bier-flasche': 'Bier', 'bier-mass': 'Bier', weizenbier: 'Bier',
  'craft-beer': 'Bier', mixbier: 'Bier', cider: 'Wein & Sekt', wein: 'Wein & Sekt', sekt: 'Wein & Sekt', rotwein: 'Wein & Sekt',
  weisswein: 'Wein & Sekt', weinschorle: 'Wein & Sekt', gluehwein: 'Wein & Sekt', schnaps: 'Schnaps & Likör',
  likoer: 'Schnaps & Likör', shot: 'Schnaps & Likör', longdrink: 'Longdrinks', cocktail: 'Cocktails',
  'cocktail-sahne': 'Cocktails', aperol: 'Cocktails', 'mc-shake': 'Milch', 'skyr-drink': 'Milch', 'kaffee-becher': 'Kaffee & Tee',
}

export function gruppeVon(lm: Lebensmittel): Gruppe | undefined {
  if (!lm.getraenk) return undefined
  const k = lm.kategorie ?? ''
  if (NACH_ID[lm.id]) return NACH_ID[lm.id]
  if (k.startsWith('Spirituosen')) return 'Schnaps & Likör'
  if (k.startsWith('Longdrinks')) return 'Longdrinks'
  return NACH_KATEGORIE[k] ?? 'Saft & Schorle'
}

// Was am häufigsten im Einkaufswagen landet
const BELIEBT = [
  'coca-cola', 'coca-cola-zero', 'fanta', 'sprite', 'spezi', 'red-bull', 'monster', 'goenrgy', 'lipton-peach', 'fuze-peach',
  'arizona-green', 'apfelschorle', 'orangensaft', 'kaffee', 'cappuccino', 'latte', 'tee', 'milch', 'pils', 'weizen-hell',
  'radler', 'bier-alkfrei-pils', 'rotwein-trocken', 'weisswein-trocken', 'prosecco', 'aperol-spritz', 'bacardi-cola',
  'bacardi-razz-sprite', 'wodka-energy', 'whisky-cola', 'gin-tonic', 'mojito', 'caipirinha', 'jaegermeister', 'wodka',
]

export function getraenkeIn(g: Gruppe): Lebensmittel[] {
  if (g === 'Beliebt') return BELIEBT.map((id) => LM_NACH_ID.get(id)).filter((l): l is Lebensmittel => !!l)
  return LEBENSMITTEL.filter((l) => gruppeVon(l) === g).sort((a, b) => a.name.localeCompare(b.name, 'de'))
}
