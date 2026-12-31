// Nährwert-Datenbank: Richtwerte pro 100 g (Getränke pro 100 ml).
// Es sind Durchschnittswerte für typische Zubereitungen – echte Produkte
// weichen ab. Für Verpacktes ist der Barcode genauer.

export interface Lebensmittel {
  id: string
  name: string
  /** Suchbegriffe (klein, deutsch). Der Name zählt automatisch mit. */
  syn: string[]
  /** Englische Beschreibung für die Bilderkennung (leer = nicht per Foto erkennbar) */
  clip: string
  kcal: number
  eiweiss: number
  kh: number
  fett: number
  /** Typische Portion in g bzw. ml */
  portion: number
  /** Gewicht eines Stücks / einer Scheibe in g (falls zählbar) */
  stueck?: number
  getraenk?: boolean
  /** Zählt als Wasser (landet im Wasser-Zähler statt als Eintrag) */
  wasser?: boolean
  /** Zutaten, die schon enthalten sind („Döner mit Sauce“ zählt Sauce nicht doppelt) */
  enthaelt?: string[]
  /** Benannte Portionsgrößen in g bzw. ml („Scheibe“ → 25) */
  portionen?: { name: string; g: number }[]
  /** Gruppe in der Datenbank (Obst, Gerichte …) */
  kategorie?: string
  /** Mikronährstoffe pro 100 g/ml (Richtwerte) */
  mikro?: Mikro
  /** Alkohol in Vol-% (nur wenn abweichend von der Tabelle in alkohol.ts) */
  vol?: number
}

import { GRUND } from './daten/grund'
import { GERICHTE } from './daten/gerichte'
import { SNACKS } from './daten/snacks'
import { MEHR } from './daten/mehr'
import { GETRAENKE } from './daten/getraenke'
import { MIKRO_GRUND } from './daten/mikroGrund'
import { MIKRO_GERICHTE } from './daten/mikroGerichte'
import { MIKRO_MEHR } from './daten/mikroMehr'
import { mikroDatenLesen, type Mikro } from '../mikro'

type Zeile = [
  id: string, name: string, syn: string, clip: string,
  kcal: number, eiweiss: number, kh: number, fett: number,
  portion: number, stueck?: number, extra?: { getraenk?: boolean; enthaelt?: string[] },
]

const D = { getraenk: true }

