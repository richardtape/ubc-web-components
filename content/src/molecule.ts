// Molecules from SMILES, as SVG and words. OpenChemLib gives each atom its place and draws the lines, and we never move a line of it.
// We write its SVG again with no style, add the band and the letters of `stereo`, and move the sign of a charge that stands on a line.
//
// A wrong drawing that looks right is the worst fault here. So smiles.ts reads the source on its own, and `check…` below compare the
// drawing with it: each atom, hydrogen, charge, bond, letter, wedge, and side of a double bond. When one is not the same, there is no
// drawing. After any change here, or a new version of the library, look at each molecule of the tests.
import { Molecule, SmilesParser } from 'openchemlib'
export { styles } from './molecule-styles.ts'
import type { Drawing, Mistake, Renderer } from './draw.ts'
import { formulaOf, noteOf, wordsOf, type Joined, type Place, type Shown, type Sides } from './molecule-words.ts'
import { calledOf, isAbove, isMetal, own, readSmiles, type Smiles } from './smiles.ts'

/** What this renderer reads of the settings that `draw` gives. */
type Options = Partial<Pick<Parameters<Renderer>[1], 'mark' | 'hydrogens' | 'stereo' | 'colors'>>

/** The library or our own code made something else than the source says. */
class Different {
  mistake: string
  constructor(mistake = 'the drawing does not agree with the source, so we do not show it') {
    this.mistake = mistake
  }
}
/** A letter covers a bond. Letters are wider than high, so another direction can help. */
class Hidden extends Different {}
const different = (mistake?: string): never => {
  throw new Different(mistake)
}

const minus = '\u2212'
/** The length of a bond in the units of the drawing, and so 1em on the page. */
const unit = 24
/** The library makes a drawing smaller when it does not fit in this. */
const room = 20_000
/** With its hydrogens. More are hard to read, and 300 take half of the quarter of a second that a drawing can have. */
const mostDrawn = 150
/** The small rings that the library finds. C60 has 32, and no other molecule that we know has more than 22. The time for the places grows
 * with the square of this: 50 take about 30 ms, and 200 take 150. */
const mostRings = 40
/** Any numbers. The same one gives the same drawing. The others give other places, for a drawing that is crowded: sucrose needs one. */
const seeds = [1, 3, 4]
/** A larger one gets only the first places, because each new try takes time. */
const mostAgain = 60
const { cBondTypeUp: up, cBondTypeDown: down, cBondTypeCross: cross } = Molecule
const depiction = {
  autoCrop: true,
  autoCropMargin: 6,
  noImplicitAtomLabelColors: true,
  suppressChiralText: true,
  suppressESR: true,
  suppressCIPParity: true,
  noColorOnESRAndCIP: true,
  noStereoProblem: true,
  strokeWidth: 1.3,
}

export default function render(given: string, options: Options = {}): Drawing | Mistake {
  // An indented line in the HTML. And the library loses the plain hydrogen of HD, so that one gets its mass.
  // And [HH] is one hydrogen with another one, which the list needs as two atoms.
  const source = given
    .trim()
    .replace(/(^|\.)\[([23]?)HH\](?=\.|$)/g, '$1[$2H][H]')
    .replace(/(^|\.)\[H\](-?\[[23]H\])(?=\.|$)/g, '$1[1H]$2')
    .replace(/(^|\.)(\[[23]H\]-?)\[H\](?=\.|$)/g, '$1$2[1H]')
  const smiles = readSmiles(source)
  if ('mistake' in smiles) return smiles
  try {
    return draw(source, smiles, options)
  } catch (error) {
    if (error instanceof Different) return { mistake: error.mistake }
    throw error // draw.ts says "It has a mistake."
  }
}

function draw(
  source: string,
  smiles: Smiles,
  { mark = '', hydrogens = false, stereo = false, colors = false }: Options,
): Drawing {
  const { atoms } = smiles
  const all = atoms.reduce((sum, each) => sum + each.hydrogens, atoms.length)
  const findPlaces = makePlaces(source, smiles)
  let layout = layOut(findPlaces, smiles)
  const warnings: string[] = []
  if (hydrogens && all > mostDrawn)
    warnings.push(`has ${all} atoms with its hydrogens, and we draw at most ${mostDrawn}. So hydrogens does nothing.`)
  else if (hydrogens && all > atoms.length) {
    const full = withAll(findPlaces, smiles, layout)
    if (full) layout = full
    else
      warnings.push(
        'has hydrogens that we cannot all draw and keep the drawing right and clear. So hydrogens does nothing.',
      )
  }
  const { molecule, raw, labels, dots, joined, hydrogenOf, crowded, crossings } = layout
  warnings.push(...layout.warnings)
  if (crowded.length)
    warnings.push(
      `has ${crowded
        .slice(0, 5)
        .map((at) => calledOf(atoms, at))
        .join(', ')} on top of another part of the drawing. Look at it before you use it.`,
    )

  if (crossings) warnings.push('has bonds that cross. It can be hard to read. Look at it before you use it.')

  const marked = markOf(mark, atoms.length, warnings)
  const letters = stereo ? lettersOf(source, smiles, molecule) : []
  const none = stereo ? atoms.flatMap(({ turn }, at) => (turn && !letters[at] ? [calledOf(atoms, at)] : [])) : []
  if (none.length) warnings.push(`has no (R) or (S) at ${none.slice(0, 5).join(', ')}. The drawing shows its shape.`)
  const shown: Shown[] = atoms.map((_, at) => ({
    dots: dots[at]!,
    letter: letters[at] ?? '',
    isMarked: marked.has(at),
    hydrogen:
      hydrogenOf(at)
        .map((bond) => placeOf(molecule, bond))
        .find(Boolean) ?? '',
  }))
  const lettered = stereo ? joined : joined.map((each) => ({ ...each, letter: '' }))
  const formula = formulaOf(smiles)
  const note = noteOf(smiles, joined, dots)
  return {
    html: svgOf(raw, labels, molecule, shown, lettered, marked, colors, atoms.length),
    words: wordsOf(smiles, shown, lettered, ringsOf(molecule, atoms.length)),
    madeName: `Molecule, ${formulaOf(smiles, true)}`,
    formula,
    atoms: atoms.length,
    ...(note && { note }),
    warnings,
  }
}

// ---- The places of the atoms

type Layout = {
  molecule: Molecule
  raw: Raw
  labels: Label[]
  dots: number[]
  joined: Joined[]
  warnings: string[]
  /** The bonds to the drawn hydrogens of an atom. */
  hydrogenOf: (at: number) => number[]
  /** Atoms on top of another part, and the number of pairs of bonds that cross. */
  crowded: number[]
  crossings: number
  /** Letters of two atoms stand on each other. */
  isCovered: boolean
  seed: number
}
/** `again` finds a new place for each atom. `near` puts the hydrogens where there is room around the others. */
const ways = ['again', 'near'] as const
/** The whole drawing, turned by so many degrees before the library draws its lines. */
const turns = [0, 30, 60, 90, 120, 150]

/** The drawing without all hydrogens. The library writes a carbon with a charge as C+ with no hydrogens, which is a different ion. So
 * these hydrogens are atoms of the drawing. */
