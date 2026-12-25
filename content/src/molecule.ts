// Molecules from SMILES, as SVG and words. OpenChemLib gives each atom its place and draws the lines, and we never move a line of it.
// We write its SVG again with no style, add the band and the letters of `stereo`, and move the sign of a charge that stands on a line.
//
// A wrong drawing that looks right is the worst fault here. So smiles.ts reads the source on its own, and `check…` below compare the
// drawing with it: each atom, hydrogen, charge, bond, letter, wedge, and side of a double bond. When one is not the same, there is no
// drawing. After any change here, or a new version of the library, look at each molecule of the tests.
import { Molecule } from 'openchemlib'
export { styles } from './molecule-styles.ts'
import type { Drawing, Mistake, Renderer } from './draw.ts'
import { formulaOf, noteOf, wordsOf, type Joined, type Place, type Shown } from './molecule-words.ts'
import { calledOf, isAbove, own, readSmiles, type Smiles } from './smiles.ts'

/** What this renderer reads of the settings that `draw` gives. */
type Options = Partial<Pick<Parameters<Renderer>[1], 'mark' | 'hydrogens' | 'stereo' | 'colors'>>

/** The library or our own code made something else than the source says. */
class Different {
  mistake: string
  constructor(mistake = 'the drawing does not agree with the source, so we do not show it') { this.mistake = mistake }
}
const different = (mistake?: string): never => { throw new Different(mistake) }

const minus = '\u2212'
/** The length of a bond in the units of the drawing, and so 1em on the page. */
const unit = 24
/** The library makes a drawing smaller when it does not fit in this. */
const room = 20_000
/** With its hydrogens. More are hard to read, and 300 take half of the quarter of a second that a drawing can have. */
const mostDrawn = 150
const { cBondTypeUp: up, cBondTypeDown: down, cBondTypeCross: cross } = Molecule
const depiction = {
  autoCrop: true, autoCropMargin: 6, noImplicitAtomLabelColors: true, suppressChiralText: true, suppressESR: true, suppressCIPParity: true,
  noColorOnESRAndCIP: true, noStereoProblem: true, strokeWidth: 1.3,
}

export default function render(given: string, options: Options = {}): Drawing | Mistake {
  const source = given.trim() // an indented line in the HTML
  const smiles = readSmiles(source)
  if ('mistake' in smiles) return smiles
  try { return draw(source, smiles, options) } catch (error) {
    if (error instanceof Different) return { mistake: error.mistake }
    throw error // draw.ts says "It has a mistake."
  }
}

function draw(source: string, smiles: Smiles, { mark = '', hydrogens = false, stereo = false, colors = false }: Options): Drawing {
  const { atoms } = smiles
  const warnings: string[] = []
  const molecule = parse(source)
  const bonds = checkAtoms(smiles, molecule)
  const all = atoms.reduce((sum, each) => sum + each.hydrogens, atoms.length)
  if (hydrogens && all > mostDrawn) warnings.push(`has ${all} atoms with its hydrogens, and we draw at most ${mostDrawn}. So hydrogens does nothing.`)
  const isFull = hydrogens && all <= mostDrawn
  if (isFull) {
    molecule.addImplicitHydrogens()
    molecule.inventCoordinates({ keepHydrogens: true })
  } else {
    // The library writes a carbon with a charge as C+ with no hydrogens, which is a different ion. So it draws them as atoms.
    const bare = atoms.flatMap(({ symbol, mass, charge, joins, hydrogens }, at) => (symbol === 'C' && !mass && charge && joins.length && hydrogens ? [at] : []))
    for (const at of bare) molecule.addImplicitHydrogens(at)
    // All places again, or a hydrogen can stand on the letter of its carbon.
    if (bare.length) molecule.inventCoordinates({ keepHydrogens: true })
  }
  molecule.ensureHelperArrays(Molecule.cHelperCIP)

  const raw = readSvg(molecule.toSVG(room, room, 'x', depiction))
  if (raw.at.length !== molecule.getAllAtoms()) different()
  const { labels, dots } = checkLetters(smiles, molecule, raw)
  const joined = bonds.map((bond) => joinedOf(molecule, bond, raw.at, stereo))
  const ownBonds = Array.from({ length: molecule.getAllBonds() }, (_, bond) => bond)
  const hydrogenOf = (at: number) => ownBonds.filter((bond) => molecule.getBondAtom(0, bond) === at && molecule.getBondAtom(1, bond) >= atoms.length)
  for (const at of atoms.keys()) checkTurn(smiles, molecule, at, raw.at, hydrogenOf(at), warnings)
  for (const each of joined) checkSides(smiles, each, warnings)

  const crowded = [...new Set(crowdedIn(molecule, raw.at, new Set(labels.map(({ atom }) => atom))).map((at) => (at < atoms.length ? at : molecule.getConnAtom(at, 0))))].sort((a, b) => a - b)
  if (crowded.length) warnings.push(`has ${crowded.slice(0, 5).map((at) => calledOf(atoms, at)).join(', ')} on top of another part of the drawing. Look at it before you use it.`)

  const marked = markOf(mark, atoms.length, warnings)
  const letters = stereo ? lettersOf(source, smiles, molecule) : []
  const none = stereo ? atoms.flatMap(({ turn }, at) => (turn && !letters[at] ? [calledOf(atoms, at)] : [])) : []
  if (none.length) warnings.push(`has no (R) or (S) at ${none.slice(0, 5).join(', ')}. The drawing shows its shape.`)
  const shown: Shown[] = atoms.map((_, at) => ({
    dots: dots[at]!, letter: letters[at] ?? '', isMarked: marked.has(at),
    hydrogen: hydrogenOf(at).map((bond) => placeOf(molecule, bond)).find(Boolean) ?? '',
  }))
  const formula = formulaOf(smiles)
  const note = noteOf(smiles, joined)
  return {
    html: svgOf(raw, labels, molecule, shown, joined, marked, colors, atoms.length),
    words: wordsOf(smiles, shown, joined, ringsOf(molecule, atoms.length)),
    madeName: `Molecule, ${formula.replace(/<[^>]*>/g, '')}`,
    formula, atoms: atoms.length, ...(note && { note }), warnings,
  }
}