// prettier-ignore
const ZEILEN: Zeile[] = [
  // ── Brot & Backwaren ───────────────────────────────────────────
  ['broetchen', 'Brötchen', 'semmel|schrippe|weck|weckle|rundstück|weizenbrötchen|kaiserbrötchen', 'a plain bread roll', 265, 9, 52, 1.5, 55, 55],
  ['vollkornbroetchen', 'Vollkornbrötchen', 'körnerbrötchen|dinkelbrötchen|mehrkornbrötchen', 'a whole grain bread roll with seeds', 250, 10, 42, 3.5, 60, 60],
  ['brot', 'Brot', 'brotscheibe|mischbrot|graubrot|bauernbrot|sauerteigbrot', 'a slice of bread', 215, 7, 41, 1.2, 90, 45],
  ['vollkornbrot', 'Vollkornbrot', 'schwarzbrot|roggenbrot|pumpernickel', 'a slice of dark rye bread', 200, 7, 37, 1.5, 100, 50],
  ['toast', 'Toast', 'toastbrot|weißbrot', 'toast bread slices', 260, 8, 47, 4, 50, 25],
  ['brezel', 'Brezel', 'breze|brezn|laugenbrezel|laugenbrötchen|laugenstange', 'a soft pretzel', 270, 8, 53, 2, 80, 80],
  ['croissant', 'Croissant', 'hörnchen|buttercroissant', 'a croissant', 410, 8, 44, 22, 60, 60],
  ['baguette', 'Baguette', 'stangenweißbrot|ciabatta', 'a baguette', 260, 9, 53, 1.2, 80],
  ['knaeckebrot', 'Knäckebrot', 'knäcke', 'crispbread', 360, 10, 66, 2, 20, 10],
  ['wrap', 'Wrap', 'chicken wrap|tortilla wrap', 'a wrap sandwich', 200, 10, 22, 8, 250, 250],
  ['sandwich', 'Sandwich', 'belegtes sandwich|club sandwich', 'a sandwich', 230, 10, 26, 9, 180, 180],

  // ── Frühstück ──────────────────────────────────────────────────
  ['muesli', 'Müsli', 'müesli|muesli|früchtemüsli', 'a bowl of muesli', 370, 10, 60, 8, 60],
  ['granola', 'Granola', 'knuspermüsli|crunchy', 'granola', 450, 9, 62, 17, 50],
  ['haferflocken', 'Haferflocken', 'hafer|oats', 'oat flakes', 370, 13.5, 59, 7, 50],
  ['porridge', 'Porridge', 'haferbrei|oatmeal|overnight oats', 'a bowl of porridge oatmeal', 110, 4.5, 15, 3.5, 250],
  ['cornflakes', 'Cornflakes', 'flakes|frühstücksflocken|cerealien|cereals', 'a bowl of cornflakes', 375, 7, 84, 1, 40],
  ['ei', 'Ei (gekocht)', 'eier|frühstücksei|gekochtes ei|hartes ei|weiches ei', 'boiled eggs', 150, 13, 1, 11, 60, 60],
  ['spiegelei', 'Spiegelei', 'spiegeleier|fried egg', 'fried eggs sunny side up', 190, 13, 1, 15, 60, 60],
  ['ruehrei', 'Rührei', 'rühreier|scrambled eggs|eier rührei|eier als rührei|eiern rührei', 'scrambled eggs', 160, 11, 1.5, 12, 120, 60],
  ['omelett', 'Omelett', 'omelette', 'an omelette', 170, 11, 1.5, 13, 150],
  ['pfannkuchen', 'Pfannkuchen', 'eierkuchen|pfannekuchen|crepe|crêpe|pancake|pancakes', 'pancakes', 220, 7, 28, 9, 160, 80],
  ['marmelade', 'Marmelade', 'konfitüre|gelee|aufstrich', 'jam', 250, 0.4, 60, 0.1, 20],
  ['nutella', 'Nuss-Nougat-Creme', 'nutella|nougatcreme|schokocreme', 'chocolate hazelnut spread', 540, 6, 57, 31, 20],
  ['honig', 'Honig', '', 'honey', 305, 0.4, 76, 0, 20],
  ['butter', 'Butter', 'kräuterbutter', 'butter', 740, 0.7, 0.6, 83, 10],
  ['margarine', 'Margarine', 'pflanzenmargarine|halbfettmargarine', '', 710, 0.2, 0.4, 80, 10],

  // ── Milchprodukte ──────────────────────────────────────────────
  ['joghurt', 'Joghurt (3,5 %)', 'jogurt|naturjoghurt|yoghurt|joghurt natur', 'a bowl of yogurt', 65, 4, 5, 3.5, 150],
  ['fruchtjoghurt', 'Fruchtjoghurt', 'erdbeerjoghurt|joghurt mit früchten', 'fruit yogurt', 95, 3.5, 14, 2.8, 150],
  ['griechischer-joghurt', 'Griechischer Joghurt', 'griechischer joghurt|griechisch joghurt|joghurt griechische art', '', 120, 4, 4, 10, 150],
  ['skyr', 'Skyr', '', 'skyr', 63, 11, 4, 0.2, 150],
  ['magerquark', 'Magerquark', 'quark|speisequark', 'quark', 70, 12, 4, 0.3, 250],
  ['kaese', 'Käse', 'gouda|käsescheibe|scheibenkäse|butterkäse|tilsiter|edamer', 'slices of cheese', 360, 25, 0, 29, 50, 25],
  ['emmentaler', 'Emmentaler', 'bergkäse|hartkäse|parmesan|grana', '', 390, 28, 0, 31, 30, 25],
  ['camembert', 'Camembert', 'brie|weichkäse', 'camembert cheese', 300, 20, 0, 24, 50],
  ['mozzarella', 'Mozzarella', 'burrata', 'mozzarella', 250, 18, 1, 19, 125],
  ['feta', 'Feta', 'schafskäse|hirtenkäse', 'feta cheese', 270, 17, 0.5, 22, 50],
  ['frischkaese', 'Frischkäse', 'philadelphia|doppelrahmfrischkäse|kräuterfrischkäse', 'cream cheese', 240, 6, 3, 23, 30],
  ['huettenkaese', 'Hüttenkäse', 'körniger frischkäse|cottage cheese', 'cottage cheese', 100, 12, 3, 4.3, 200],
  ['sahne', 'Sahne', 'schlagsahne|schlagobers', 'whipped cream', 290, 2.4, 3.2, 30, 30],
  ['pudding', 'Pudding', 'vanillepudding|schokopudding|grießpudding|milchreis', 'pudding', 110, 3, 18, 3, 150],

  // ── Wurst & Fleisch ────────────────────────────────────────────
  ['salami', 'Salami', 'pfefferbeißer|cervelat', 'salami slices', 380, 22, 1, 32, 30, 10],
  ['schinken', 'Kochschinken', 'schinken|gekochter schinken|putenbrust aufschnitt|putenaufschnitt', 'sliced ham', 110, 20, 1, 3, 40, 20],
  ['wurst', 'Aufschnitt', 'wurstaufschnitt|lyoner|fleischwurst|mortadella|wurstscheibe', 'cold cuts', 280, 13, 1, 25, 30, 15],
  ['leberkaese', 'Leberkäse', 'fleischkäse|leberkäs', 'leberkaese meatloaf slice', 290, 12, 1, 27, 100, 100],
  ['leberkaesebroetchen', 'Leberkäsebrötchen', 'leberkäsesemmel|leberkässemmel|fleischkäsebrötchen|leberkäsweckle', 'a bread roll with leberkaese', 280, 11, 22, 16, 155, 155, { enthaelt: ['broetchen', 'leberkaese', 'senf'] }],
  ['bratwurst', 'Bratwurst', 'grillwurst|bratwürstchen', 'a grilled bratwurst sausage', 300, 13, 1, 27, 100, 100],
  ['wiener', 'Wiener Würstchen', 'wiener|würstchen|frankfurter|bockwurst|wienerle', 'frankfurter sausages', 270, 13, 1, 24, 100, 50],
  ['currywurst', 'Currywurst', 'curry wurst', 'currywurst sausage with curry ketchup', 230, 9, 9, 17, 200, 200, { enthaelt: ['ketchup', 'sauce'] }],
  ['haehnchenbrust', 'Hähnchenbrust', 'hähnchen|hühnchen|huhn|chicken|hühnerbrust|hähnchenfilet|putenbrust|pute|putenfleisch', 'grilled chicken breast', 160, 30, 0, 4, 150],
  ['brathaehnchen', 'Brathähnchen', 'halbes hähnchen|grillhähnchen|hendl|broiler|hähnchenschenkel|chicken wings', 'roast chicken', 220, 25, 0, 13, 300],
  ['nuggets', 'Chicken Nuggets', 'nuggets|chicken nuggets|chicken mcnuggets', 'chicken nuggets', 270, 15, 16, 16, 110, 18],
  ['schnitzel', 'Schnitzel (paniert)', 'wiener schnitzel|schweineschnitzel|putenschnitzel|jägerschnitzel|zigeunerschnitzel|paniertes schnitzel', 'breaded schnitzel', 250, 18, 12, 14, 180, 180],
  ['steak', 'Steak', 'rindersteak|rumpsteak|entrecote|rib eye|filetsteak|rindfleisch', 'a grilled steak', 200, 28, 0, 9, 200],
  ['schweinebraten', 'Schweinebraten', 'braten|krustenbraten|nackensteak|kotelett|schweinefleisch', 'roast pork', 230, 25, 0, 14, 200],
  ['hackfleisch', 'Hackfleisch', 'hack|gehacktes|rinderhack|mett', 'ground meat', 250, 20, 0, 19, 125],
  ['frikadelle', 'Frikadelle', 'bulette|fleischpflanzerl|fleischküchle|hackbällchen|köttbullar|fleischbällchen', 'meatballs', 250, 15, 8, 18, 160, 80],
  ['gyros', 'Gyros', 'gyrosfleisch|souvlaki|schawarma|shawarma', 'gyros meat', 200, 18, 2, 14, 200],
  ['gulasch', 'Gulasch', 'rindergulasch|gulaschsuppe|ragout', 'goulash stew', 120, 14, 4, 6, 300],
  ['bacon', 'Bacon', 'speck|frühstücksspeck', 'bacon strips', 450, 14, 1, 44, 30, 10],

  // ── Fisch ──────────────────────────────────────────────────────
  ['lachs', 'Lachs', 'lachsfilet|räucherlachs|salmon', 'a salmon fillet', 200, 20, 0, 13, 150],
  ['fisch', 'Fischfilet', 'fisch|seelachs|kabeljau|dorsch|forelle|pangasius|alaska-seelachs', 'a fish fillet', 100, 20, 0, 1.5, 150],
  ['fischstaebchen', 'Fischstäbchen', 'fischstäbchen', 'fish sticks', 200, 12, 17, 9, 150, 30],
  ['thunfisch', 'Thunfisch (Dose)', 'thunfisch|tuna', 'canned tuna', 110, 25, 0, 1, 130],
  ['garnelen', 'Garnelen', 'shrimps|scampi|krabben|gambas', 'shrimp', 90, 19, 0.5, 1.2, 120],
  ['sushi', 'Sushi', 'maki|nigiri|california roll|inside out', 'sushi', 145, 6, 28, 2, 200, 30],

  // ── Beilagen ───────────────────────────────────────────────────
  ['nudeln', 'Nudeln (gekocht)', 'pasta|spaghetti|penne|fusilli|tagliatelle|makkaroni|farfalle|bandnudeln|rigatoni', 'a plate of plain pasta', 150, 5, 30, 0.8, 250],
  ['reis', 'Reis (gekocht)', 'basmatireis|jasminreis|langkornreis|vollkornreis|naturreis', 'a bowl of white rice', 130, 2.7, 28, 0.3, 200],
  ['kartoffeln', 'Kartoffeln (gekocht)', 'kartoffel|salzkartoffeln|pellkartoffeln|erdäpfel|ofenkartoffel', 'boiled potatoes', 72, 2, 15, 0.1, 200, 80],
  ['pueree', 'Kartoffelpüree', 'püree|kartoffelbrei|stampf', 'mashed potatoes', 90, 2, 13, 3.5, 200],
  ['bratkartoffeln', 'Bratkartoffeln', 'röstkartoffeln|rösti|kartoffelpuffer|reibekuchen|reiberdatschi', 'fried potatoes', 140, 3, 18, 6, 200],
  ['pommes', 'Pommes', 'pommes frites|fritten|fries|french fries', 'french fries', 290, 3.5, 37, 15, 150],
  ['kroketten', 'Kroketten', '', 'potato croquettes', 200, 3, 25, 9, 120, 20],
  ['spaetzle', 'Spätzle', 'knöpfle', 'spaetzle noodles', 150, 5, 27, 2, 250],
  ['knoedel', 'Knödel', 'kartoffelknödel|semmelknödel|klöße|kloß|serviettenknödel', 'potato dumplings', 110, 3, 22, 1, 200, 100],
  ['couscous', 'Couscous', 'bulgur|quinoa', 'couscous', 120, 4, 23, 0.5, 200],

  // ── Gerichte ───────────────────────────────────────────────────
  ['doener', 'Döner', 'döner kebab|doner|kebab|kebap|dönertasche|döner im brot', 'a doner kebab sandwich', 215, 12, 20, 10, 400, 400, { enthaelt: ['sauce', 'salat', 'tomate', 'zwiebeln', 'kraut'] }],
  ['duerum', 'Dürüm', 'dürüm döner|yufka|döner wrap|dürum', 'a durum kebab wrap', 210, 11, 21, 9, 380, 380, { enthaelt: ['sauce', 'salat', 'tomate', 'zwiebeln', 'kraut'] }],
  ['doenerteller', 'Dönerteller', 'döner teller|dönerbox|döner box|döner mit pommes', 'doner kebab plate with fries', 200, 11, 18, 10, 550, undefined, { enthaelt: ['sauce', 'salat', 'pommes'] }],
  ['lahmacun', 'Lahmacun', 'türkische pizza', 'lahmacun turkish pizza', 200, 9, 28, 6, 250, 250, { enthaelt: ['salat'] }],
  ['falafel', 'Falafel', 'falafeltasche', 'falafel', 330, 13, 32, 18, 120, 20],
  ['pizza', 'Pizza Margherita', 'pizza|margherita|pizza margherita|käsepizza', 'a pizza', 240, 10, 30, 9, 350, 350],
  ['pizza-salami', 'Pizza Salami', 'salamipizza|pizza mit salami|pizza schinken|pizza tonno|pizza hawaii', 'a salami pizza', 270, 11, 29, 12, 380, 380],
  ['burger', 'Hamburger', 'burger|hamburger|beefburger', 'a hamburger', 250, 13, 26, 10, 200, 200],
  ['cheeseburger', 'Cheeseburger', 'cheese burger|doppelcheeseburger', 'a cheeseburger', 260, 14, 25, 12, 200, 200],
  ['hotdog', 'Hot Dog', 'hot dog|hotdog', 'a hot dog', 260, 10, 25, 14, 120, 120],
  ['spaghetti-bolognese', 'Spaghetti Bolognese', 'bolognese|spaghetti bolo|nudeln mit hackfleischsoße|nudeln bolognese', 'spaghetti bolognese', 130, 7, 16, 4, 400],
  ['pasta-sahne', 'Nudeln mit Sahnesoße', 'carbonara|spaghetti carbonara|nudeln mit sahnesauce|pasta alfredo|tortellini alla panna', 'pasta carbonara with cream sauce', 190, 7, 20, 9, 400],
  ['pasta-tomate', 'Nudeln mit Tomatensoße', 'spaghetti napoli|nudeln mit tomatensoße|pasta arrabiata|pasta pomodoro', 'pasta with tomato sauce', 120, 4, 21, 2, 400],
  ['lasagne', 'Lasagne', 'lasagna', 'lasagna', 140, 8, 12, 7, 350],
  ['kaesespaetzle', 'Käsespätzle', 'kässpätzle|käsespatzen', 'cheese spaetzle', 230, 9, 22, 12, 350],
  ['maultaschen', 'Maultaschen', '', 'maultaschen dumplings', 190, 8, 24, 7, 280, 70],
  ['chili', 'Chili con Carne', 'chili|chilli', 'chili con carne', 110, 8, 9, 4, 350],
  ['curry', 'Hähnchen-Curry', 'curry|hähnchencurry|chicken curry|butter chicken|tikka masala|thai curry|rotes curry|grünes curry', 'chicken curry', 130, 10, 5, 8, 300],
  ['dal', 'Linsencurry / Dal', 'linsencurry|dal|dhal|kichererbsencurry|gemüsecurry|veganes curry', 'lentil dal curry', 120, 6, 15, 4, 350],
  ['gebratene-nudeln', 'Gebratene Nudeln', 'bami goreng|mie goreng|chow mein|pad thai|asianudeln', 'fried noodles', 160, 5, 22, 6, 350],
  ['gebratener-reis', 'Gebratener Reis', 'nasi goreng|fried rice', 'fried rice', 170, 4.5, 25, 6, 350],
  ['bowl', 'Bowl', 'poke bowl|buddha bowl|reisbowl', 'a poke bowl', 140, 7, 18, 4, 450],
  ['suppe', 'Suppe / Eintopf', 'suppe|eintopf|linsensuppe|erbsensuppe|kartoffelsuppe|nudelsuppe|hühnersuppe|tomatensuppe', 'a bowl of soup', 70, 4, 7, 2.5, 350],
  ['ramen', 'Ramen', 'ramensuppe|pho|nudelsuppe asiatisch', 'a bowl of ramen', 90, 4.5, 11, 3, 550],
  ['auflauf', 'Auflauf', 'nudelauflauf|kartoffelauflauf|gratin|kartoffelgratin', 'a casserole gratin', 150, 7, 12, 8, 350],
  ['frikassee', 'Hühnerfrikassee', 'frikassee', 'chicken fricassee', 110, 9, 4, 6, 300],
  ['rouladen', 'Rinderroulade', 'roulade|rouladen', 'beef roulade', 180, 20, 3, 10, 200, 200],

  // ── Gemüse & Salat ─────────────────────────────────────────────
  ['salat', 'Salat (ohne Dressing)', 'blattsalat|eisbergsalat|kopfsalat|feldsalat|rucola|grüner salat', 'a green salad', 15, 1.2, 2, 0.2, 100],
  ['salat-dressing', 'Gemischter Salat mit Dressing', 'gemischter salat|salat mit dressing|beilagensalat|salatteller', 'a mixed salad with dressing', 80, 1.5, 4, 6.5, 200],
  ['kartoffelsalat', 'Kartoffelsalat', '', 'potato salad', 140, 2, 14, 8, 200],
  ['nudelsalat', 'Nudelsalat', '', 'pasta salad', 200, 4, 18, 12, 200],
  ['tomate', 'Tomate', 'tomaten|cherrytomaten|kirschtomaten', 'tomatoes', 18, 0.9, 3, 0.2, 100, 100],
  ['gurke', 'Gurke', 'gurken|salatgurke', 'cucumber', 12, 0.6, 2, 0.1, 100, 300],
  ['paprika', 'Paprika', 'paprikaschote', 'bell pepper', 30, 1, 5, 0.3, 150, 150],
  ['karotte', 'Karotte', 'karotten|möhre|möhren|mohrrübe|rüebli', 'carrots', 39, 0.9, 7, 0.2, 80, 80],
  ['brokkoli', 'Brokkoli', 'broccoli', 'broccoli', 34, 3, 4, 0.4, 200],
  ['gemuese', 'Gemüse (gemischt)', 'gemüse|mischgemüse|gemüsepfanne|ofengemüse|blumenkohl|zucchini|bohnen|erbsen|spinat|rosenkohl', 'mixed vegetables', 40, 2, 6, 0.5, 200],
  ['zwiebeln', 'Zwiebeln', 'zwiebel|röstzwiebeln', '', 40, 1.2, 8, 0.1, 30],
  ['kraut', 'Krautsalat', 'kraut|rotkohl|weißkohl|sauerkraut|coleslaw|rotkraut', 'coleslaw', 50, 1.3, 6, 2, 100],
  ['mais', 'Mais', 'maiskolben|zuckermais', 'corn', 90, 3, 17, 1.2, 100],
  ['avocado', 'Avocado', 'guacamole', 'avocado', 160, 2, 2, 15, 150, 150],
  ['pilze', 'Champignons', 'pilze|champignon|champignons', 'mushrooms', 22, 3, 0.5, 0.3, 100],
  ['huelsenfruechte', 'Linsen/Kichererbsen', 'linsen|kichererbsen|kidneybohnen|bohnen aus der dose', 'chickpeas and lentils', 120, 8, 17, 1.5, 150],
  ['hummus', 'Hummus', 'humus', 'hummus', 250, 7, 13, 18, 50],
  ['tofu', 'Tofu', '', 'tofu', 120, 13, 1.5, 7, 150],

  // ── Obst ───────────────────────────────────────────────────────
  ['apfel', 'Apfel', 'äpfel', 'an apple', 52, 0.3, 12, 0.2, 180, 180],
  ['banane', 'Banane', 'bananen', 'a banana', 89, 1.1, 21, 0.3, 120, 120],
  ['orange', 'Orange', 'apfelsine|orangen', 'an orange', 47, 0.9, 10, 0.1, 150, 150],
  ['mandarine', 'Mandarine', 'clementine|mandarinen|clementinen', 'mandarins', 53, 0.8, 12, 0.3, 70, 70],
  ['birne', 'Birne', 'birnen', 'a pear', 57, 0.4, 13, 0.1, 170, 170],
  ['trauben', 'Weintrauben', 'trauben|weintraube', 'grapes', 69, 0.7, 16, 0.2, 125],
  ['erdbeeren', 'Erdbeeren', 'erdbeere', 'strawberries', 32, 0.7, 6, 0.3, 150],
  ['beeren', 'Beeren', 'heidelbeeren|blaubeeren|himbeeren|brombeeren', 'blueberries and raspberries', 45, 1, 8, 0.4, 125],
  ['kiwi', 'Kiwi', '', 'kiwi fruit', 61, 1.1, 12, 0.5, 75, 75],
  ['melone', 'Melone', 'wassermelone|honigmelone|cantaloupe', 'melon slices', 32, 0.6, 7.5, 0.2, 250],
  ['ananas', 'Ananas', '', 'pineapple', 50, 0.5, 12, 0.1, 150],
  ['mango', 'Mango', '', 'mango', 60, 0.8, 14, 0.4, 200],
  ['obstsalat', 'Obstsalat', 'früchte|obst|obstteller', 'fruit salad', 55, 0.7, 12, 0.2, 200],
  ['trockenobst', 'Trockenobst', 'datteln|rosinen|getrocknete aprikosen|trockenfrüchte', 'dried fruit', 290, 2.5, 66, 0.5, 30],

  // ── Snacks & Süßes ─────────────────────────────────────────────
  ['nuesse', 'Nüsse', 'nüsse|nussmischung|studentenfutter|walnüsse|cashews|haselnüsse', 'mixed nuts', 620, 18, 13, 54, 30],
  ['mandeln', 'Mandeln', 'mandel', 'almonds', 600, 21, 6, 52, 30],
  ['erdnuesse', 'Erdnüsse', 'erdnuss|erdnussflips|flips', 'peanuts', 590, 25, 12, 49, 30],
  ['erdnussbutter', 'Erdnussbutter', 'erdnussmus|nussmus|peanut butter', 'peanut butter', 600, 25, 14, 50, 20],
  ['chips', 'Chips', 'kartoffelchips|crisps|tortillachips|nachos', 'potato chips', 530, 6, 50, 33, 50],
  ['salzstangen', 'Salzstangen', 'brezelstangen|salzbrezeln|cracker', 'pretzel sticks', 380, 10, 75, 4, 30],
  ['schokolade', 'Schokolade', 'vollmilchschokolade|milchschokolade|schoki|tafel schokolade|zartbitter', 'a chocolate bar', 535, 7.5, 57, 31, 25, 5],
  ['schokoriegel', 'Schokoriegel', 'snickers|mars|twix|kitkat|bounty|duplo|kinderriegel|hanuta|knoppers', 'a chocolate candy bar', 490, 6, 60, 24, 45, 45],
  ['gummibaerchen', 'Gummibärchen', 'gummibärchen|fruchtgummi|haribo|weingummi|süßigkeiten', 'gummy bears', 340, 7, 77, 0.2, 30],
  ['keks', 'Kekse', 'keks|plätzchen|cookies|cookie|butterkeks|leibniz|oreo', 'cookies', 480, 6, 68, 20, 30, 10],
  ['kuchen', 'Kuchen', 'rührkuchen|marmorkuchen|zitronenkuchen|sandkuchen|gugelhupf|nusskuchen', 'a slice of cake', 390, 6, 50, 18, 80, 80],
  ['obstkuchen', 'Obstkuchen', 'apfelkuchen|blechkuchen|streuselkuchen|pflaumenkuchen|zwetschgenkuchen|kirschkuchen', 'a slice of fruit pie', 230, 3.5, 33, 9, 120, 120],
  ['kaesekuchen', 'Käsekuchen', 'cheesecake|quarkkuchen', 'a slice of cheesecake', 230, 7, 24, 12, 120, 120],
  ['torte', 'Torte', 'sahnetorte|schwarzwälder kirschtorte|schwarzwälder|buttercremetorte|tiramisu', 'a slice of cream cake', 300, 4.5, 28, 19, 130, 130],
  ['muffin', 'Muffin', 'muffins|cupcake|brownie', 'a muffin', 400, 6, 50, 19, 90, 90],
  ['berliner', 'Berliner', 'krapfen|kreppel', 'a jelly donut', 360, 7, 47, 16, 70, 70],
  ['donut', 'Donut', 'donuts|doughnut', 'a glazed donut', 420, 5, 50, 22, 60, 60],
  ['zimtschnecke', 'Zimtschnecke', 'franzbrötchen|plunder|teilchen|hefeteilchen|nussschnecke|puddingbrezel', 'a cinnamon roll pastry', 380, 6, 48, 18, 100, 100],
  ['eis', 'Eis', 'speiseeis|eiscreme|eiskugel|kugel eis|softeis|magnum|eis am stiel', 'ice cream', 200, 3.5, 24, 10, 100, 50],
  ['muesliriegel', 'Müsliriegel', 'getreideriegel|corny', 'a granola bar', 400, 6, 65, 13, 25, 25],
  ['proteinriegel', 'Proteinriegel', 'eiweißriegel|protein bar', '', 360, 30, 30, 12, 50, 50],
  ['popcorn', 'Popcorn', '', 'popcorn', 480, 8, 60, 22, 50],

  // ── Saucen & Fette ─────────────────────────────────────────────
  ['ketchup', 'Ketchup', 'tomatenketchup|curryketchup', 'ketchup', 100, 1.5, 23, 0.2, 20],
  ['mayo', 'Mayonnaise', 'mayo|majo|remoulade|aioli', 'mayonnaise', 680, 1, 1, 75, 20],
  ['sauce', 'Sauce (cremig)', 'soße|sosse|sauce|kräutersauce|knoblauchsauce|knoblauchsoße|joghurtsauce|cocktailsauce|dressing|burgersauce|tzatziki|zaziki', '', 250, 1.5, 6, 24, 30],
  ['bratensosse', 'Bratensoße', 'bratensauce|jus|rahmsoße|jägersoße|zigeunersoße|gravy', '', 60, 1.5, 5, 3.5, 80],
  ['senf', 'Senf', 'mostrich', 'mustard', 70, 4, 5, 4, 10],
  ['oel', 'Öl', 'olivenöl|rapsöl|sonnenblumenöl|bratöl|leinöl|kokosöl|kürbiskernöl|butterschmalz|schmalz', '', 880, 0, 0, 100, 10],
  ['zucker', 'Zucker', 'würfelzucker', 'sugar', 400, 0, 100, 0, 5],

  // ── Getränke (pro 100 ml) ──────────────────────────────────────
  ['wasser', 'Wasser', 'stilles wasser|glas wasser|h2o', 'a glass of water', 0, 0, 0, 0, 250, undefined, D],
  ['kaffee', 'Kaffee (schwarz)', 'kaffee|filterkaffee|americano|café crema|kaffee schwarz', 'a cup of black coffee', 2, 0.2, 0.3, 0, 200, undefined, D],
  ['kaffee-milch', 'Kaffee mit Milch', 'milchkaffee|kaffee mit milch|café au lait|flat white', 'coffee with milk', 15, 0.8, 1.2, 0.7, 250, undefined, D],
  ['espresso', 'Espresso', 'ristretto', 'an espresso', 2, 0.1, 0.3, 0.2, 30, undefined, D],
  ['cappuccino', 'Cappuccino', '', 'a cappuccino', 35, 2, 3, 1.8, 200, undefined, D],
  ['latte', 'Latte Macchiato', 'latte macchiato|latte|caffè latte|chai latte', 'a latte macchiato', 45, 2.5, 3.5, 2.2, 300, undefined, D],
  ['tee', 'Tee', 'kräutertee|früchtetee|pfefferminztee|kamillentee|fencheltee|ingwertee|rooibos|rooibostee|hagebuttentee', 'a cup of tea', 1, 0, 0.2, 0, 250, undefined, D],
  ['milch', 'Milch (3,5 %)', 'vollmilch|frischmilch', 'a glass of milk', 64, 3.3, 4.8, 3.5, 250, undefined, D],
  ['milch-fettarm', 'Milch (1,5 %)', 'fettarme milch|h-milch', '', 47, 3.4, 4.9, 1.5, 250, undefined, D],
  ['hafermilch', 'Haferdrink', 'hafermilch|haferdrink|sojamilch|mandelmilch|pflanzendrink', '', 45, 0.5, 7, 1.5, 250, undefined, D],
  ['kakao', 'Kakao', 'kakao|kaba|trinkschokolade|heiße schokolade|schokomilch', 'hot chocolate', 75, 3.5, 10, 2.5, 250, undefined, D],
  ['cola', 'Cola', 'cola getränk|colagetränk', 'a glass of cola', 42, 0, 10.6, 0, 330, undefined, D],
  ['cola-zero', 'Cola Zero/Light', 'cola ohne zucker', '', 0.3, 0, 0, 0, 330, undefined, D],
  ['limo', 'Limonade', 'limo|limonade', 'a glass of lemonade soda', 40, 0, 9.5, 0, 330, undefined, D],
  ['eistee', 'Eistee', 'ice tea|icetea|eis tee', 'iced tea', 30, 0, 7, 0, 330, undefined, D],
  ['apfelschorle', 'Apfelschorle', 'schorle|saftschorle|johannisbeerschorle|rhabarberschorle', 'a glass of apple spritzer', 24, 0, 5.5, 0, 500, undefined, D],
  ['apfelsaft', 'Apfelsaft', 'saft|traubensaft|fruchtsaft', 'a glass of apple juice', 46, 0.1, 11, 0.1, 250, undefined, D],
  ['orangensaft', 'Orangensaft', 'o-saft|osaft', 'a glass of orange juice', 43, 0.7, 9, 0.2, 250, undefined, D],
  ['smoothie', 'Smoothie', 'fruchtsmoothie|green smoothie', 'a smoothie', 55, 0.6, 12, 0.2, 250, undefined, D],
  ['energydrink', 'Energy Drink', 'energy|energydrink|energy dose', 'an energy drink can', 45, 0, 11, 0, 250, undefined, D],
  ['proteinshake', 'Proteinshake (mit Milch)', 'proteinshake|eiweißshake|protein shake', '', 70, 8.5, 5, 1.8, 330, undefined, D],
  ['bier', 'Bier', 'bierchen|flasche bier|bier vom fass|pint', 'a glass of beer', 43, 0.5, 3, 0, 500, undefined, D],
  ['bier-alkoholfrei', 'Bier (alkoholfrei)', 'alkoholfreies bier|null komma null', '', 25, 0.4, 5, 0, 500, undefined, D],
  ['radler', 'Radler', 'alster|alsterwasser|diesel', 'a radler beer shandy', 40, 0.3, 6, 0, 500, undefined, D],
  ['wein', 'Wein', 'glas wein|vino', 'a glass of wine', 83, 0.1, 2.6, 0, 200, undefined, D],
  ['sekt', 'Sekt', 'schaumwein glas', 'a glass of sparkling wine', 85, 0.2, 4, 0, 100, undefined, D],
  ['schnaps', 'Schnaps', 'schnäpschen|kurzer schnaps', 'a shot of liquor', 230, 0, 0, 0, 20, undefined, D],
  ['cocktail', 'Cocktail', 'cocktails|drink|mixgetränk', 'a cocktail', 120, 0, 12, 0, 300, undefined, D],
]

