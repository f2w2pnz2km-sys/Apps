// Beim Build: Text-Vektoren aller Lebensmittel (und der Hintergrund-Klassen) vorab berechnen → public/clip/
// Dann lädt das Handy nur noch das Bild-Modell und muss nichts „lernen“.
// Schlägt das fehl (z. B. kein Netz), rechnet die App wie bisher selbst.
import { mkdirSync, writeFileSync } from 'node:fs'
import { AutoTokenizer, CLIPTextModelWithProjection } from '@huggingface/transformers'
import { LEBENSMITTEL } from '../src/erkennung/lebensmittel'
import { MODELL, DIM, schluesselFuer, textEintraege, textVektorenRechnen, zuInt8 } from '../src/erkennung/clipBasis'

const labels = LEBENSMITTEL.filter((l) => l.clip)
const tokenizer = await AutoTokenizer.from_pretrained(MODELL)
// volle Genauigkeit: die komprimierte Fassung (q8) liefert bei MobileCLIP unbrauchbare Vektoren
const model = await CLIPTextModelWithProjection.from_pretrained(MODELL, { dtype: 'fp32' })
const emb = await textVektorenRechnen(tokenizer as never, model as never, textEintraege(labels), (a) => process.stdout.write(`\r${Math.round(a * 100)} %`))
mkdirSync('public/clip', { recursive: true })
writeFileSync('public/clip/text.bin', Buffer.from(zuInt8(emb).buffer))
writeFileSync('public/clip/text.json', JSON.stringify({ schluessel: schluesselFuer(labels), dim: DIM, n: emb.length }))
console.log(`\n${emb.length} Text-Vektoren gespeichert`)