function parse(source: string): Molecule {
  // Its reasons are for its developers. We found nothing wrong, so ours is short.
  try { return Molecule.fromSmiles(source) } catch { return different('it has something that we cannot draw') }
}

// ---- The numbers of `mark`

/** "2-4 7" and "2,3" as places in the list. It says which words it cannot use, and the good ones still work. */
function markOf(text: string, count: number, warnings: string[]): Set<number> {
  const marked = new Set<number>()
  const missing: string[] = []
  const odd: string[] = []
  for (const each of String(text ?? '').replace(/\s*[-\u2013\u2212]\s*/g, '-').split(/[\s,;]+/).filter(Boolean)) {
    const [, first, last = first] = /^(\d{1,6})(?:-(\d{1,6}))?$/.exec(each) ?? []
    if (!first) { odd.push(each); continue }
    const [low, high] = [Number(first), Number(last)].sort((a, b) => a - b) as [number, number]
    if (low < 1 || high > count) missing.push(each)
    for (let at = Math.max(low, 1); at <= Math.min(high, count); at++) marked.add(at - 1)
  }
  if (missing.length) warnings.push(`has mark="${missing.slice(0, 5).join(' ')}", but its atoms have the numbers 1 to ${count}. Open "Read as text" to see them.`)
  if (odd.length) warnings.push(`has a mark that we cannot read: "${odd.slice(0, 5).join(' ').slice(0, 60)}". Write the numbers of atoms, such as mark="2-4 7".`)
  return marked
}

// ---- Is it the same molecule?

/**
 * Compares the atoms and bonds of the library with ours, and gives the library's bond for each of ours. The library writes a nitro group
 * with five bonds as N+ and O−, and then ours becomes the same.
 */