function layOut(find: FindPlaces, smiles: Smiles): Layout {
  const bare = smiles.atoms.flatMap(({ symbol, mass, charge, joins, hydrogens }, at) =>
    symbol === 'C' && !mass && charge && joins.length && hydrogens ? [at] : [],
  )
  let hidden: Hidden | undefined
  let best: Layout | undefined
  const isBetter = (one: Layout, other: Layout) =>
    one.crowded.length < other.crowded.length ||
    (one.crowded.length === other.crowded.length && one.crossings < other.crossings)
  for (const seed of seeds)
    if (seed === seeds[0] || (best && smiles.atoms.length <= mostAgain))
      for (const turned of turns)
        try {
          const layout =
            (bare.length ? attempt(() => tryOut(find, smiles, bare, 'again', turned, seed)) : undefined) ??
            tryOut(find, smiles, bare, 'near', turned, seed)
          if (!best || isBetter(layout, best)) best = layout
          if (!best.crowded.length && !best.crossings) return best
          // Only for letters on letters can a turn help.
          if (!layout.isCovered) break
        } catch (error) {
          // With other places, a molecule that has a drawing can only get a better one.
          if (!(error instanceof Different) || (!best && !(error instanceof Hidden))) throw error
          if (error instanceof Hidden) hidden ??= error
          else break
        }
  if (best) return best
  throw hidden
}

/** The drawing with all hydrogens, when it is as right and as clear as the one without. */
function withAll(find: FindPlaces, smiles: Smiles, some: Layout): Layout | undefined {
  // A drawn hydrogen can give a bond sides, and then it says that nobody knows them.
  const isSame = (one: Joined, other: Joined) =>
    (typeof one.sides === 'object') === (typeof other.sides === 'object') && (!other.sides || !!one.sides)
  for (const way of ways)
    for (const turned of turns) {
      const full = attempt(() => tryOut(find, smiles, [...smiles.atoms.keys()], way, turned, some.seed))
      // A line to a hydrogen that crosses another bond looks like a ring.
      if (
        full &&
        full.joined.every((each, at) => isSame(each, some.joined[at]!)) &&
        full.crossings <= some.crossings &&
        full.crowded.length <= some.crowded.length
      )
        return full
      // Only for letters on letters can a turn help.
      if (!full?.isCovered) break
    }
  return undefined
}

function attempt<Made>(make: () => Made): Made | undefined {
  try {
    return make()
  } catch (error) {
    if (error instanceof Different) return undefined
    throw error
  }
}

type Places = { molecule: Molecule; bonds: number[]; centres: number[] }
type FindPlaces = (withHydrogens: number[], way: (typeof ways)[number], seed: number) => Places
/** To find the places takes the library most of its time. So it does that once for each way, and each try gets a copy. */
function makePlaces(source: string, smiles: Smiles): FindPlaces {
  const first = parse(source)
  const bonds = checkAtoms(smiles, first)
  const centres = [...smiles.atoms.keys()].filter((at) => isWedged(first, at))
  const found = new Map<string, Molecule>()
  return (withHydrogens, way, seed) => {
    const key = `${withHydrogens.length} ${way} ${seed}`
    let molecule = found.get(key)
    if (!molecule) {
      molecule = first.getCompactCopy()
      if (seed !== seeds[0]) molecule.inventCoordinates({ keepHydrogens: true, seed })
      if (withHydrogens.length === smiles.atoms.length) molecule.addImplicitHydrogens()
      else for (const at of withHydrogens) molecule.addImplicitHydrogens(at)
      if (withHydrogens.length && way === 'again') molecule.inventCoordinates({ keepHydrogens: true, seed })
      found.set(key, molecule)
    }
    return { molecule: molecule.getCompactCopy(), bonds, centres }
  }
}
const isWedged = (molecule: Molecule, at: number) =>
  bondsOf(molecule, at).some((bond) => molecule.getBondAtom(0, bond) === at && placeOf(molecule, bond))
const bondsOf = (molecule: Molecule, at: number) =>
  Array.from({ length: molecule.getAllConnAtoms(at) }, (_, i) => molecule.getConnBond(at, i))

function tryOut(
  find: FindPlaces,
  smiles: Smiles,
  withHydrogens: number[],
  way: (typeof ways)[number],
  turned: number,
  seed: number,
): Layout {
  const { atoms } = smiles
  const warnings: string[] = []
  const { molecule, bonds, centres } = find(withHydrogens, way, seed)
  if (turned) {
    const [cos, sin] = [Math.cos((turned * Math.PI) / 180), Math.sin((turned * Math.PI) / 180)]
    for (let at = 0; at < molecule.getAllAtoms(); at++) {
      const [x, y] = [molecule.getAtomX(at), molecule.getAtomY(at)]
      molecule.setAtomX(at, x * cos - y * sin)
      molecule.setAtomY(at, x * sin + y * cos)
    }
  }
  // It gives a wedge to a hydrogen of an atom that has no shape, such as the middle of propane. That says nothing, so it is a plain line.
  if (withHydrogens.length)
    for (const at of atoms.keys())
      if (!atoms[at]!.turn)
        for (let bond = 0; bond < molecule.getAllBonds(); bond++) {
          if (molecule.getBondAtom(0, bond) === at && placeOf(molecule, bond))
            molecule.setBondType(bond, Molecule.cBondTypeSingle)
        }
  if (withHydrogens.length) crossUnknown(smiles, molecule, bonds)
  molecule.ensureHelperArrays(Molecule.cHelperCIP)
  // The library can forget a shape when it finds the places again.
  if (!centres.every((at) => isWedged(molecule, at))) different()

  const raw = readSvg(molecule.toSVG(room, room, 'x', depiction))
  if (raw.at.length !== molecule.getAllAtoms()) different()
  const { labels, dots } = checkLetters(smiles, molecule, raw)
  const joined = bonds.map((bond) => joinedOf(molecule, bond, raw.at))
  const every = Array.from({ length: molecule.getAllBonds() }, (_, bond) => bond)
  for (const bond of every) {
    const [from, to] = [molecule.getBondAtom(0, bond), molecule.getBondAtom(1, bond)]
    // Without a line between them, two atoms look like two parts.
    if (seenOf(raw, from, to) >= leastSeen) continue
    if (Math.max(from, to) >= atoms.length) different()
    throw new Hidden(
      `the letters of ${calledOf(atoms, from)} and ${calledOf(atoms, to)} cover the bond between them, so we cannot draw it`,
    )
  }
  const hydrogenOf = (at: number) =>
    every.filter((bond) => molecule.getBondAtom(0, bond) === at && molecule.getBondAtom(1, bond) >= atoms.length)
  for (const at of atoms.keys()) checkTurn(smiles, molecule, at, raw.at, hydrogenOf(at), warnings)
  const chains = chainsOf(smiles, joined)
  const inChain = new Set(chains.flatMap((chain) => chain.slice(1).map((at, i) => keyOf(at, chain[i]!))))
  for (const each of joined)
    if (!inChain.has(keyOf(each.from, each.to))) checkSides(smiles, molecule, each, raw.at, warnings)
  for (const chain of chains) checkChain(smiles, molecule, chain, joined, raw.at, warnings)
  // With all hydrogens there is less room, so two letters can stand side by side.
  const covered = coveredIn(raw, labels, withHydrogens.length === atoms.length ? -1 : 0)
  const crowded = [
    ...new Set(
      [...covered, ...crowdedIn(molecule, raw.at, new Set(labels.map(({ atom }) => atom)))].map((at) =>
        at < atoms.length ? at : molecule.getConnAtom(at, 0),
      ),
    ),
  ].sort((a, b) => a - b)
  return {
    molecule,
    raw,
    labels,
    dots,
    joined,
    warnings,
    hydrogenOf,
    crowded,
    crossings: crossingsOf(molecule, raw.at),
    isCovered: covered.length > 0,
    seed,
  }
}

