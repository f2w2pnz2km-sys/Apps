// Objekt-Suche im Foto (ohne KI, reine Bildverarbeitung):
// Findet einzelne Sachen auf Teller/Tisch – z. B. Möhre, Apfel und Gurke als drei
// Bereiche. Die Bilderkennung schaut sich danach jeden Bereich einzeln an, und die
// Fläche eines Bereichs hilft bei der Portionsgröße.
//
// Verfahren:
// 1. Bild klein rechnen (~96 px) und in Lab-Farben umwandeln (nah am menschlichen Sehen).
// 2. Hintergrund schätzen: Farben am Bildrand (Tisch, Teller, Tischdecke) → 3 Farbgruppen.
// 3. Vordergrund = Pixel, die deutlich anders aussehen als der Hintergrund (Otsu-Schwelle).
// 4. Vordergrund nach Farbe in Gruppen teilen (k-means) → zusammenhängende Flächen je Gruppe.
// 5. Kleine Flächen weg, Boxen um die Flächen, doppelte zusammenlegen.
//
// Läuft im Browser und im Test (Node) gleich – deshalb nur mit reinen Zahlen-Arrays.

export interface Region {
  /** Box relativ zum Bild (0..1) */
  x: number
  y: number
  b: number
  h: number
  /** Fläche der Pixel (nicht der Box) relativ zum Bild */
  flaeche: number
  /** Farbgruppe (gleiche Farbe = vermutlich gleiche Sorte) */
  gruppe: number
}

interface Lab { L: Float32Array; a: Float32Array; bb: Float32Array; w: number; h: number }

function zuLab(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number, kanaele: number): Lab {
  const n = w * h
  const L = new Float32Array(n), a = new Float32Array(n), bb = new Float32Array(n)
  const lin = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  for (let i = 0; i < n; i++) {
    const r = lin(rgba[i * kanaele]), g = lin(rgba[i * kanaele + 1]), b = lin(rgba[i * kanaele + 2])
    const X = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047
    const Y = r * 0.2126 + g * 0.7152 + b * 0.0722
    const Z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883
    const fx = f(X), fy = f(Y), fz = f(Z)
    L[i] = 116 * fy - 16
    a[i] = 500 * (fx - fy)
    bb[i] = 200 * (fy - fz)
  }
  return { L, a, bb, w, h }
}

/** Bild auf max. `ziel` Pixel Kantenlänge verkleinern (Mittelwert-Filter) */
export function verkleinernRoh(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number, kanaele: number, ziel = 96) {
  const s = Math.min(1, ziel / Math.max(w, h))
  const W = Math.max(8, Math.round(w * s)), H = Math.max(8, Math.round(h * s))
  const out = new Uint8ClampedArray(W * H * 3)
  for (let y = 0; y < H; y++) {
    const y0 = Math.floor((y * h) / H), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * h) / H))
    for (let x = 0; x < W; x++) {
      const x0 = Math.floor((x * w) / W), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * w) / W))
      let r = 0, g = 0, b = 0, n = 0
      for (let yy = y0; yy < y1; yy += 1) for (let xx = x0; xx < x1; xx += 1) {
        const i = (yy * w + xx) * kanaele
        r += rgba[i]; g += rgba[i + 1]; b += rgba[i + 2]; n++
      }
      const o = (y * W + x) * 3
      out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n
    }
  }
  return { rgb: out, w: W, h: H }
}

/** einfaches k-means auf Punkten (je Punkt `dim` Werte), deterministisch */
function kmeans(punkte: Float32Array, dim: number, k: number, runden = 12): { zentren: Float32Array; zuordnung: Int32Array } {
  const n = punkte.length / dim
  const zentren = new Float32Array(k * dim)
  const zuordnung = new Int32Array(n)
  if (!n) return { zentren, zuordnung }
  // k-means++-ähnlicher Start: erster Punkt = Mittelwert, dann jeweils der weiteste
  const abst = new Float32Array(n).fill(Infinity)
  for (let d = 0; d < dim; d++) {
    let s = 0
    for (let i = 0; i < n; i++) s += punkte[i * dim + d]
    zentren[d] = s / n
  }
  for (let c = 1; c < k; c++) {
    let best = 0, bestD = -1
    for (let i = 0; i < n; i++) {
      let q = 0
      for (let d = 0; d < dim; d++) q += (punkte[i * dim + d] - zentren[(c - 1) * dim + d]) ** 2
      if (q < abst[i]) abst[i] = q
      if (abst[i] > bestD) { bestD = abst[i]; best = i }
    }
    for (let d = 0; d < dim; d++) zentren[c * dim + d] = punkte[best * dim + d]
  }
  const summe = new Float64Array(k * dim), anzahl = new Int32Array(k)
  for (let r = 0; r < runden; r++) {
    summe.fill(0); anzahl.fill(0)
    for (let i = 0; i < n; i++) {
      let best = 0, bestQ = Infinity
      for (let c = 0; c < k; c++) {
        let q = 0
        for (let d = 0; d < dim; d++) q += (punkte[i * dim + d] - zentren[c * dim + d]) ** 2
        if (q < bestQ) { bestQ = q; best = c }
      }
      zuordnung[i] = best
      anzahl[best]++
      for (let d = 0; d < dim; d++) summe[best * dim + d] += punkte[i * dim + d]
    }
    for (let c = 0; c < k; c++) if (anzahl[c]) for (let d = 0; d < dim; d++) zentren[c * dim + d] = summe[c * dim + d] / anzahl[c]
  }
  return { zentren, zuordnung }
}