function checkAtoms(smiles: Smiles, molecule: Molecule): number[] {
  const { atoms, bonds, keep, written } = smiles
  // The library puts each [H] at the end, and the last atom that is none in its place. So we make its numbers ours again.
  const order = Array.from({ length: written }, (_, at) => at)
  const isKept = new Set(keep)
  let last = written - 1
  for (let at = 0; at <= last; at++) {
    while (last >= 0 && !isKept.has(order[last]!)) last--
    if (at < last && !isKept.has(order[at]!)) [order[at], order[last]] = [order[last]!, order[at]!]
  }
  if (molecule.getAllAtoms() !== atoms.length || molecule.getAllBonds() !== bonds.length) different()
  const now = order.slice(0, atoms.length).map((each) => keep.indexOf(each))
  for (let at = 0; at < now.length; at++) while (now[at] !== at) {
    const other = now[at]!
    molecule.swapAtoms(at, other);
    [now[at], now[other]] = [now[other]!, other]
  }
  molecule.ensureHelperArrays(Molecule.cHelperCIP)

  const found = new Map(Array.from({ length: bonds.length }, (_, bond) => [keyOf(molecule.getBondAtom(0, bond), molecule.getBondAtom(1, bond)), bond]))
  const places = bonds.map(({ from, to }) => found.get(keyOf(from, to)) ?? different())
  const sums = atoms.map(({ hydrogens }) => hydrogens)
  for (const { from, to, order } of bonds) { sums[from]! += order || 1; sums[to]! += order || 1 }
  for (const [at, bond] of bonds.entries()) {
    const order = molecule.getBondOrder(places[at]!)
    if (bond.order === order || ((bond.order === 0 || molecule.isAromaticBond(places[at]!)) && (order === 1 || order === 2))) continue
    const [nitrogen, other] = atoms[bond.from]!.symbol === 'N' && sums[bond.from] === 5 ? [bond.from, bond.to] : [bond.to, bond.from]
    const isNitro = atoms[nitrogen]!.symbol === 'N' && sums[nitrogen] === 5 && !atoms[nitrogen]!.charge && !atoms[other]!.charge
      && order === bond.order - 1 && molecule.getAtomCharge(nitrogen) === 1 && molecule.getAtomCharge(other) === -1
    if (!isNitro) different()
    bond.order = order
    atoms[nitrogen]!.charge = 1
    atoms[other]!.charge = -1
  }
  for (const [at, atom] of atoms.entries()) {
    const isSame = molecule.getAtomLabel(at) === atom.symbol && molecule.getAtomMass(at) === atom.mass && molecule.getAtomCharge(at) === atom.charge
    if (!isSame) different()
    // A ring of small letters that is not aromatic gets a radical in silence.
    const isOdd = !!molecule.getAtomRadical(at) && (!atom.isBracket || (atom.isAromatic && sums[at] !== 2))
    if (atom.isAromatic && (isOdd || molecule.getImplicitHydrogens(at) !== atom.hydrogens)) {
      const isShort = atoms.some(({ symbol, isBracket, isAromatic, joins }) => symbol === 'N' && !isBracket && isAromatic && joins.length === 2)
      different(`the small letters do not make an aromatic ring${isShort ? '. A nitrogen with a hydrogen is [nH]' : ''}`)
    }
    if (isOdd || molecule.getImplicitHydrogens(at) !== atom.hydrogens) different(`the hydrogens of ${calledOf(atoms, at)} are not clear. Write it in square brackets with its hydrogens`)
  }
  return places
}
const keyOf = (a: number, b: number) => (a < b ? `${a} ${b}` : `${b} ${a}`)

/** What the source says about the atoms around `at`, against the places and the wedges of the drawing. */
function checkTurn({ atoms }: Smiles, molecule: Molecule, at: number, places: readonly Point[], hydrogens: number[], warnings: string[]) {
  const { turn, joins } = atoms[at]!
  const wedges = new Map<number, number>()
  for (let i = 0; i < molecule.getAllConnAtoms(at); i++) {
    const bond = molecule.getConnBond(at, i)
    if (molecule.getBondAtom(0, bond) !== at) continue
    const place = placeOf(molecule, bond)
    if (place) wedges.set(molecule.getBondAtom(1, bond), place === 'front' ? 1 : -1)
  }
  if (!turn) return wedges.size ? different() : undefined
  if (!wedges.size) return void warnings.push(`has @ at ${calledOf(atoms, at)}, where it changes nothing.`)
  const [x, y] = places[at]!
  const away = (other: number): [number, number, number] => {
    const [ox, oy] = places[other]!
    const long = Math.hypot(ox - x, oy - y) || 1
    return [(ox - x) / long, (y - oy) / long, wedges.get(other) ?? 0] // up is positive, as in mathematics
  }
  const known = joins.map((each) => (each === own ? (hydrogens.length ? away(molecule.getBondAtom(1, hydrogens[0]!)) : undefined) : away(each)))
  // A hydrogen or a pair of electrons that is not drawn is opposite to the three others.
  const rest = known.filter((each) => !!each).reduce((sum, each) => [sum[0] - each[0], sum[1] - each[1], sum[2] - each[2]], [0, 0, 0])
  const [a, b, c, d] = known.map((each) => each ?? rest) as [Vector, Vector, Vector, Vector]
  const [p, q, r] = [b, c, d].map((each) => [each[0] - a[0], each[1] - a[1], each[2] - a[2]]) as [Vector, Vector, Vector]
  const volume = p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0])
  // Seen from the first, the others go anticlockwise for @.
  if (Math.abs(volume) < 0.05 || (volume < 0) !== (turn === '@')) different()
}
type Point = [number, number]
type Vector = [number, number, number]