/** This end of a double bond has one hydrogen and nothing else, and the hydrogen is drawn. */
const isOnlyHydrogen = ({ atoms }: Smiles, molecule: Molecule, end: number) =>
  atoms[end]!.joins.length === 1 && atoms[end]!.hydrogens === 1 && molecule.getAllConnAtoms(end) === 2

/** In `CC=N`, nobody knows on which side the hydrogen of the nitrogen is, and the library draws it on one. So that bond gets crossed lines.
 * An atom with two double bonds and nothing else is straight, as in `N=[N+]=[N-]`. There the sides mean nothing. */
function crossUnknown(smiles: Smiles, molecule: Molecule, bonds: readonly number[]) {
  const { atoms } = smiles
  molecule.ensureHelperArrays(Molecule.cHelperRings)
  const doubles = bonds.filter((bond) => molecule.getBondOrder(bond) === 2 && !molecule.isAromaticBond(bond))
  const isFlat = (end: number) =>
    /^[CNO]$/.test(atoms[end]!.symbol) && atoms[end]!.joins.length + atoms[end]!.hydrogens < 4
  const doublesAt = (at: number) =>
    doubles.filter((bond) => [0, 1].some((end) => molecule.getBondAtom(end as 0 | 1, bond) === at)).length
  for (const bond of doubles) {
    const [from, to] = [molecule.getBondAtom(0, bond), molecule.getBondAtom(1, bond)]
    if ([from, to].some((end) => doublesAt(end) > 1 && atoms[end]!.joins.length === 2)) continue
    if (![from, to].some((end) => isOnlyHydrogen(smiles, molecule, end)) || ![from, to].every(isFlat)) continue
    const ranks = ranksOf(molecule)
    if (
      [
        [from, to],
        [to, from],
      ].every(([end, next]) => isOnlyHydrogen(smiles, molecule, end!) || isShapedAt(smiles, ranks, end!, next!))
    )
      molecule.setBondType(bond, cross)
  }
}

function parse(source: string): Molecule {
  // Its reasons are for its developers. We found nothing wrong, so ours is short.
  try {
    // On its own, the library begins at another place each time, and one source in six gets another drawing.
    const parser = new SmilesParser()
    parser.setRandomSeed(seeds[0]!)
    // Without places it takes a few milliseconds, and then the library knows its rings.
    const fast = parser.parseMolecule(source, { noCoordinates: true })
    fast.ensureHelperArrays(Molecule.cHelperRings)
    if (fast.getRingSet().getSize() > mostRings) different('it has too many rings that share their atoms')
    parser.setRandomSeed(seeds[0]!)
    return parser.parseMolecule(source)
  } catch (error) {
    return error instanceof Different ? different(error.mistake) : different('it has something that we cannot draw')
  }
}

// ---- The numbers of `mark`

/** "2-4 7" and "2,3" as places in the list. It says which words it cannot use, and the good ones still work. */
function markOf(text: string, count: number, warnings: string[]): Set<number> {
  const marked = new Set<number>()
  const missing: string[] = []
  const odd: string[] = []
  for (const each of String(text ?? '')
    .replace(/\s*[-\u2013\u2212]\s*/g, '-')
    .split(/[\s,;]+/)
    .filter(Boolean)) {
    const [, first, last = first] = /^(\d{1,6})(?:-(\d{1,6}))?$/.exec(each) ?? []
    if (!first) {
      odd.push(each)
      continue
    }
    const [low, high] = [Number(first), Number(last)].sort((a, b) => a - b) as [number, number]
    if (low < 1 || high > count) missing.push(each)
    for (let at = Math.max(low, 1); at <= Math.min(high, count); at++) marked.add(at - 1)
  }
  if (missing.length)
    warnings.push(
      `has mark="${missing.slice(0, 5).join(' ')}", but its atoms have the numbers 1 to ${count}. Open "Read as text" to see them.`,
    )
  if (odd.length)
    warnings.push(
      `has a mark that we cannot read: "${odd.slice(0, 5).join(' ').slice(0, 60)}". Write the numbers of atoms, such as mark="2-4 7".`,
    )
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
  // Then it makes an atom of each hydrogen of a metal, and puts these last.
  const extra = atoms.reduce(
    (sum, { symbol, hydrogens }) => sum + (symbol !== 'Al' && isMetal(symbol) ? hydrogens : 0),
    0,
  )
  if (molecule.getAllAtoms() !== atoms.length + extra || molecule.getAllBonds() !== bonds.length + extra) different()
  const now = order.slice(0, atoms.length).map((each) => keep.indexOf(each))
  for (let at = 0; at < now.length; at++)
    while (now[at] !== at) {
      const other = now[at]!
      molecule.swapAtoms(at, other)
      ;[now[at], now[other]] = [now[other]!, other]
    }
  molecule.ensureHelperArrays(Molecule.cHelperCIP)

  const found = new Map(
    Array.from({ length: bonds.length + extra }, (_, bond) => [
      keyOf(molecule.getBondAtom(0, bond), molecule.getBondAtom(1, bond)),
      bond,
    ]),
  )
  const places = bonds.map(({ from, to }) => found.get(keyOf(from, to)) ?? different())
  const sums = atoms.map(({ hydrogens }) => hydrogens)
  for (const { from, to, order } of bonds) {
    sums[from]! += order || 1
    sums[to]! += order || 1
  }
  for (const [at, bond] of bonds.entries()) {
    const order = molecule.getBondOrder(places[at]!)
    if (
      bond.order === order ||
      ((bond.order === 0 || molecule.isAromaticBond(places[at]!)) && (order === 1 || order === 2))
    )
      continue
    const [nitrogen, other] =
      atoms[bond.from]!.symbol === 'N' && sums[bond.from] === 5 ? [bond.from, bond.to] : [bond.to, bond.from]
    const isNitro =
      atoms[nitrogen]!.symbol === 'N' &&
      sums[nitrogen] === 5 &&
      !atoms[nitrogen]!.charge &&
      !atoms[other]!.charge &&
      order === bond.order - 1 &&
      molecule.getAtomCharge(nitrogen) === 1 &&
      molecule.getAtomCharge(other) === -1
    if (!isNitro) different()
    bond.order = order
    atoms[nitrogen]!.charge = 1
    atoms[other]!.charge = -1
  }
  for (const [at, atom] of atoms.entries()) {
    const found =
      molecule.getImplicitHydrogens(at) +
      besideOf(molecule, at).filter((other) => other >= atoms.length && molecule.getAtomLabel(other) === 'H').length
    const isSame =
      molecule.getAtomLabel(at) === atom.symbol &&
      molecule.getAtomMass(at) === atom.mass &&
      molecule.getAtomCharge(at) === atom.charge
    if (!isSame) different()
    // A ring of small letters that is not aromatic gets a radical in silence.
    const isOdd = !!molecule.getAtomRadical(at) && (!atom.isBracket || (atom.isAromatic && sums[at] !== 2))
    if (atom.isAromatic && (isOdd || found !== atom.hydrogens)) {
      if (canAlternate(atoms, bonds, at))
        different('we cannot draw this ring with small letters. Write its double bonds, as in C1=CC=CC=C1')
      const isShort = atoms.some(
        ({ symbol, isBracket, isAromatic, joins }) => symbol === 'N' && !isBracket && isAromatic && joins.length === 2,
      )
      different(
        `the small letters do not make an aromatic ring${isShort ? '. A nitrogen with a hydrogen is [nH]' : ''}`,
      )
    }
    if (isOdd || found !== atom.hydrogens)
      different(`the hydrogens of ${calledOf(atoms, at)} are not clear. Write it in square brackets with its hydrogens`)
  }
  return places
}
/** Whether the small letters around this one could have double bonds. Each such bond needs two atoms, so an odd number has none. The
 * library knows fewer aromatic rings than chemists do: not porphine, for example. */