/** Otsu-Schwelle für Werte (Histogramm mit 64 Stufen) */
function otsu(werte: Float32Array): number {
  let min = Infinity, max = -Infinity
  for (const v of werte) { if (v < min) min = v; if (v > max) max = v }
  if (max - min < 1e-6) return max
  const B = 64, hist = new Float64Array(B)
  for (const v of werte) hist[Math.min(B - 1, Math.floor(((v - min) / (max - min)) * B))]++
  const n = werte.length
  let sumAll = 0
  for (let i = 0; i < B; i++) sumAll += i * hist[i]
  let wB = 0, sumB = 0, best = 0, bestVar = -1
  for (let i = 0; i < B; i++) {
    wB += hist[i]
    if (!wB) continue
    const wF = n - wB
    if (!wF) break
    sumB += i * hist[i]
    const mB = sumB / wB, mF = (sumAll - sumB) / wF
    const v = wB * wF * (mB - mF) ** 2
    if (v > bestVar) { bestVar = v; best = i }
  }
  return min + ((best + 1) / B) * (max - min)
}

/** Maske glätten: Pixel wird gesetzt, wenn genug Nachbarn (3×3) gesetzt sind */
function glaetten(m: Uint8Array, w: number, h: number, mindestens: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(m.length)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy
      if (xx >= 0 && yy >= 0 && xx < w && yy < h) s += m[yy * w + xx]
    }
    out[y * w + x] = s >= mindestens ? 1 : 0
  }
  return out
}

/** Zusammenhängende Flächen (4er-Nachbarschaft) einer Maske */
function flaechen(m: Uint8Array, w: number, h: number): { pixel: number; x0: number; y0: number; x1: number; y1: number }[] {
  const marke = new Int32Array(m.length).fill(-1)
  const liste: { pixel: number; x0: number; y0: number; x1: number; y1: number }[] = []
  const stapel: number[] = []
  for (let s = 0; s < m.length; s++) {
    if (!m[s] || marke[s] >= 0) continue
    const f = { pixel: 0, x0: w, y0: h, x1: 0, y1: 0 }
    marke[s] = liste.length
    stapel.push(s)
    while (stapel.length) {
      const i = stapel.pop()!
      const x = i % w, y = (i - x) / w
      f.pixel++
      if (x < f.x0) f.x0 = x; if (x > f.x1) f.x1 = x
      if (y < f.y0) f.y0 = y; if (y > f.y1) f.y1 = y
      const nb = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]
      for (const j of nb) if (j >= 0 && m[j] && marke[j] < 0) { marke[j] = liste.length; stapel.push(j) }
    }
    liste.push(f)
  }
  return liste
}

const iou = (p: Region, q: Region) => {
  const x0 = Math.max(p.x, q.x), y0 = Math.max(p.y, q.y)
  const x1 = Math.min(p.x + p.b, q.x + q.b), y1 = Math.min(p.y + p.h, q.y + q.h)
  const i = Math.max(0, x1 - x0) * Math.max(0, y1 - y0)
  return i / (p.b * p.h + q.b * q.h - i)
}

export interface RegionOptionen {
  /** Kantenlänge der Arbeitskopie */
  px?: number
  /** Anzahl Farbgruppen im Vordergrund */
  farben?: number
  /** Mindestfläche einer Region (Anteil am Bild) */
  minFlaeche?: number
  /** höchstens so viele Regionen */
  max?: number
}

/**
 * Regionen finden. `rgba`: Pixel (RGB oder RGBA, `kanaele` = 3 oder 4).
 * Ergebnis nach Fläche sortiert (größte zuerst).
 */