const BASIS: Lebensmittel[] = ZEILEN.map(
  ([id, name, syn, clip, kcal, eiweiss, kh, fett, portion, stueck, extra]) => ({
    id, name, clip, kcal, eiweiss, kh, fett, portion, stueck,
    syn: syn ? syn.split('|') : [],
    getraenk: extra?.getraenk,
    wasser: id === 'wasser' || undefined,
    enthaelt: extra?.enthaelt,
  }),
)

/** Kompaktes Zeilenformat der Datenbank-Dateien lesen (siehe daten/grund.ts) */
export function datenLesen(text: string): Lebensmittel[] {
  const liste: Lebensmittel[] = []
  let kategorie = ''
  for (const roh of text.split('\n')) {
    const z = roh.trim()
    if (!z) continue
    if (z.startsWith('#')) {
      kategorie = z.slice(1).trim()
      continue
    }
    const [id, name, syn, clip, kcal, eiweiss, kh, fett, portion, stueck, flags = '', portionen = ''] = z.split(';')
    const enthaelt = flags.match(/e=([\w,-]+)/)?.[1].split(',')
    liste.push({
      id, name, clip, kategorie,
      syn: syn ? syn.split('|') : [],
      kcal: Number(kcal), eiweiss: Number(eiweiss), kh: Number(kh), fett: Number(fett),
      portion: Number(portion) || 100,
      stueck: Number(stueck) || undefined,
      getraenk: flags.includes('D') || undefined,
      wasser: flags.includes('W') || undefined,
      enthaelt,
      portionen: portionen
        ? portionen.split('/').map((p) => { const [n, g] = p.split('='); return { name: n, g: Number(g) } })
        : undefined,
    })
  }
  return liste
}