/** What the signs / and \ say about a double bond, against the drawing. */
function checkSides({ atoms, bonds }: Smiles, { from, to, order, sides }: Joined, warnings: string[]) {
  if (order !== 2) return
  const near = (end: number, other: number) => bonds.find((each) => each.side && keyOf(each.from, each.to) !== keyOf(end, other) && (each.from === end || each.to === end))
  const [first, second] = [near(from, to), near(to, from)]
  if (sides && sides !== 'unknown') {
    if (!first || !second) return different()
    const isAboveAt = (bond: typeof first, end: number, atom: number) => isAbove(bond, end) === (bond.from === atom || bond.to === atom)
    if ((isAboveAt(first, from, sides.atoms[0]) === isAboveAt(second, to, sides.atoms[1])) !== sides.isSame) different()
  } else if (first && second) {
    if (sides) different()
    warnings.push(`has / or \\ at the double bond of ${calledOf(atoms, from)} and ${calledOf(atoms, to)}, where they change nothing.`)
  } else if (sides && (first || second)) warnings.push(`has / or \\ at only one end of the double bond of ${calledOf(atoms, from)} and ${calledOf(atoms, to)}, so its sides are not known.`)
}

// ---- What the library decided

const placeOf = (molecule: Molecule, bond: number): Place => {
  const type = molecule.getBondType(bond)
  return type === up ? 'front' : type === down ? 'behind' : ''
}
/**
 * The (R) and (S) of each atom. An atom that is different only because its two sides mirror each other, as in the middle of ribitol, has
 * (r) or (s). Its letter is the same in the mirror, and the library writes a capital one. So we ask it for the mirror too.
 */
function lettersOf(source: string, { atoms }: Smiles, molecule: Molecule): string[] {
  const capitals = (of: Molecule) => atoms.map((_, at) => ({ [Molecule.cAtomCIPParityRorM]: 'R', [Molecule.cAtomCIPParitySorP]: 'S' })[of.getAtomCIPParity(at)] ?? '')
  const letters = capitals(molecule)
  if (letters.filter(Boolean).length < 3) return letters
  const turned = source.replace(/@@?/g, (turn) => (turn === '@' ? '@@' : '@'))
  const mirror = parse(turned)
  const read = readSmiles(turned)
  if ('mistake' in read) return different()
  checkAtoms(read, mirror)
  return capitals(mirror).map((letter, at) => (letter === letters[at] ? letter.toLowerCase() : letters[at]!))
}

function joinedOf(molecule: Molecule, bond: number, places: readonly Point[], stereo: boolean): Joined {
  const [from, to] = [molecule.getBondAtom(0, bond), molecule.getBondAtom(1, bond)]
  const joined: Joined = { from, to, order: molecule.getBondOrder(bond), isAromatic: molecule.isAromaticBond(bond), place: placeOf(molecule, bond), letter: '' }
  if (joined.order !== 2 || joined.isAromatic) return joined
  if (molecule.getBondType(bond) === cross) return { ...joined, sides: 'unknown' }
  const ring = molecule.getBondRingSize(bond)
  const parity = molecule.getBondParity(bond)
  if ((parity !== Molecule.cBondParityEor1 && parity !== Molecule.cBondParityZor2) || (ring && ring < 8)) return joined
  const beside = (end: number, other: number) => Array.from({ length: molecule.getAllConnAtoms(end) }, (_, i) => molecule.getConnAtom(end, i)).filter((each) => each !== other).sort((a, b) => a - b)[0]
  const [first, second] = [beside(from, to), beside(to, from)]
  if (first === undefined || second === undefined) return joined
  const [[ax, ay], [bx, by]] = [places[from]!, places[to]!]
  const sideOf = (at: number) => (bx - ax) * (places[at]![1] - ay) - (by - ay) * (places[at]![0] - ax)
  // An angle under about 7 degrees is not a side that a person can see.
  if (Math.abs(sideOf(first)) < 60 || Math.abs(sideOf(second)) < 60) different()
  const letter = stereo ? { [Molecule.cBondCIPParityEorP]: 'E', [Molecule.cBondCIPParityZorM]: 'Z' }[molecule.getBondCIPParity(bond)] ?? '' : ''
  return { ...joined, letter, sides: { atoms: [first, second], isSame: sideOf(first) > 0 === sideOf(second) > 0 } }
}

/** Atoms that stand on another atom, or on a bond that is not theirs. There the drawing shows a bond that is not in the molecule. */
function crowdedIn(molecule: Molecule, places: readonly Point[], lettered: ReadonlySet<number>): number[] {
  const bonds = Array.from({ length: molecule.getAllBonds() }, (_, bond) => [molecule.getBondAtom(0, bond), molecule.getBondAtom(1, bond)] as const)
  return places.flatMap(([x, y], at) => {
    if (places.some(([ox, oy], other) => other !== at && Math.hypot(x - ox, y - oy) < (lettered.has(at) && lettered.has(other) ? 10 : 5))) return [at]
    return bonds.some(([a, b]) => {
      if (a === at || b === at) return false
      const [[ax, ay], [bx, by]] = [places[a]!, places[b]!]
      const along = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)))
      return Math.hypot(ax + (bx - ax) * along - x, ay + (by - ay) * along - y) < 3
    }) ? [at] : []
  })
}