function canAlternate(atoms: Smiles['atoms'], bonds: Smiles['bonds'], at: number): boolean {
  const ring = new Set([at])
  for (const each of ring)
    for (const { from, to, order } of bonds) if (!order && (from === each || to === each)) ring.add(from).add(to)
  const needs = [...ring].filter((each) => {
    const { symbol, charge, hydrogens, joins } = atoms[each]!
    if (bonds.some(({ from, to, order }) => order === 2 && (from === each || to === each))) return false
    return symbol === 'C'
      ? !charge
      : /^(?:N|P|As)$/.test(symbol)
        ? joins.length + hydrogens - charge === 2
        : charge === 1
  })
  return needs.length > 0 && needs.length % 2 === 0
}
const keyOf = (a: number, b: number) => (a < b ? `${a} ${b}` : `${b} ${a}`)

/** What the source says about the atoms around `at`, against the places and the wedges of the drawing. */
function checkTurn(
  { atoms }: Smiles,
  molecule: Molecule,
  at: number,
  places: readonly Point[],
  hydrogens: number[],
  warnings: string[],
) {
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
  const known = joins.map((each) =>
    each === own ? (hydrogens.length ? away(molecule.getBondAtom(1, hydrogens[0]!)) : undefined) : away(each),
  )
  // A hydrogen or a pair of electrons that is not drawn is opposite to the three others.
  const rest = known
    .filter((each) => !!each)
    .reduce((sum, each) => [sum[0] - each[0], sum[1] - each[1], sum[2] - each[2]], [0, 0, 0])
  const [a, b, c, d] = known.map((each) => each ?? rest) as [Vector, Vector, Vector, Vector]
  const [p, q, r] = [b, c, d].map((each) => [each[0] - a[0], each[1] - a[1], each[2] - a[2]]) as [
    Vector,
    Vector,
    Vector,
  ]
  const volume =
    p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0])
  // Seen from the first, the others go anticlockwise for @.
  if (Math.abs(volume) < 0.05 || volume < 0 !== (turn === '@')) different()
}
type Point = [number, number]
type Vector = [number, number, number]

/** The bond with a sign / or \ at one end of a double bond. */
const signAt = ({ bonds }: Smiles, end: number, next: number) =>
  bonds.find(
    (each) => each.side && keyOf(each.from, each.to) !== keyOf(end, next) && (each.from === end || each.to === end),
  )
/** Whether an atom at one end is above it, as the sign there says. The atom without a sign is on the other side. */
const isGivenAbove = (sign: Smiles['bonds'][number], end: number, atom: number) =>
  isAbove(sign, end) === (sign.from === atom || sign.to === atom)
/** The atoms around one, the first in the list first. */
const besideOf = (molecule: Molecule, at: number, not = -1) =>
  Array.from({ length: molecule.getAllConnAtoms(at) }, (_, i) => molecule.getConnAtom(at, i))
    .filter((each) => each !== not)
    .sort((a, b) => a - b)
/** How far an atom is from the line through a and b. It is under 0 on one side. */
const sideOf = (places: readonly Point[], a: number, b: number) => (at: number | Point) => {
  const [[ax, ay], [bx, by], [x, y]] = [places[a]!, places[b]!, typeof at === 'number' ? places[at]! : at]
  return ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / (Math.hypot(bx - ax, by - ay) || 1)
}

/** Whether the two parts at an end of a double bond are not the same, so that its sides mean something. */
function isShapedAt({ atoms, bonds }: Smiles, ranks: readonly number[], end: number, next: number): boolean {
  const { symbol, hydrogens, joins } = atoms[end]!
  const others = joins.filter((each) => each !== own && each !== next)
  if (others.length < 2) return others.length === 1 && (hydrogens === 1 || symbol !== 'C') // the other part can be a pair of electrons
  if (others.length > 2 || ranks[others[0]!] !== ranks[others[1]!]) return true
  // They have the same atoms and bonds. They are the same when nothing in them has a shape of its own.
  const parts = new Set(others)
  for (const at of parts) for (const other of atoms[at]!.joins) if (other !== own && other !== end) parts.add(other)
  return [...parts].some(
    (at) =>
      atoms[at]!.turn ||
      bonds.some(({ from, to, side }) => side && from !== end && to !== end && (from === at || to === at)),
  )
}

/** What the signs / and \ say about a double bond, against the drawing. */
function checkSides(
  smiles: Smiles,
  molecule: Molecule,
  { from, to, order, isAromatic, sides }: Joined,
  places: readonly Point[],
  warnings: string[],
) {
  const [first, second] = [signAt(smiles, from, to), signAt(smiles, to, from)]
  if (order !== 2 || (!first && !second && typeof sides !== 'object')) return
  const called = `the double bond of ${calledOf(smiles.atoms, from)} and ${calledOf(smiles.atoms, to)}`
  if (typeof sides === 'object') {
    if (!first || !second) return different()
    if ((isGivenAbove(first, from, sides.atoms[0]) === isGivenAbove(second, to, sides.atoms[1])) !== sides.isSame)
      different()
  } else if (first && second) {
    if (sides) different()
    const ranks = ranksOf(molecule)
    if (!isAromatic && isShapedAt(smiles, ranks, from, to) && isShapedAt(smiles, ranks, to, from)) {
      // The library does not look at the signs in a small ring.
      const side = sideOf(places, from, to)
      const [a, b] = [first.from === from ? first.to : first.from, second.from === to ? second.to : second.from]
      const isSame = side(a) > 0 === side(b) > 0
      const ring = ringAround(smiles, from, to)
      if ((isAbove(first, from) === isAbove(second, to)) !== isSame)
        different(
          ring && ring < 8
            ? `${called} is trans in a ring of ${ring} atoms, and we cannot draw that`
            : `we cannot draw the sides of ${called}`,
        )
    }
    warnings.push(`has / or \\ at ${called}, where they change nothing.`)
  } else if (sides) warnings.push(`has / or \\ at only one end of ${called}, so its sides are not known.`)
}

/** The numbers of each molecule that we asked for. It takes the library long, and each double bond asks. Only the kind of a bond changes later, and it changes no number. */
const knownRanks = new WeakMap<Molecule, number[]>()

/** A number for each atom. Two atoms with the same number have the same atoms and bonds around them, all the way. */
function ranksOf(molecule: Molecule): number[] {
  let ranks = knownRanks.get(molecule)
  if (!ranks) {
    const copy = molecule.getCompactCopy()
    copy.ensureHelperArrays(Molecule.cHelperSymmetrySimple)
    ranks = Array.from({ length: molecule.getAllAtoms() }, (_, at) => copy.getSymmetryRank(at))
    knownRanks.set(molecule, ranks)
  }
  return ranks
}

/** The number of atoms in the smallest ring with this bond. 0 when there is none. */
function ringAround({ atoms }: Smiles, from: number, to: number): number {
  const steps = new Map([[from, 1]])
  for (const [at, far] of steps)
    for (const next of atoms[at]!.joins)
      if (next !== own && !steps.has(next) && !(at === from && next === to)) steps.set(next, far + 1)
  return steps.get(to) ?? 0
}

