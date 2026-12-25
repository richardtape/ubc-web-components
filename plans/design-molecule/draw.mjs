// Throwaway: SMILES to SVG and words, for the design pages. Nothing here is drawn by hand.
import * as O from '/Users/rich/Developer/ubc-web-components/node_modules/openchemlib/dist/openchemlib.js'
const { Molecule } = O.default ?? O
const names = { C: 'Carbon', O: 'Oxygen', N: 'Nitrogen', Na: 'Sodium', Cl: 'Chlorine', H: 'Hydrogen' }
const base = { autoCrop: true, autoCropMargin: 6, noImplicitAtomLabelColors: true, suppressChiralText: true, suppressESR: true, suppressCIPParity: true, noColorOnESRAndCIP: true, noStereoProblem: true }
const n1 = (v) => +v.toFixed(2)
export function draw(smiles, { width = 1.3, weight = 400, text = 1, mark, stereo, hydrogens, colour, em = 1.75 } = {}) {
  const m = Molecule.fromSmiles(smiles)
  if (hydrogens) { m.addImplicitHydrogens(); m.inventCoordinates({ keepHydrogens: true }) }
  m.ensureHelperArrays(Molecule.cHelperCIP)
  const raw = m.toSVG(900, 700, 'x', { ...base, strokeWidth: width, fontWeight: weight, factorTextSize: text })
  const at = [...raw.matchAll(/Atom:(\d+)" class="event" cx="([\d.-]+)" cy="([\d.-]+)"/g)].map((a) => [+a[2], +a[3]])
  let [, x, y, w, h] = raw.match(/viewBox="([\d.-]+) ([\d.-]+) ([\d.-]+) ([\d.-]+)"/).map(Number)
  let inner = raw.replace(/<\/?svg[^>]*>|<style>[\s\S]*?<\/style>|<[^>]*class="event"[^>]*>/g, '')
    .replace(/<text ([^>]*?)stroke="none" ([^>]*?)fill="rgb\(0,0,0\)">([^<]*)/g, (_, a, b, t) => `<text class="l${colour && 'ONS'.includes(t[0]) && t !== 'Na' ? ' e-' + t : ''}" ${a}${b}>${t}`)
    .replace(/stroke="rgb\(0,0,0\)"/g, 'stroke="currentColor"').replace(/fill="rgb\(0,0,0\)"/g, 'fill="currentColor"').replace(/\n\s*/g, '')
  const bonds = Array.from({ length: m.getAllBonds() }, (_, b) => [m.getBondAtom(0, b), m.getBondAtom(1, b)])
  let under = ''
  if (mark) {
    const inside = bonds.filter(([a, b]) => mark.includes(a) && mark.includes(b))
    const d = inside.map(([a, b]) => `M${at[a]}L${at[b]}`).join('') + mark.map((a) => `M${at[a]}h.01`).join('')
    const hs = [...raw.matchAll(/<text x="([\d.-]+)" y="([\d.-]+)"[^>]*>H</g)].map((t) => [+t[1] + 5, +t[2] - 5])
    const reach = mark.flatMap((a) => hs.filter(([hx, hy]) => Math.hypot(hx - at[a][0], hy - at[a][1]) < 15).map((p) => `M${at[a]}L${p}`)).join('')
    under = `<path class="m-edge" d="${d + reach}" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="25"/><path class="m-in" d="${d + reach}" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="22"/>`
    x -= 8; y -= 8; w += 16; h += 16
  }
  const letter = (a) => ({ 1: 'R', 2: 'S' })[m.getAtomCIPParity(a)]
  if (stereo) for (let a = 0; a < m.getAllAtoms(); a++) if (letter(a)) {
    const angles = bonds.filter((b) => b.includes(a)).map(([p, q]) => { const o = p === a ? q : p; return Math.atan2(at[o][1] - at[a][1], at[o][0] - at[a][0]) }).sort((p, q) => p - q)
    let best = [0, 0]
    angles.forEach((v, i) => { const next = angles[i + 1] ?? angles[0] + 2 * Math.PI; if (next - v > best[0]) best = [next - v, (v + next) / 2] })
    inner += `<text class="cip" x="${n1(at[a][0] + Math.cos(best[1]) * 11)}" y="${n1(at[a][1] + Math.sin(best[1]) * 11 + 3)}" text-anchor="middle" font-size="9">(${letter(a)})</text>`
  }
  const svg = `<svg class="pic" viewBox="${x} ${y} ${w} ${h}" style="--w:${n1((w / 24) * em)}em;--r:${n1(w / h)}">${under}${inner}</svg>`
  // words
  const k = Molecule.fromSmiles(smiles); k.ensureHelperArrays(Molecule.cHelperCIP)
  const list = Array.from({ length: k.getAllAtoms() }, (_, a) => {
    const hs = k.getImplicitHydrogens(a), q = k.getAtomCharge(a), p = letterOf(k, a)
    const joins = Array.from({ length: k.getConnAtoms(a) }, (_, i) => { const o = k.getConnAtom(a, i), b = k.getConnBond(a, i); return `${k.isAromaticBond(b) ? 'aromatic bond' : { 1: 'single bond', 2: 'double bond', 3: 'triple bond' }[k.getBondOrder(b)]} to ${names[k.getAtomLabel(o)].toLowerCase()} ${o + 1}` })
    return `<li>${names[k.getAtomLabel(a)]}${hs ? `, with ${hs} hydrogen${hs > 1 ? 's' : ''}` : ''}${q ? `, charge ${q > 0 ? '+' : '−'}${Math.abs(q)}` : ''}${stereo && p ? `, (${p})` : ''}${mark?.includes(a) ? ', <strong>marked</strong>' : ''}: ${joins.join(', ') || 'no bonds'}.</li>`
  })
  const formula = k.getMolecularFormula().formula.replace(/\d+/g, '<sub>$&</sub>')
  return { svg, list: `<ol>${list.join('')}</ol>`, formula, count: k.getAllAtoms() }
}
const letterOf = (m, a) => ({ 1: 'R', 2: 'S' })[m.getAtomCIPParity(a)]