/** The small rings, each as its atoms. */
function ringsOf(molecule: Molecule, count: number): number[][] {
  const rings = molecule.getRingSet()
  return Array.from({ length: rings.getSize() }, (_, ring) => rings.getRingAtoms(ring)).filter((ring) => ring.every((at) => at < count))
}

// ---- The drawing

type Text = { x: number; y: number; size: number; text: string; name?: string; isCentred?: boolean }
type Raw = { at: Point[]; texts: Text[]; lines: string[]; ink: Point[][]; dots: Point[]; box: { left: number; top: number; right: number; bottom: number } }

const short = (value: number) => String(+value.toFixed(2))

/** Reads the SVG of the library, and takes only the numbers and the letters from it. */
function readSvg(svg: string): Raw {
  const [, left = 0, top = 0, width = 0, height = 0] = (/viewBox="([\d.-]+) ([\d.-]+) ([\d.-]+) ([\d.-]+)"/.exec(svg) ?? different()).map(Number)
  const raw: Raw = { at: [], texts: [], lines: [], ink: [], dots: [], box: { left, top, right: left + width, bottom: top + height } }
  for (const [, name = '', written = '', text = ''] of svg.replace(/<style>[^<]*<\/style>/g, '').matchAll(/<(\w+)([^>]*)>([^<]*)/g)) {
    const of = (each: string) => new RegExp(` ${each}="([^"]*)"`).exec(written)?.[1] ?? different()
    const number = (each: string) => { const value = Number(of(each)); return Number.isFinite(value) ? value : different() }
    if (name === 'svg') continue
    if (written.includes('class="event"')) {
      const place = / id="x:Atom:(\d+)"/.exec(written)?.[1]
      if (place) raw.at[Number(place)] = [number('cx'), number('cy')]
    } else if (name === 'text') raw.texts.push({ x: number('x'), y: number('y'), size: number('font-size'), text })
    else if (name === 'line') {
      const [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map(number) as [number, number, number, number]
      raw.lines.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`)
      raw.ink.push([[x1, y1], [x2, y2]])
    } else if (name === 'polygon') {
      const points = of('points').trim().split(' ').map((each) => each.split(',').map(Number) as Point)
      if (points.length < 3 || points.flat().some((each) => !Number.isFinite(each))) different()
      raw.lines.push(`<polygon points="${points.map((each) => each.join(',')).join(' ')}"/>`)
      raw.ink.push([...points, points[0]!])
    } else if (name === 'circle') {
      raw.lines.push(`<circle cx="${number('cx')}" cy="${number('cy')}" r="${number('r')}"/>`)
      raw.dots.push([number('cx'), number('cy')])
    } else different()
  }
  return raw
}

type Label = { atom: number; what: 'symbol' | 'charge' | 'mass' | 'count' | 'hydrogen' }
/** Each letter that the source asks for, in the order in which the library writes them. The drawing must have these and no other. */
function checkLetters({ atoms }: Smiles, molecule: Molecule, { texts, dots }: Raw): { labels: Label[]; dots: number[] } {
  const labels: Label[] = []
  const expected: string[] = []
  const add = (atom: number, what: Label['what'], text: string) => { labels.push({ atom, what }); expected.push(text) }
  const alone = atoms.map(({ symbol, mass, charge, hydrogens, joins }, at) => {
    const isDrawn = molecule.getAllConnAtoms(at) > 0
    const radical = molecule.getAtomRadical(at)
    const drawn = Array.from({ length: molecule.getAllConnAtoms(at) }, (_, i) => molecule.getConnAtom(at, i)).filter((each) => each >= atoms.length).length
    const left = hydrogens - drawn
    if (symbol !== 'C' || mass || charge || (radical && left) || !isDrawn) {
      add(at, 'symbol', symbol)
      if (charge) add(at, 'charge', `${Math.abs(charge) > 1 ? Math.abs(charge) : ''}${charge > 0 ? '+' : '-'}`)
      if (mass) add(at, 'mass', String(mass))
      if (left > 1) add(at, 'count', String(left))
      if (left) add(at, 'hydrogen', 'H')
    }
    // The library has a number for one and for two dots. A third state shows a line, and then the letters are not the same.
    const count = radical === Molecule.cAtomRadicalStateD ? 1 : radical === Molecule.cAtomRadicalStateT ? 2 : radical ? different() : 0
    const isAllene = symbol === 'C' && !mass && !charge && !radical && joins.length === 2 && [0, 1].every((i) => molecule.getConnBondOrder(at, i) === 2)
    return { count, isAllene }
  })
  for (let at = atoms.length; at < molecule.getAllAtoms(); at++) add(at, 'hydrogen', 'H')
  if (texts.length !== expected.length || texts.some(({ text }, at) => text !== expected[at])) different()
  if (dots.length !== alone.reduce((sum, { count, isAllene }) => sum + count + Number(isAllene), 0)) different()
  return { labels, dots: alone.map(({ count }) => count) }
}

type Box = { left: number; top: number; right: number; bottom: number }
/** The widths of letters in Arial, for a size of 1. All others are 0.56. */
const widths = [[/[CHNRDKU]/, 0.72], [/[OGQ]/, 0.78], [/[ABEPSVXY]/, 0.67], [/[FTZ]/, 0.61], [/[Mm]/, 0.83], [/W/, 0.94], [/[Iiltf]/, 0.28], [/[()r]/, 0.33], [/[+\u2212]/, 0.58]] as const
const widthOf = (text: string) => [...text].reduce((sum, each) => sum + (widths.find(([letter]) => letter.test(each))?.[1] ?? 0.56), 0)
const boxOf = ({ x, y, size, text, isCentred }: Text): Box => {
  const width = widthOf(text) * size
  const left = isCentred ? x - width / 2 : x
  // A plus and a minus are lower than a letter.
  return { left, right: left + width, top: y - (/^[+\u2212]$/.test(text) ? 0.56 : 0.73) * size, bottom: y - (text === '+' ? 0.08 : text === minus ? 0.25 : 0) * size }
}
const touches = (a: Box, b: Box, room = 0.4) => a.left < b.right + room && b.left < a.right + room && a.top < b.bottom + room && b.top < a.bottom + room

/** How much of the ink and of the letters a box covers. */
function coverOf(box: Box, ink: readonly Point[][], letters: readonly Box[], dots: readonly Point[]): number {
  let cover = letters.filter((each) => touches(box, each)).length * 10
  const room = 1.3 // half a line, and a little
  const isIn = (x: number, y: number) => x > box.left - room && x < box.right + room && y > box.top - room && y < box.bottom + room
  for (const points of ink) for (const [i, [x, y]] of points.entries()) {
    const [fromX, fromY] = points[i - 1] ?? [x, y]
    if (Math.max(x, fromX) < box.left - room || Math.min(x, fromX) > box.right + room || Math.max(y, fromY) < box.top - room || Math.min(y, fromY) > box.bottom + room) continue
    const steps = Math.ceil(Math.hypot(x - fromX, y - fromY)) || 1
    for (let step = 0; step <= steps; step++) if (isIn(fromX + ((x - fromX) * step) / steps, fromY + ((y - fromY) * step) / steps)) cover++
  }
  return cover + dots.filter(([x, y]) => isIn(x, y)).length * 5
}

/** The line around a band that is `radius` wide on each side of these parts. Each part has two sides and two round ends. What is inside another part goes.
 * It has no contour inside a ring of atoms: that one looks like more bonds. Each contour is closed, so the styles can fill it.
 * It is more than one path when it is long, because safe.ts takes at most 20,000 characters in one. */
function ringOf(all: readonly (readonly [Point, Point])[], radius: number): string[] {
  const write = (point: Point) => point.map((each) => Math.round(each * 10) / 10).join(' ')
  const isDot = ([a, b]: readonly [Point, Point]) => Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.1
  const lines = all.filter((each) => !isDot(each))
  const parts = [...lines, ...all.filter((dot) => isDot(dot) && !lines.some((line) => line.some(([x, y]) => Math.hypot(x - dot[0][0], y - dot[0][1]) < 0.1)))]
  const farFrom = ([x, y]: Point, [[ax, ay], [bx, by]]: readonly [Point, Point]) => {
    const [dx, dy] = [bx - ax, by - ay]
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
    return Math.hypot(x - ax - t * dx, y - ay - t * dy)
  }
  /** The pieces of the contours, all in one direction. `points` are only for the area. */
  const pieces: { from: Point; to: Point; line: string; points: Point[] }[] = []
  for (const [i, [a, b]] of parts.entries()) {
    const near = parts.flatMap((part, at) => (at !== i && [0, 1].every((axis) => Math.min(part[0][axis]!, part[1][axis]!) - Math.max(a[axis]!, b[axis]!) < 2 * radius + 1
      && Math.min(a[axis]!, b[axis]!) - Math.max(part[0][axis]!, part[1][axis]!) < 2 * radius + 1) ? [{ part, isBefore: at < i }] : []))
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0])
    const around = (from: Point, turn: number): Point => [from[0] + Math.cos(angle + turn) * radius, from[1] + Math.sin(angle + turn) * radius]
    const side = (from: Point, to: Point) => (t: number): Point => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]
    const half = Math.PI / 2
    // Where two ends are the same circle, only the first part draws it.
    const isOut = (point: Point) => near.every(({ part, isBefore }) => farFrom(point, part) > radius + (isBefore ? 0.02 : -0.02))
    for (const [at, steps, isRound] of [
      [side(around(a, half), around(b, half)), 60, false], [(t: number) => around(b, half - t * Math.PI), 24, true],
      [side(around(b, -half), around(a, -half)), 60, false], [(t: number) => around(a, -half - t * Math.PI), 24, true],
    ] as const) {
      /** The place between two steps where it goes into another part. */
      const edge = (out: number, inside: number) => {
        for (let i = 0; i < 6; i++) { const middle = (out + inside) / 2; if (isOut(at(middle))) out = middle; else inside = middle }
        return out
      }
      let run: Point[] = []
      const end = () => {
        const [from, to] = [run[0], run.at(-1)]
        if (from && to && run.length > 1) pieces.push({ from, to, line: `${isRound ? `A${radius} ${radius} 0 0 0 ` : 'L'}${write(to)}`, points: run })
        run = []
      }
      for (let step = 0; step <= steps; step++) {
        const [t, before] = [step / steps, (step - 1) / steps]
        if (isOut(at(t))) {
          if (!run.length && step) run.push(at(edge(t, before)))
          run.push(at(t))
        } else if (run.length) { run.push(at(edge(before, t))); end() }
      }
      end()
    }
  }
  const ring = ['']
  const far = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1])
  for (let first = pieces.shift(); first; first = pieces.shift()) {
    const contour = [first]
    // The next piece begins where the last one ends. The contour is closed when nothing begins nearer than its own first point.
    for (;;) {
      const { to } = contour.at(-1)!
      let next = -1
      let least = far(to, first.from)
      for (const [at, { from }] of pieces.entries()) if (far(to, from) < least) { next = at; least = far(to, from) }
      if (next < 0) break
      contour.push(...pieces.splice(next, 1))
    }
    // A contour inside the band goes the other way round, so its area has the other sign.
    const points = contour.flatMap((each) => each.points)
    const area = points.reduce((sum, [x, y], at) => { const [nextX, nextY] = points[(at + 1) % points.length]!; return sum + x * nextY - nextX * y }, 0)
    if (area > 0) continue
    if (ring.at(-1)!.length > 9000) ring.push('')
    ring[ring.length - 1] += `M${write(first.from)}${contour.map(({ line }) => line).join('')}Z`
  }
  return ring
}

function svgOf(raw: Raw, labels: Label[], molecule: Molecule, shown: Shown[], joined: Joined[], marked: Set<number>, colors: boolean, count: number): string {
  const { at, ink, dots } = raw
  // The library writes a hyphen, which is too short for a charge.
  const texts = raw.texts.map((each, i): Text => {
    const { atom, what } = labels[i]!
    return { ...each, text: what === 'charge' ? each.text.replace('-', minus) : each.text, ...(colors && what === 'symbol' && molecule.getAtomLabel(atom) !== 'C' && { name: `ubc-mol-${each.text}` }) }
  })
  const boxes = texts.map(boxOf)
  /** The first place that covers nothing, or the one that covers least. */
  const best = (all: Text[], others: Box[]) => {
    let found = all[0]!
    let least = Infinity
    for (const each of all) {
      const cover = coverOf(boxOf(each), ink, others, dots)
      if (cover < least) { found = each; least = cover }
      if (!cover) break
    }
    return found
  }
  // A plus on a line looks like another sign, and nobody sees a minus there. So it goes a little higher, or to the side.
  for (const [i, { what }] of labels.entries()) if (what === 'charge') {
    const text = texts[i]!
    const steps = [0, 1, 2, 3, 4, 5, 6, 7, 8]
    const moves = steps.flatMap((right) => steps.map((higher) => [right, higher] as const)).sort((a, b) => Math.hypot(...a) - Math.hypot(...b))
    texts[i] = best(moves.map(([right, higher]) => ({ ...text, x: text.x + right, y: text.y - higher })), boxes.filter((_, other) => other !== i))
    boxes[i] = boxOf(texts[i]!)
  }

  const letters: Text[] = []
  const write = (text: string, places: Point[]) => {
    const letter = best(places.map(([x, y]) => ({ x, y: y + 4, size: 11, text, isCentred: true })), boxes)
    letters.push(letter)
    boxes.push(boxOf(letter))
  }
  const around = at.map((): number[] => [])
  for (let bond = 0; bond < molecule.getAllBonds(); bond++) {
    const [a, b] = [molecule.getBondAtom(0, bond), molecule.getBondAtom(1, bond)]
    around[a]!.push(b)
    around[b]!.push(a)
  }
  const step = (from: Point, angle: number, far: number): Point => [from[0] + Math.cos(angle) * far, from[1] + Math.sin(angle) * far]
  for (const [atom, { letter }] of shown.entries()) if (letter) {
    const angles = around[atom]!.map((other) => Math.atan2(at[other]![1] - at[atom]![1], at[other]![0] - at[atom]![0])).sort((a, b) => a - b)
    // The middle of each gap between bonds, the widest first.
    const gaps = angles.map((angle, i) => { const next = angles[i + 1] ?? angles[0]! + 2 * Math.PI; return { wide: next - angle, middle: (angle + next) / 2 } }).sort((a, b) => b.wide - a.wide)
    write(`(${letter})`, [11, 13, 15, 17, 20].flatMap((far) => gaps.flatMap(({ wide, middle }) => [0, 0.15, -0.15].map((turn) => step(at[atom]!, middle + turn * wide, far)))))
  }
  for (const { from, to, letter } of joined) if (letter) {
    const [a, b] = [at[from]!, at[to]!]
    const middle: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2
    write(`(${letter})`, [10, 12, 14, 17, 20].flatMap((far) => [angle, angle + Math.PI].map((each) => step(middle, each, far))))
  }

  // The band goes along the bonds between marked atoms, and to their hydrogens.
  let band = ''
  const reach: Point[] = []
  const parts: (readonly [Point, Point])[] = []
  if (marked.size) {
    const go = (points: Point[]) => { band += points.map((each, i) => `${i ? 'L' : 'M'}${each.map(short).join(' ')}`).join(''); reach.push(...points); parts.push([points[0]!, points[1]!]) }
    for (const { from, to } of joined) if (marked.has(from) && marked.has(to)) go([at[from]!, at[to]!])
    for (const each of marked) {
      const [x, y] = at[each]!
      go([[x, y], [x + 0.01, y]])
      for (const other of around[each]!) if (other >= count) go([[x, y], at[other]!])
    }
    for (const [i, { atom, what }] of labels.entries()) if (what === 'hydrogen' && marked.has(atom)) {
      const { left, right, top, bottom } = boxes[i]!
      go([at[atom]!, [(left + right) / 2, (top + bottom) / 2]])
    }
  }

  const { box } = raw
  const wide = 25
  const all: Box[] = [box, ...boxes.map(({ left, top, right, bottom }) => ({ left: left - 3, top: top - 3, right: right + 3, bottom: bottom + 3 })),
    ...reach.map(([x, y]) => ({ left: x - wide / 2 - 1, right: x + wide / 2 + 1, top: y - wide / 2 - 1, bottom: y + wide / 2 + 1 }))]
  const left = Math.floor(Math.min(...all.map((each) => each.left)))
  const top = Math.floor(Math.min(...all.map((each) => each.top)))
  const width = Math.ceil(Math.max(...all.map((each) => each.right))) - left
  const height = Math.ceil(Math.max(...all.map((each) => each.bottom))) - top

  const textOf = ({ x, y, size, text, name, isCentred }: Text) =>
    `<text${name ? ` class="${name}"` : ''} x="${short(x)}" y="${short(y)}"${isCentred ? ' text-anchor="middle"' : ''} font-size="${size}">${text}</text>`
  const path = (name: string, wide: number) => `<path class="${name}" d="${band}" fill="none" stroke-width="${wide}" stroke-linecap="round" stroke-linejoin="round"/>`
  const size = width / unit
  return `<svg xmlns="http://www.w3.org/2000/svg" class="ubc-mol-pic${size > 14 ? ' ubc-mol-wide' : ''}${size > 28 ? ' ubc-mol-very-wide' : ''}" viewBox="${left} ${top} ${width} ${height}" width="${short(size)}em" height="${short(height / unit)}em">`
    // The styles show the ring or the two others. The ring has nothing inside it, for a ground that the styles do not know.
    + (band && ringOf(parts, (wide - 1.5) / 2).map((d) => `<path class="ubc-mol-ring" d="${d}" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`).join('') + path('ubc-mol-edge', wide) + path('ubc-mol-mark', wide - 3))
    + (raw.lines.length ? `<g class="ubc-mol-lines">${raw.lines.join('')}</g>` : '')
    + (texts.length + letters.length ? `<g class="ubc-mol-letters">${[...texts, ...letters.map((each) => ({ ...each, name: 'ubc-mol-stereo' }))].map(textOf).join('')}</g>` : '')
    + '</svg>'
}