/** Double bonds in a row, such as C=C=C=C, each as its atoms. */
function chainsOf({ atoms }: Smiles, joined: readonly Joined[]): number[][] {
  const doubles = atoms.map((): number[] => [])
  for (const { from, to, order } of joined)
    if (order === 2) {
      doubles[from]!.push(to)
      doubles[to]!.push(from)
    }
  const isInside = (at: number) => doubles[at]!.length === 2 && atoms[at]!.joins.length === 2
  return atoms.flatMap((_, end) =>
    (isInside(end) ? [] : doubles[end]!.filter(isInside)).flatMap((next) => {
      const chain = [end, next]
      while (isInside(chain.at(-1)!)) chain.push(doubles[chain.at(-1)!]!.find((each) => each !== chain.at(-2))!)
      return end < chain.at(-1)! ? [chain] : []
    }),
  )
}

/**
 * The library knows nothing about the ends of such a chain, and draws them in its own way. With an odd number of double bonds the ends
 * have sides, as in one double bond. With an even number they have a turn, as in allene, and we cannot draw that.
 */
function checkChain(
  smiles: Smiles,
  molecule: Molecule,
  chain: number[],
  joined: Joined[],
  places: readonly Point[],
  warnings: string[],
) {
  const [from, next, before, to] = [chain[0]!, chain[1]!, chain.at(-2)!, chain.at(-1)!]
  const isSigned = chain.slice(1).some((at, i) => signAt(smiles, at, chain[i]!) || signAt(smiles, chain[i]!, at))
  const called = `the double bonds from ${calledOf(smiles.atoms, from)} to ${calledOf(smiles.atoms, to)}`
  const ranks = ranksOf(molecule)
  // In CC=C=C=N, only a hydrogen that is drawn shows a side.
  const isShapedEnd = (end: number, next: number) =>
    (smiles.atoms[end]!.symbol === 'C' && isShapedAt(smiles, ranks, end, next)) ||
    (chain.length % 2 === 0 && isOnlyHydrogen(smiles, molecule, end))
  const isShaped = isShapedEnd(from, next) && isShapedEnd(to, before)
  const first = joined.find((each) => keyOf(each.from, each.to) === keyOf(from, next))!
  if (!isShaped || chain.length % 2) {
    if (isSigned) warnings.push(`has / or \\ at ${called}, where they change nothing.`)
    if (isShaped) first.chain = 'unknown turn'
    return
  }
  const [one, two] = [signAt(smiles, from, next), signAt(smiles, to, before)]
  if (!one || !two) {
    if (isSigned) warnings.push(`has / or \\ at only one end of ${called}, so the sides are not known.`)
    first.chain = 'unknown sides'
    return
  }
  const known = sidesOf(molecule, places, from, next, to, before) ?? different()
  if ((isGivenAbove(one, from, known.atoms[0]) === isGivenAbove(two, to, known.atoms[1])) !== known.isSame)
    different(`we cannot draw the sides of ${called}`)
  first.chain = known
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
  const capitals = (of: Molecule) =>
    atoms.map(
      (_, at) =>
        ({ [Molecule.cAtomCIPParityRorM]: 'R', [Molecule.cAtomCIPParitySorP]: 'S' })[of.getAtomCIPParity(at)] ?? '',
    )
  const letters = capitals(molecule)
  if (letters.filter(Boolean).length < 3) return letters
  const turned = source.replace(/@@?/g, (turn) => (turn === '@' ? '@@' : '@'))
  const mirror = parse(turned)
  const read = readSmiles(turned)
  if ('mistake' in read) return different()
  checkAtoms(read, mirror)
  return capitals(mirror).map((letter, at) => (letter === letters[at] ? letter.toLowerCase() : letters[at]!))
}

function joinedOf(molecule: Molecule, bond: number, places: readonly Point[]): Joined {
  const [from, to] = [molecule.getBondAtom(0, bond), molecule.getBondAtom(1, bond)]
  const joined: Joined = {
    from,
    to,
    order: molecule.getBondOrder(bond),
    isAromatic: molecule.isAromaticBond(bond),
    place: placeOf(molecule, bond),
    letter: '',
  }
  if (joined.order !== 2 || joined.isAromatic) return joined
  if (molecule.getBondType(bond) === cross) return { ...joined, sides: 'unknown' }
  const ring = molecule.getBondRingSize(bond)
  const parity = molecule.getBondParity(bond)
  if ((parity !== Molecule.cBondParityEor1 && parity !== Molecule.cBondParityZor2) || (ring && ring < 8)) return joined
  const sides = sidesOf(molecule, places, from, to, to, from)
  const letter =
    { [Molecule.cBondCIPParityEorP]: 'E', [Molecule.cBondCIPParityZorM]: 'Z' }[molecule.getBondCIPParity(bond)] ?? ''
  return sides ? { ...joined, letter, sides } : joined
}

/** The sides of the first atom at each end, as the drawing shows them. */
function sidesOf(
  molecule: Molecule,
  places: readonly Point[],
  from: number,
  next: number,
  to: number,
  before: number,
): Sides | undefined {
  const side = sideOf(places, from, to)
  const ends = [besideOf(molecule, from, next), besideOf(molecule, to, before)]
  const [first, second] = ends.map((each) => each[0])
  if (first === undefined || second === undefined) return undefined
  // Under a tenth of a bond, a person cannot see the side. And two parts on one side are not a drawing of a double bond.
  for (const end of ends)
    if (end.some((at) => Math.abs(side(at)) < unit / 10) || (end.length > 1 && side(end[0]!) > 0 === side(end[1]!) > 0))
      different()
  return { atoms: [first, second], isSame: side(first) > 0 === side(second) > 0 }
}

/** The least length of a bond that a person sees between two letters. */
const leastSeen = 3
/** How much of the line between two atoms has ink on it. The short lines of a dashed bond stand across it, so this looks at how far they go. */
function seenOf({ at, ink }: Raw, from: number, to: number): number {
  const [[ax, ay], [bx, by]] = [at[from]!, at[to]!]
  const long = Math.hypot(bx - ax, by - ay) || 1
  const side = sideOf(at, from, to)
  const along = ([x, y]: Point) => ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / long
  // A line can end a little beyond the atom. One that has its middle there is of the next bond.
  const seen = ink
    .filter((points) => points.every((each) => Math.abs(side(each)) < 6))
    .map((points) => points.map(along))
    .filter((all) => {
      const middle = (Math.max(...all) + Math.min(...all)) / 2
      return middle > 0 && middle < long
    })
    .flat()
    .map((each) => Math.min(long, Math.max(0, each)))
  return seen.length ? Math.max(...seen) - Math.min(...seen) : 0
}

/** The number of pairs of bonds that cross. */
function crossingsOf(molecule: Molecule, places: readonly Point[]): number {
  const bonds = Array.from(
    { length: molecule.getAllBonds() },
    (_, bond) => [molecule.getBondAtom(0, bond), molecule.getBondAtom(1, bond)] as const,
  )
  const turn = (a: number, b: number, c: number) =>
    (places[b]![0] - places[a]![0]) * (places[c]![1] - places[a]![1]) -
    (places[b]![1] - places[a]![1]) * (places[c]![0] - places[a]![0])
  let count = 0
  for (const [i, [a, b]] of bonds.entries())
    for (const [c, d] of bonds.slice(0, i)) {
      if (
        a !== c &&
        a !== d &&
        b !== c &&
        b !== d &&
        turn(a, b, c) * turn(a, b, d) < 0 &&
        turn(c, d, a) * turn(c, d, b) < 0
      )
        count++
    }
  return count
}

/** From a point to the nearest place of a line. */
function farFrom([x, y]: Point, [[ax, ay], [bx, by]]: readonly [Point, Point]): number {
  const along = Math.min(
    1,
    Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)),
  )
  return Math.hypot(ax + (bx - ax) * along - x, ay + (by - ay) * along - y)
}