// Benannte Portionen für die Grund-Einträge
const BASIS_PORTIONEN: Record<string, string> = {
  gummibaerchen: 'Tüte=200/kleine Tüte=10/Handvoll=30', chips: 'Tüte=175/Handvoll=30/Schale=50',
  schokolade: 'Tafel=100/Reihe=25/Stück=5', pommes: 'klein=100/mittel=150/groß=200/Schale=150',
  pizza: 'Pizza=350/halbe Pizza=175/Stück=45', 'pizza-salami': 'Pizza=380/halbe Pizza=190/Stück=48',
  brot: 'Scheibe=45/dünne Scheibe=30/dicke Scheibe=60', vollkornbrot: 'Scheibe=50', toast: 'Scheibe=25',
  kaese: 'Scheibe=25', salami: 'Scheibe=10', schinken: 'Scheibe=20', wurst: 'Scheibe=15',
  joghurt: 'Becher=150/großer Becher=500', skyr: 'Becher=150/großer Becher=450', magerquark: 'Becher=250',
  nudeln: 'Teller=350/kleiner Teller=250', reis: 'Beutel=125/Teller=250', haferflocken: 'EL=10/Schüssel=60',
  muesli: 'Schüssel=60/EL=10', cornflakes: 'Schüssel=40', eis: 'Kugel=50/Becher=150', butter: 'Portion=20/TL=5/EL=12',
  nutella: 'TL=7/EL=20/Portion=15', honig: 'TL=8/EL=20', marmelade: 'TL=8/EL=20/Portion=25', zucker: 'TL=4/EL=12/Würfel=3',
  oel: 'EL=10/TL=4/Schuss=5', mayo: 'EL=15/TL=5/Portion=20', ketchup: 'EL=15/Portion=20', erdnussbutter: 'TL=7/EL=15',
  wasser: 'Glas=250/Flasche=500/Flasche groß=1000/kleine Flasche=330', tee: 'Tasse=250/Becher=300/Kanne=1000',
  milch: 'Glas=200/Tasse=200/Schuss=30', 'milch-fettarm': 'Glas=200/Tasse=200/Schuss=30', cola: 'Dose=330/Flasche=500/Glas=200/Flasche groß=1000',
  bier: 'Flasche=500/kleine Flasche=330/Maß=1000/Glas=300/Dose=500', wein: 'Glas=200/Flasche=750/Schoppen=250',
  apfelsaft: 'Glas=200/Flasche=1000', orangensaft: 'Glas=200', kaffee: 'Tasse=200/Pott=300/Becher=300',
  doener: 'klein=300/normal=400/groß=550', nuggets: '6er=96/9er=145/20er=320', burger: 'Stück=200', banane: 'kleine=90/große=150',
  apfel: 'kleiner=130/großer=230', ei: 'Größe M=55/Größe L=65', kuchen: 'Stück=110', torte: 'Stück=130',
}

const ALLE: Lebensmittel[] = [
  ...BASIS,
  ...datenLesen(GRUND),
  ...datenLesen(GERICHTE),
  ...datenLesen(SNACKS),
  ...datenLesen(MEHR),
  ...datenLesen(GETRAENKE),
]
const KH = new Map(ALLE.map((l) => [l.id, l.kh]))
export const MIKRO_DATEN = mikroDatenLesen([MIKRO_GRUND, MIKRO_GERICHTE, MIKRO_MEHR].join('\n'), (id) => KH.get(id))

export const LEBENSMITTEL: Lebensmittel[] = ALLE.map((l0) => {
  const l = { ...l0, mikro: MIKRO_DATEN.get(l0.id) }
  const p = BASIS_PORTIONEN[l.id]
  if (!p || l.portionen) return l
  return { ...l, portionen: p.split('/').map((x) => { const [name, g] = x.split('='); return { name, g: Number(g) } }) }
})

export const LM_NACH_ID = new Map(LEBENSMITTEL.map((l) => [l.id, l]))