export function regionenFinden(
  rgba: Uint8ClampedArray | Uint8Array, breite: number, hoehe: number, kanaele = 4, opt: RegionOptionen = {},
): { regionen: Region[]; vordergrund: number } {
  const { px = 96, farben = 5, minFlaeche = 0.012, max = 10 } = opt
  const k = verkleinernRoh(rgba, breite, hoehe, kanaele, px)
  const { w, h } = k
  const lab = zuLab(k.rgb, w, h, 3)
  const n = w * h

  // 1) Hintergrund: Randpixel (2 px breit) → 3 Farbgruppen
  const rand: number[] = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) rand.push(y * w + x)
  }
  const rp = new Float32Array(rand.length * 3)
  rand.forEach((i, j) => { rp[j * 3] = lab.L[i] * 0.5; rp[j * 3 + 1] = lab.a[i]; rp[j * 3 + 2] = lab.bb[i] })
  const hg = kmeans(rp, 3, 3).zentren

  // 2) Abstand jedes Pixels zum nächsten Hintergrund-Ton (Helligkeit halb gewichtet: Schatten ≠ Essen)
  const abst = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    let best = Infinity
    for (let c = 0; c < 3; c++) {
      const q = (lab.L[i] * 0.5 - hg[c * 3]) ** 2 + (lab.a[i] - hg[c * 3 + 1]) ** 2 + (lab.bb[i] - hg[c * 3 + 2]) ** 2
      if (q < best) best = q
    }
    abst[i] = Math.sqrt(best)
  }
  // Schwelle: Otsu, aber mindestens ein sichtbarer Farbunterschied (ΔE ≈ 12)
  const schwelle = Math.max(12, otsu(abst))
  let maske: Uint8Array<ArrayBuffer> = new Uint8Array(n)
  for (let i = 0; i < n; i++) maske[i] = abst[i] > schwelle ? 1 : 0
  maske = glaetten(glaetten(maske, w, h, 5), w, h, 4)
  let vg = 0
  for (let i = 0; i < n; i++) vg += maske[i]

  const kandidaten: Region[] = []
  const minPx = Math.max(4, minFlaeche * n)
  const box = (f: { pixel: number; x0: number; y0: number; x1: number; y1: number }, gruppe: number): Region => ({
    x: f.x0 / w, y: f.y0 / h, b: (f.x1 - f.x0 + 1) / w, h: (f.y1 - f.y0 + 1) / h, flaeche: f.pixel / n, gruppe,
  })

  // 3) ganze Vordergrund-Flächen (einzelne Sachen mit Abstand zueinander)
  for (const f of flaechen(maske, w, h)) if (f.pixel >= minPx) kandidaten.push(box(f, -1))

  // 4) Ganzes Bild nach Farbe teilen: jede zusammenhängende Farbfläche ist ein Kandidat.
  //    Ob eine Fläche Essen oder Tisch/Teller ist, entscheidet danach die Bilderkennung.
  {
    const alle = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) { alle[i * 3] = lab.L[i] * 0.6; alle[i * 3 + 1] = lab.a[i]; alle[i * 3 + 2] = lab.bb[i] }
    const { zuordnung } = kmeans(alle, 3, farben + 2)
    for (let c = 0; c < farben + 2; c++) {
      let m: Uint8Array<ArrayBuffer> = new Uint8Array(n)
      for (let i = 0; i < n; i++) if (zuordnung[i] === c) m[i] = 1
      m = glaetten(glaetten(m, w, h, 5), w, h, 4)
      for (const f of flaechen(m, w, h)) if (f.pixel >= minPx) kandidaten.push(box(f, c))
    }
  }

  // 5) sortieren, Doppelte (fast gleiche Box) weg, sehr große Boxen (≈ ganzes Bild) weg
  kandidaten.sort((p, q) => q.flaeche - p.flaeche)
  const regionen: Region[] = []
  for (const r of kandidaten) {
    if (r.b * r.h > 0.85) continue
    if (regionen.some((q) => iou(q, r) > 0.6)) continue
    regionen.push(r)
    if (regionen.length >= max) break
  }
  return { regionen, vordergrund: vg / n }
}

/** Box um etwas Rand erweitern und möglichst quadratisch machen (für die Bilderkennung) */
export function ausschnittFuer(r: Region, seitenverhaeltnis: number, rand = 0.12): { x: number; y: number; b: number; h: number } {
  // in Pixel-Verhältnis rechnen: Breite relativ × Seitenverhältnis (w/h)
  let bw = r.b * seitenverhaeltnis, bh = r.h
  const s = Math.max(bw, bh) * (1 + rand * 2)
  bw = Math.max(bw * (1 + rand * 2), s * 0.8)
  bh = Math.max(bh * (1 + rand * 2), s * 0.8)
  let b = Math.min(1, bw / seitenverhaeltnis), h = Math.min(1, bh)
  const cx = r.x + r.b / 2, cy = r.y + r.h / 2
  let x = Math.max(0, Math.min(1 - b, cx - b / 2)), y = Math.max(0, Math.min(1 - h, cy - h / 2))
  b = Math.min(b, 1 - x)
  h = Math.min(h, 1 - y)
  return { x, y, b, h }
}