/** Atoms that stand on another atom, or on a bond that is not theirs. There the drawing shows a bond that is not in the molecule. */
function crowdedIn(molecule: Molecule, places: readonly Point[], lettered: ReadonlySet<number>): number[] {
  const bonds = Array.from(
    { length: molecule.getAllBonds() },
    (_, bond) => [molecule.getBondAtom(0, bond), molecule.getBondAtom(1, bond)] as const,
  )
  return places.flatMap(([x, y], at) => {
    if (
      places.some(
        ([ox, oy], other) =>
          other !== at && Math.hypot(x - ox, y - oy) < (lettered.has(at) && lettered.has(other) ? 10 : 5),
      )
    )
      return [at]
    return bonds.some(([a, b]) => {
      if (a === at || b === at) return false
      return farFrom([x, y], [places[a]!, places[b]!]) < (lettered.has(at) ? 6 : 3)
    })
      ? [at]
      : []
  })
}

/** Atoms with letters that stand on the letters of another atom. The sign of a charge is not here, because it goes to a free place later. */
function coveredIn({ texts }: Raw, labels: readonly Label[], room: number): number[] {
  const all = texts.flatMap((each, i) =>
    labels[i]!.what === 'charge' ? [] : [{ atom: labels[i]!.atom, box: boxOf(each) }],
  )
  return all.flatMap(({ atom, box }) =>
    all.some((other) => other.atom !== atom && touches(box, other.box, room)) ? [atom] : [],
  )
}

/** The small rings, each as its atoms. */
function ringsOf(molecule: Molecule, count: number): number[][] {
  const rings = molecule.getRingSet()
  return Array.from({ length: rings.getSize() }, (_, ring) => rings.getRingAtoms(ring)).filter((ring) =>
    ring.every((at) => at < count),
  )
}

// ---- The drawing

type Text = { x: number; y: number; size: number; text: string; name?: string; isCentred?: boolean }
type Raw = {
  at: Point[]
  texts: Text[]
  lines: string[]
  ink: Point[][]
  dots: Point[]
  box: { left: number; top: number; right: number; bottom: number }
}

const short = (value: number) => String(+value.toFixed(2))

/** Reads the SVG of the library, and takes only the numbers and the letters from it. */
function readSvg(svg: string): Raw {
  const [, left = 0, top = 0, width = 0, height = 0] = (
    /viewBox="([\d.-]+) ([\d.-]+) ([\d.-]+) ([\d.-]+)"/.exec(svg) ?? different()
  ).map(Number)
  const raw: Raw = {
    at: [],
    texts: [],
    lines: [],
    ink: [],
    dots: [],
    box: { left, top, right: left + width, bottom: top + height },
  }
  for (const [, name = '', written = '', text = ''] of svg.matchAll(/<(\w+)([^>]*)>([^<]*)/g)) {
    const of = (each: string) => new RegExp(` ${each}="([^"]*)"`).exec(written)?.[1] ?? different()
    const number = (each: string) => {
      const value = Number(of(each))
      return Number.isFinite(value) ? value : different()
    }
    if (name === 'svg' || name === 'style') continue
    if (written.includes('class="event"')) {
      const place = / id="x:Atom:(\d+)"/.exec(written)?.[1]
      if (place) raw.at[Number(place)] = [number('cx'), number('cy')]
    } else if (name === 'text') raw.texts.push({ x: number('x'), y: number('y'), size: number('font-size'), text })
    else if (name === 'line') {
      const [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map(number) as [number, number, number, number]
      raw.lines.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`)
      raw.ink.push([
        [x1, y1],
        [x2, y2],
      ])
    } else if (name === 'polygon') {
      const points = of('points')
        .trim()
        .split(' ')
        .map((each) => each.split(',').map(Number) as Point)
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
function checkLetters(
  { atoms }: Smiles,
  molecule: Molecule,
  { texts, dots }: Raw,
): { labels: Label[]; dots: number[] } {
  const labels: Label[] = []
  const expected: string[] = []
  const add = (atom: number, what: Label['what'], text: string) => {
    labels.push({ atom, what })
    expected.push(text)
  }
  const alone = atoms.map(({ symbol, mass, charge, hydrogens, joins }, at) => {
    const isDrawn = molecule.getAllConnAtoms(at) > 0
    const radical = molecule.getAtomRadical(at)
    const drawn = Array.from({ length: molecule.getAllConnAtoms(at) }, (_, i) => molecule.getConnAtom(at, i)).filter(
      (each) => each >= atoms.length,
    ).length
    const left = hydrogens - drawn
    if (symbol !== 'C' || mass || charge || (radical && left) || !isDrawn) {
      add(at, 'symbol', symbol)
      if (charge) add(at, 'charge', `${Math.abs(charge) > 1 ? Math.abs(charge) : ''}${charge > 0 ? '+' : '-'}`)
      if (mass) add(at, 'mass', String(mass))
      if (left > 1) add(at, 'count', String(left))
      if (left) add(at, 'hydrogen', 'H')
    }
    // The library has a number for one and for two dots. A third state shows a line, and then the letters are not the same.
    const count =
      radical === Molecule.cAtomRadicalStateD
        ? 1
        : radical === Molecule.cAtomRadicalStateT
          ? 2
          : radical
            ? different()
            : 0
    const isAllene =
      symbol === 'C' &&
      !mass &&
      !charge &&
      !radical &&
      joins.length === 2 &&
      [0, 1].every((i) => molecule.getConnBondOrder(at, i) === 2)
    return { count, isAllene }
  })
  for (let at = atoms.length; at < molecule.getAllAtoms(); at++) add(at, 'hydrogen', 'H')
  if (texts.length !== expected.length || texts.some(({ text }, at) => text !== expected[at])) different()
  if (dots.length !== alone.reduce((sum, { count, isAllene }) => sum + count + Number(isAllene), 0)) different()
  return { labels, dots: alone.map(({ count }) => count) }
}

type Box = { left: number; top: number; right: number; bottom: number }
/** The widths of letters in Arial, for a size of 1. All others are 0.56. */
const widths = [
  [/[CHNRDKU]/, 0.72],
  [/[OGQ]/, 0.78],
  [/[ABEPSVXY]/, 0.67],
  [/[FTZ]/, 0.61],
  [/[Mm]/, 0.83],
  [/W/, 0.94],
  [/[Iiltf]/, 0.28],
  [/[()r]/, 0.33],
  [/[+\u2212]/, 0.58],
] as const
const widthOf = (text: string) =>
  [...text].reduce((sum, each) => sum + (widths.find(([letter]) => letter.test(each))?.[1] ?? 0.56), 0)
const boxOf = ({ x, y, size, text, isCentred }: Text): Box => {
  const width = widthOf(text) * size
  const left = isCentred ? x - width / 2 : x
  // A plus and a minus are lower than a letter.
  return {
    left,
    right: left + width,
    top: y - (/^[+\u2212]$/.test(text) ? 0.56 : 0.73) * size,
    bottom: y - (text === '+' ? 0.08 : text === minus ? 0.25 : 0) * size,
  }
}
const touches = (a: Box, b: Box, room = 0.4) =>
  a.left < b.right + room && b.left < a.right + room && a.top < b.bottom + room && b.top < a.bottom + room

/** The space between a box and the nearest of some others. */
const nearest = (box: Box, others: readonly Box[]) =>
  others.reduce(
    (least, each) =>
      Math.min(
        least,
        Math.hypot(
          Math.max(0, box.left - each.right, each.left - box.right),
          Math.max(0, box.top - each.bottom, each.top - box.bottom),
        ),
      ),
    Infinity,
  )
/** How much of the ink and of the letters a box covers. `room` is half a line, and a little. */
function coverOf(
  box: Box,
  ink: readonly Point[][],
  letters: readonly Box[],
  dots: readonly Point[],
  room = 1.3,
): number {
  let cover = letters.filter((each) => touches(box, each)).length * 10
  const isIn = (x: number, y: number) =>
    x > box.left - room && x < box.right + room && y > box.top - room && y < box.bottom + room
  for (const points of ink)
    for (const [i, [x, y]] of points.entries()) {
      const [fromX, fromY] = points[i - 1] ?? [x, y]
      if (
        Math.max(x, fromX) < box.left - room ||
        Math.min(x, fromX) > box.right + room ||
        Math.max(y, fromY) < box.top - room ||
        Math.min(y, fromY) > box.bottom + room
      )
        continue
      const steps = Math.ceil(Math.hypot(x - fromX, y - fromY)) || 1
      for (let step = 0; step <= steps; step++)
        if (isIn(fromX + ((x - fromX) * step) / steps, fromY + ((y - fromY) * step) / steps)) cover++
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
  const parts = [
    ...lines,
    ...all.filter(
      (dot) =>
        isDot(dot) && !lines.some((line) => line.some(([x, y]) => Math.hypot(x - dot[0][0], y - dot[0][1]) < 0.1)),
    ),
  ]
  /** The pieces of the contours, all in one direction. `points` are only for the area. */
  const pieces: { from: Point; to: Point; line: string; points: Point[] }[] = []
  for (const [i, [a, b]] of parts.entries()) {
    const near = parts.flatMap((part, at) =>
      at !== i &&
      [0, 1].every(
        (axis) =>
          Math.min(part[0][axis]!, part[1][axis]!) - Math.max(a[axis]!, b[axis]!) < 2 * radius + 1 &&
          Math.min(a[axis]!, b[axis]!) - Math.max(part[0][axis]!, part[1][axis]!) < 2 * radius + 1,
      )
        ? [{ part, isBefore: at < i }]
        : [],
    )
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0])
    const around = (from: Point, turn: number): Point => [
      from[0] + Math.cos(angle + turn) * radius,
      from[1] + Math.sin(angle + turn) * radius,
    ]
    const side =
      (from: Point, to: Point) =>
      (t: number): Point => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]
    const half = Math.PI / 2
    // Where two ends are the same circle, only the first part draws it.
    const isOut = (point: Point) =>
      near.every(({ part, isBefore }) => farFrom(point, part) > radius + (isBefore ? 0.02 : -0.02))
    for (const [at, steps, isRound] of [
      [side(around(a, half), around(b, half)), 60, false],
      [(t: number) => around(b, half - t * Math.PI), 24, true],
      [side(around(b, -half), around(a, -half)), 60, false],
      [(t: number) => around(a, -half - t * Math.PI), 24, true],
    ] as const) {
      /** The place between two steps where it goes into another part. */
      const edge = (out: number, inside: number) => {
        for (let i = 0; i < 6; i++) {
          const middle = (out + inside) / 2
          if (isOut(at(middle))) out = middle
          else inside = middle
        }
        return out
      }
      let run: Point[] = []
      const end = () => {
        const [from, to] = [run[0], run.at(-1)]
        if (from && to && run.length > 1)
          pieces.push({ from, to, line: `${isRound ? `A${radius} ${radius} 0 0 0 ` : 'L'}${write(to)}`, points: run })
        run = []
      }
      for (let step = 0; step <= steps; step++) {
        const [t, before] = [step / steps, (step - 1) / steps]
        if (isOut(at(t))) {
          if (!run.length && step) run.push(at(edge(t, before)))
          run.push(at(t))
        } else if (run.length) {
          run.push(at(edge(before, t)))
          end()
        }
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
      for (const [at, { from }] of pieces.entries())
        if (far(to, from) < least) {
          next = at
          least = far(to, from)
        }
      if (next < 0) break
      contour.push(...pieces.splice(next, 1))
    }
    // A contour inside the band goes the other way round, so its area has the other sign.
    const points = contour.flatMap((each) => each.points)
    const area = points.reduce((sum, [x, y], at) => {
      const [nextX, nextY] = points[(at + 1) % points.length]!
      return sum + x * nextY - nextX * y
    }, 0)
    if (area > 0) continue
    if (ring.at(-1)!.length > 9000) ring.push('')
    ring[ring.length - 1] += `M${write(first.from)}${contour.map(({ line }) => line).join('')}Z`
  }
  return ring
}

function svgOf(
  raw: Raw,
  labels: Label[],
  molecule: Molecule,
  shown: Shown[],
  joined: Joined[],
  marked: Set<number>,
  colors: boolean,
  count: number,
): string {
  const { at, ink, dots } = raw
  // The library writes a hyphen, which is too short for a charge.
  const texts = raw.texts.map((each, i): Text => {
    const { atom, what } = labels[i]!
    return {
      ...each,
      text: what === 'charge' ? each.text.replace('-', minus) : each.text,
      ...(colors && what === 'symbol' && molecule.getAtomLabel(atom) !== 'C' && { name: `ubc-mol-${each.text}` }),
    }
  })
  const boxes = texts.map(boxOf)
  /** The first place that covers nothing, or the one that covers least. */
  const best = (all: Text[], others: Box[], room?: number, isBad = (_: Box) => false) => {
    let found = all[0]!
    // Only what is near one of the places. A large drawing has some hundred lines, and there can be some thousand places.
    const [left, right] = [Math.min(...all.map(({ x }) => x)) - 50, Math.max(...all.map(({ x }) => x)) + 50]
    const [top, bottom] = [Math.min(...all.map(({ y }) => y)) - 50, Math.max(...all.map(({ y }) => y)) + 50]
    const near = ink.filter(
      (points) =>
        points.some(([x]) => x > left) &&
        points.some(([x]) => x < right) &&
        points.some(([, y]) => y > top) &&
        points.some(([, y]) => y < bottom),
    )
    const letters = others.filter(
      (each) => each.right > left && each.left < right && each.bottom > top && each.top < bottom,
    )
    let least = Infinity
    for (const each of all) {
      let cover = coverOf(boxOf(each), near, letters, dots, room)
      if (cover < least && isBad(boxOf(each))) cover += 3
      if (cover < least) {
        found = each
        least = cover
      }
      if (!cover) break
    }
    return found
  }
  // A plus on a line looks like another sign, and nobody sees a minus there. Beside another atom, it is the charge of that one. So the
  // sign goes to a place that is clear and near its own atom, on any side. It stays at the top right when it can.
  const isLettered = new Set(labels.map(({ atom }) => atom))
  const points = at.flatMap(([x, y], atom) => (isLettered.has(atom) ? [] : [{ left: x, right: x, top: y, bottom: y }]))
  for (const [i, { what, atom }] of labels.entries())
    if (what === 'charge') {
      const text = texts[i]!
      const mine = boxes.filter((_, other) => labels[other]!.atom === atom && other !== i)
      // A sign goes less than 60 from here, so what is farther does not count.
      const others = [...boxes.filter((_, other) => labels[other]!.atom !== atom), ...points].filter(
        (each) => nearest(boxes[i]!, [each]) < 60,
      )
      const places: { text: Text; cost: number }[] = []
      for (let right = -26; right <= 26; right++)
        for (let lower = -20; lower <= 20; lower++) {
          const moved = { ...text, x: text.x + right - 8, y: text.y + lower }
          const gap = nearest(boxOf(moved), mine)
          if (gap < 9 && gap + 2 < nearest(boxOf(moved), others))
            places.push({ text: moved, cost: gap + Math.hypot(right - 8, lower) / 4 })
        }
      places.sort((a, b) => a.cost - b.cost)
      texts[i] = best(
        [...places.map((each) => each.text), text],
        boxes.filter((_, other) => other !== i),
        2,
      )
      boxes[i] = boxOf(texts[i]!)
    }

  const around = at.map((): number[] => [])
  for (let bond = 0; bond < molecule.getAllBonds(); bond++) {
    const [a, b] = [molecule.getBondAtom(0, bond), molecule.getBondAtom(1, bond)]
    around[a]!.push(b)
    around[b]!.push(a)
  }

  // The band goes along the bonds between marked atoms, and to their hydrogens.
  let band = ''
  const reach: Point[] = []
  const parts: (readonly [Point, Point])[] = []
  if (marked.size) {
    const go = (points: Point[]) => {
      band += points.map((each, i) => `${i ? 'L' : 'M'}${each.map(short).join(' ')}`).join('')
      reach.push(...points)
      parts.push([points[0]!, points[1]!])
    }
    for (const { from, to } of joined) if (marked.has(from) && marked.has(to)) go([at[from]!, at[to]!])
    for (const each of marked) {
      const [x, y] = at[each]!
      go([
        [x, y],
        [x + 0.01, y],
      ])
      for (const other of around[each]!) if (other >= count) go([[x, y], at[other]!])
    }
    for (const [i, { atom, what }] of labels.entries())
      if ((what === 'hydrogen' || what === 'count') && marked.has(atom)) {
        const { left, right, top, bottom } = boxes[i]!
        go([at[atom]!, [(left + right) / 2, (top + bottom) / 2]])
      }
  }
  const wide = 25
  /** Whether the line around the band goes through a box: a part of the box is inside the band, and a part is outside. */
  const isOnRing = ({ left, top, right, bottom }: Box) => {
    const near = parts.filter((part) => farFrom([(left + right) / 2, (top + bottom) / 2], part) < wide)
    if (!near.length) return false
    const far = [left, (left + right) / 2, right].flatMap((x) =>
      [top, (top + bottom) / 2, bottom].map((y) => Math.min(...near.map((part) => farFrom([x, y], part)))),
    )
    return Math.min(...far) < wide / 2 + 1 && Math.max(...far) > wide / 2 - 2.5
  }

  const letters: Text[] = []
  // What can have a letter: an atom, or the middle of a double bond.
  const middleOf = ({ from, to }: Joined): Point => [(at[from]![0] + at[to]![0]) / 2, (at[from]![1] + at[to]![1]) / 2]
  const owners = [
    ...shown.flatMap(({ letter }, atom) => (letter ? [at[atom]!] : [])),
    ...joined.filter(({ letter }) => letter).map(middleOf),
  ]
  /** The good directions first, then all others. A letter is nearer to its own place than to any other that has one. */
  const write = (text: string, from: Point, angles: number[]) => {
    const far = ([x, y]: Point, [ox, oy]: Point) => Math.hypot(x - ox, y - oy)
    const round = Array.from({ length: 24 }, (_, i) => (i * Math.PI) / 12)
    const places = [[12, 14, 16], angles, [12, 14, 16, 18, 20, 22], round].reduce<Point[]>(
      (all, each, i, lists) =>
        i % 2 ? [...all, ...lists[i - 1]!.flatMap((long) => each.map((angle) => step(from, angle, long)))] : all,
      [],
    )
    const own = places.filter((place) =>
      owners.every((other) => other === from || far(other, from) < 0.1 || far(place, from) + 4 < far(place, other)),
    )
    const letter = best(
      (own.length ? own : places).map(([x, y]) => ({ x, y: y + 4, size: 11, text, isCentred: true })),
      boxes,
      undefined,
      isOnRing,
    )
    letters.push(letter)
    boxes.push(boxOf(letter))
  }
  const step = (from: Point, angle: number, far: number): Point => [
    from[0] + Math.cos(angle) * far,
    from[1] + Math.sin(angle) * far,
  ]
  for (const [atom, { letter }] of shown.entries())
    if (letter) {
      const angles = around[atom]!.map((other) =>
        Math.atan2(at[other]![1] - at[atom]![1], at[other]![0] - at[atom]![0]),
      ).sort((a, b) => a - b)
      // The middle of each gap between bonds, the widest first.
      const gaps = angles
        .map((angle, i) => {
          const next = angles[i + 1] ?? angles[0]! + 2 * Math.PI
          return { wide: next - angle, middle: (angle + next) / 2 }
        })
        .sort((a, b) => b.wide - a.wide)
      write(
        `(${letter})`,
        at[atom]!,
        gaps.flatMap(({ wide, middle }) => [0, 0.15, -0.15].map((turn) => middle + turn * wide)),
      )
    }
  for (const bond of joined)
    if (bond.letter) {
      const angle = Math.atan2(at[bond.to]![1] - at[bond.from]![1], at[bond.to]![0] - at[bond.from]![0]) + Math.PI / 2
      write(`(${bond.letter})`, middleOf(bond), [angle, angle + Math.PI])
    }

  const { box } = raw
  const all: Box[] = [
    box,
    ...boxes.map(({ left, top, right, bottom }) => ({
      left: left - 3,
      top: top - 3,
      right: right + 3,
      bottom: bottom + 3,
    })),
    ...reach.map(([x, y]) => ({
      left: x - wide / 2 - 1,
      right: x + wide / 2 + 1,
      top: y - wide / 2 - 1,
      bottom: y + wide / 2 + 1,
    })),
  ]
  const left = Math.floor(Math.min(...all.map((each) => each.left)))
  const top = Math.floor(Math.min(...all.map((each) => each.top)))
  const width = Math.ceil(Math.max(...all.map((each) => each.right))) - left
  const height = Math.ceil(Math.max(...all.map((each) => each.bottom))) - top

  const textOf = ({ x, y, size, text, name, isCentred }: Text) =>
    `<text${name ? ` class="${name}"` : ''} x="${short(x)}" y="${short(y)}"${isCentred ? ' text-anchor="middle"' : ''} font-size="${size}">${text}</text>`
  const path = (name: string, wide: number) =>
    `<path class="${name}" d="${band}" fill="none" stroke-width="${wide}" stroke-linecap="round" stroke-linejoin="round"/>`
  const size = width / unit
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" class="ubc-mol-pic${size > 14 ? ' ubc-mol-wide' : ''}${size > 28 ? ' ubc-mol-very-wide' : ''}" viewBox="${left} ${top} ${width} ${height}" width="${short(size)}em" height="${short(height / unit)}em">` +
    // The styles show the ring or the two others. The ring has nothing inside it, for a ground that the styles do not know.
    (band &&
      ringOf(parts, (wide - 1.5) / 2)
        .map(
          (d) =>
            `<path class="ubc-mol-ring" d="${d}" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`,
        )
        .join('') +
        path('ubc-mol-edge', wide) +
        path('ubc-mol-mark', wide - 3)) +
    (raw.lines.length ? `<g class="ubc-mol-lines">${raw.lines.join('')}</g>` : '') +
    (texts.length + letters.length
      ? `<g class="ubc-mol-letters">${[...texts, ...letters.map((each) => ({ ...each, name: 'ubc-mol-stereo' }))].map(textOf).join('')}</g>`
      : '') +
    '</svg>'
  )
}
