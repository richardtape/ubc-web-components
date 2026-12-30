// A strict reader of SMILES. The library that draws takes some wrong sources in silence, such as `CC(=O`, and a wrong drawing that looks
// right is the worst that can happen. So this reads the source first, on its own, and says in our words what is wrong. The files of molecule/ then
// compare each atom, bond, hydrogen and shape of the library with what this found.

export type Atom = {
  symbol: string
  isAromatic: boolean
  /** The number before the element, as in [13C]. 0 when there is none. */
  mass: number
  charge: number
  /** With those that the source writes as [H]. */
  hydrogens: number
  /** Which way the others turn around it, seen from the first of `joins`. */
  turn: '' | '@' | '@@'
  /** The atoms around it, in the order of the source. `own` is a hydrogen of its own, or a pair of electrons. */
  joins: number[]
  isBracket: boolean
}
/** `order` is 0 when the source has no sign between two small letters. `side` says where `to` is, seen from `from`: `/` is above. */
export type Bond = { from: number; to: number; order: number; side: '' | '/' | '\\' }
/** `keep` has the place of each atom of the source, and those that are a hydrogen of another atom are not in it. */
export type Smiles = { atoms: Atom[]; bonds: Bond[]; rings: number; keep: number[]; written: number }

export const own = -1
export const mostAtoms = 150

/** Each element with its name, in the order of its number. */
export const elements: ReadonlyMap<string, string> = new Map(
  `H hydrogen He helium Li lithium Be beryllium B boron C carbon N nitrogen O oxygen
  F fluorine Ne neon Na sodium Mg magnesium Al aluminum Si silicon P phosphorus S sulfur Cl chlorine Ar argon K potassium Ca calcium
  Sc scandium Ti titanium V vanadium Cr chromium Mn manganese Fe iron Co cobalt Ni nickel Cu copper Zn zinc Ga gallium Ge germanium
  As arsenic Se selenium Br bromine Kr krypton Rb rubidium Sr strontium Y yttrium Zr zirconium Nb niobium Mo molybdenum Tc technetium
  Ru ruthenium Rh rhodium Pd palladium Ag silver Cd cadmium In indium Sn tin Sb antimony Te tellurium I iodine Xe xenon Cs cesium
  Ba barium La lanthanum Ce cerium Pr praseodymium Nd neodymium Pm promethium Sm samarium Eu europium Gd gadolinium Tb terbium
  Dy dysprosium Ho holmium Er erbium Tm thulium Yb ytterbium Lu lutetium Hf hafnium Ta tantalum W tungsten Re rhenium Os osmium
  Ir iridium Pt platinum Au gold Hg mercury Tl thallium Pb lead Bi bismuth Po polonium At astatine Rn radon Fr francium Ra radium
  Ac actinium Th thorium Pa protactinium U uranium Np neptunium Pu plutonium Am americium Cm curium Bk berkelium Cf californium
  Es einsteinium Fm fermium Md mendelevium No nobelium Lr lawrencium Rf rutherfordium Db dubnium Sg seaborgium Bh bohrium
  Hs hassium Mt meitnerium Ds darmstadtium Rg roentgenium Cn copernicium Nh nihonium Fl flerovium Mc moscovium Lv livermorium
  Ts tennessine Og oganesson`
    .match(/[A-Z][a-z]? [a-z]+/g)!
    .map((each) => each.split(' ') as [string, string]),
)
const numbers = new Map([...elements.keys()].map((symbol, at) => [symbol, at + 1]))
/** As the library sees it. */
export const isMetal = (symbol: string): boolean => {
  const at = numbers.get(symbol)!
  return [
    [3, 4],
    [11, 13],
    [19, 31],
    [37, 51],
    [55, 84],
    [87, 112],
  ].some(([from, to]) => at >= from! && at <= to!)
}

/** The bonds that an atom without a bracket fills with hydrogens. Above the last one it has none, and too many bonds. */
const usual: Record<string, number[]> = {
  B: [3],
  C: [4],
  N: [3],
  O: [2],
  P: [3, 5],
  S: [2, 4, 6],
  F: [1],
  Cl: [1],
  Br: [1],
  I: [1],
}
const orders: Record<string, number> = { '-': 1, '/': 1, '\\': 1, '=': 2, '#': 3, $: 4, ':': 0 }
/** The number, the element, the turn, the hydrogens, the charge, and the number of a map, which says nothing about the molecule. */
const bracket = /^(\d{1,3})?([A-Z][a-z]?|[bcnops]|se|as|te)(@@?)?(?:(H)(\d)?)?(\++|-+|[+-]\d)?(?::\d{1,4})?$/

class Wrong {
  mistake: string
  constructor(mistake: string) {
    this.mistake = mistake
  }
}
const wrong = (mistake: string): never => {
  throw new Wrong(mistake)
}

/** The name of an atom, with its number in the list. */
export const calledOf = (atoms: readonly { symbol: string }[], at: number): string =>
  `${elements.get(atoms[at]!.symbol)} ${at + 1}`

export function readSmiles(source: string): Smiles | { mistake: string } {
  try {
    return read(source)
  } catch (error) {
    if (error instanceof Wrong) return { mistake: error.mistake }
    throw error
  }
}

function read(source: string): Smiles {
  if (/\s/.test(source)) wrong('it has a space, and SMILES has none')
  if (source.replace(/\[[^\]]*\]/g, '').includes('>')) wrong('it is a reaction, and we draw only molecules')
  const atoms: Atom[] = []
  const bonds: Bond[] = []
  /** The atom before each open branch, and the number of atoms then. */
  const branches: { from: number; atoms: number }[] = []
  /** `place` is where the other end goes in the `joins` of the atom that opened it. */
  const rings = new Map<number, { from: number; sign: string; place: number }>()
  let before = -1
  let sign = ''
  let at = 0

  const add = (atom: Omit<Atom, 'joins'>) => {
    const next = atoms.length
    if (next >= mostAtoms) wrong(`it has more than ${mostAtoms} atoms`)
    atoms.push({ ...atom, joins: [] })
    if (before >= 0) join(before, next, sign)
    else if (sign) wrong('a bond has nothing before it')
    // A hydrogen of its own comes after the atom before it. So does the pair of electrons of a sulfur.
    if (atom.turn) atoms[next]!.joins.push(own)
    before = next
    sign = ''
  }
  const join = (from: number, to: number, sign: string, place = -1) => {
    const isBetweenSmall = atoms[from]!.isAromatic && atoms[to]!.isAromatic
    if (sign === ':' && !isBetweenSmall) wrong('a ":" can only stand between two small letters')
    bonds.push({
      from,
      to,
      order: sign ? orders[sign]! : isBetweenSmall ? 0 : 1,
      side: sign === '/' || sign === '\\' ? sign : '',
    })
    if (place < 0) atoms[from]!.joins.push(to)
    else atoms[from]!.joins[place] = to
    atoms[to]!.joins.push(from)
  }
  const ring = (number: number) => {
    if (before < 0) wrong('a ring number has no atom before it')
    const open = rings.get(number)
    if (!open) {
      rings.set(number, { from: before, sign, place: atoms[before]!.joins.push(NaN) - 1 })
      sign = ''
      return
    }
    rings.delete(number)
    if (open.from === before) wrong(`a ring joins an atom to itself: ${number}`)
    if (bonds.some(({ from, to }) => (from === open.from && to === before) || (to === open.from && from === before)))
      wrong(`a ring joins two atoms that are already joined: ${number}`)
    // The sign of this end looks from here to the first end, so its side is the other way round.
    const here = sign === '/' ? '\\' : sign === '\\' ? '/' : sign
    const isSame =
      !open.sign ||
      !here ||
      open.sign === here ||
      (/[-/\\]/.test(open.sign) && /[-/\\]/.test(here) && (open.sign === '-' || here === '-'))
    if (!isSame) wrong(`the two ends of a ring have different bonds: ${number}`)
    join(open.from, before, /[/\\]/.test(here) ? here : open.sign || here, open.place)
    sign = ''
  }

  while (at < source.length) {
    const each = source[at]!
    if (each === '[') {
      const end = source.indexOf(']', at)
      if (end < 0) wrong('a bracket is not closed')
      const inside = source.slice(at + 1, end)
      if (!inside) wrong('a bracket is empty')
      const pattern = /[*!~&,;?$]|#\d*/.exec(inside)?.[0]
      if (pattern) wrong(`it is a pattern for a search, and not a molecule: ${pattern}`)
      const [, mass = '', letters = '', turn = '', hydrogen = '', count = '1', charge = ''] =
        bracket.exec(inside) ?? wrong(`it has a bracket that we cannot read: [${inside}]`)
      const symbol = letters[0]!.toUpperCase() + letters.slice(1)
      if (!elements.has(symbol)) wrong(`it has a bracket that we cannot read: [${inside}]`)
      const size = /\d/.test(charge) ? Number(charge.slice(1)) : charge.length
      add({
        symbol,
        isAromatic: letters !== symbol,
        isBracket: true,
        mass: Number(mass),
        turn: turn as Atom['turn'],
        hydrogens: hydrogen ? Number(count) : 0,
        charge: charge.startsWith('-') ? 0 - size : size,
      })
      at = end + 1
      continue
    }
    const [atom] = /^(?:Cl|Br|[BCNOPSFI]|[bcnops])/.exec(source.slice(at, at + 2)) ?? []
    if (atom) {
      const symbol = atom[0]!.toUpperCase() + atom.slice(1)
      add({ symbol, isAromatic: atom !== symbol, isBracket: false, mass: 0, turn: '', hydrogens: 0, charge: 0 })
      at += atom.length
      continue
    }
    at++
    if (each in orders) {
      if (sign) wrong('a bond has nothing after it')
      if (before < 0) wrong('a bond has nothing before it')
      sign = each
    } else if (/\d/.test(each)) ring(Number(each))
    else if (each === '%') {
      const [number] = /^\d\d/.exec(source.slice(at)) ?? wrong('a % needs two digits after it, as in %10')
      ring(Number(number))
      at += 2
    } else if (each === '(') {
      if (sign) wrong('a bond has nothing after it')
      if (before < 0) wrong('a branch has no atom before it')
      branches.push({ from: before, atoms: atoms.length })
    } else if (each === ')') {
      if (sign) wrong('a bond has nothing after it')
      const branch = branches.pop() ?? wrong('a branch ends that did not start')
      if (branch.atoms === atoms.length) wrong('a branch is empty')
      if (before < 0) wrong('a dot has nothing after it')
      before = branch.from
    } else if (each === '.') {
      if (sign) wrong('a bond has nothing after it')
      if (before < 0) wrong('a dot has nothing before it')
      before = -1
    } else if (each === ']') wrong('a bracket ends that did not start')
    else if (/[~*!?&,;]/.test(each)) wrong(`it is a pattern for a search, and not a molecule: ${each}`)
    else if (elements.has(source.slice(at - 1, at + 1)))
      wrong(`this element needs square brackets, as in [${source.slice(at - 1, at + 1)}]`)
    else if (elements.has(source.slice(at - 2, at)))
      wrong(`this element needs square brackets, as in [${source.slice(at - 2, at)}]`)
    else if (elements.has(each)) wrong(`this element needs square brackets, as in [${each}]`)
    else
      wrong(
        /\p{L}/u.test(each)
          ? `it has a letter that is not an element: ${each}`
          : `it has a sign that SMILES does not have: ${String.fromCodePoint(source.codePointAt(at - 1)!)}`,
      )
  }
  if (sign) wrong('a bond has nothing after it')
  if (branches.length) wrong('a branch is not closed')
  if (rings.size) wrong(`a ring is not closed: ${[...rings.keys()][0]}`)
  if (before < 0) wrong('a dot has nothing after it')

  checkRings(atoms, bonds)
  checkSmallLetters(atoms, bonds)
  for (const { from, to, order } of bonds)
    for (const [at, other] of [
      [from, to],
      [to, from],
    ] as const) {
      const { symbol, isAromatic, charge } = atoms[at]!
      if (order === 2 && symbol === 'N' && isAromatic && !charge && !atoms[other]!.isAromatic)
        wrong(`${calledOf(atoms, at)} has a double bond out of its ring. Write charges, as in [O-][n+]1ccccc1`)
    }
  for (const [each, atom] of atoms.entries())
    if (!atom.isBracket)
      atom.hydrogens = freeOf(
        atom,
        bonds.filter(({ from, to }) => from === each || to === each),
      )
  const smiles = fold(atoms, bonds)
  for (const [each, atom] of smiles.atoms.entries()) if (atom.turn) checkTurn(smiles.atoms, each, atom)
  checkSides(smiles.bonds)
  return smiles
}

/** The hydrogens of an atom without a bracket. */
function freeOf({ symbol, isAromatic }: Atom, around: Bond[]): number {
  const sum = around.reduce((all, { order }) => all + (order || 1), 0)
  if (isAromatic) return symbol === 'C' ? Math.max(0, 3 - sum) : 0
  const most = usual[symbol]!.find((each) => each >= sum)
  return most === undefined ? 0 : most - sum
}

/** The library looks at each way through the rings, again and again. In a net where each atom joins many others, a source of 190 characters
 * takes it many seconds, and nobody can stop it. So this counts the ways that are 6 bonds long. C60 has 5,160, and no other molecule that
 * we know has 2,000. From about 12,500, a drawing takes more than a quarter of a second. */
const mostWays = 10_000
/** Many short bridges between two atoms make no way that is 6 bonds long, and the library needs seconds for them too. */
const mostJoins = 8
function checkRings(atoms: Atom[], bonds: Bond[]) {
  for (const [at, { joins }] of atoms.entries()) {
    const count = joins.filter((each) => each !== own).length
    if (count > mostJoins) wrong(`${calledOf(atoms, at)} joins ${count} other atoms, and we draw at most ${mostJoins}`)
  }
  const around = atoms.map(() => new Set<number>())
  for (const { from, to } of bonds) {
    around[from]!.add(to)
    around[to]!.add(from)
  }
  const gone = trim(around)
  const isOn = atoms.map(() => false)
  let ways = 0
  const go = (at: number, far: number) => {
    if (far === 6) {
      if (++ways > mostWays) wrong('it has too many rings that share their atoms')
      return
    }
    isOn[at] = true
    for (const next of around[at]!) if (!isOn[next]) go(next, far + 1)
    isOn[at] = false
  }
  for (const at of atoms.keys()) if (!gone.has(at)) go(at, 0)
}

/** Atoms at an end of a chain go away, again and again. What stays is a ring, or stands between rings. It gives those that went. */
function trim(around: Set<number>[]): Set<number> {
  const ends = around.flatMap((each, at) => (each.size < 2 ? [at] : []))
  const gone = new Set(ends)
  for (let end = ends.pop(); end !== undefined; end = ends.pop())
    for (const other of around[end]!) {
      around[other]!.delete(end)
      if (around[other]!.size < 2 && !gone.has(other)) {
        gone.add(other)
        ends.push(other)
      }
    }
  return gone
}

/** A small letter outside a ring has no meaning. The library makes a double bond of `cc`. */
function checkSmallLetters(atoms: Atom[], bonds: Bond[]) {
  const around = atoms.map(() => new Set<number>())
  for (const { from, to } of bonds)
    if (atoms[from]!.isAromatic && atoms[to]!.isAromatic) {
      around[from]!.add(to)
      around[to]!.add(from)
    }
  for (const each of trim(around))
    if (atoms[each]!.isAromatic)
      wrong(`a small letter is only for an atom in an aromatic ring: ${atoms[each]!.symbol.toLowerCase()}`)
}

/** Makes each plain [H] a hydrogen of the atom that it is on, so [H]O[H] is water with one atom in the list. */
function fold(atoms: Atom[], bonds: Bond[]): Smiles {
  const isPlain = atoms.map(({ symbol, mass, charge, hydrogens, joins }) => {
    const other = joins.length === 1 ? atoms[joins[0]!]! : undefined
    return (
      symbol === 'H' &&
      !mass &&
      !charge &&
      !hydrogens &&
      !!other &&
      !(other.symbol === 'H' && !other.mass && !other.charge && other.joins.length === 1) &&
      (other.symbol === 'Al' || !isMetal(other.symbol))
    ) // the library draws an [H] on a metal as an atom of its own
  })
  for (const { from, to, order } of bonds) if (order !== 1) isPlain[from] = isPlain[to] = false
  // The library does not read a side that is written on such a hydrogen, and draws a bond with sides that nobody knows.
  for (const [at, { side, from, to }] of bonds.entries())
    if (side && (isPlain[from] || isPlain[to])) {
      const end = isPlain[from] ? to : from
      const others = bonds.filter(
        (each, other) =>
          other !== at && (each.from === end || each.to === end) && !isPlain[each.from] && !isPlain[each.to],
      )
      if (others.some(({ order }) => order === 2) && !others.some((each) => each.side))
        wrong('a / or \\ stands beside [H]. Write it beside another atom of the double bond')
    }
  const keep = atoms.flatMap((_, at) => (isPlain[at] ? [] : [at]))
  const place = new Map(keep.map((old, now) => [old, now]))
  return {
    keep,
    written: atoms.length,
    rings: bonds.length - atoms.length + partsOf(atoms).length,
    atoms: keep.map((old) => {
      const atom = atoms[old]!
      const folded = atom.joins.filter((each) => isPlain[each]).length
      const joins = atom.joins.map((each) => place.get(each) ?? own)
      // The place for a hydrogen of its own is empty when four others stand around it.
      if (atom.turn && joins.length > 4) joins.splice(atom.joins.indexOf(own), 1)
      return { ...atom, hydrogens: atom.hydrogens + folded, joins }
    }),
    bonds: bonds
      .filter(({ from, to }) => !isPlain[from] && !isPlain[to])
      .map((bond) => ({ ...bond, from: place.get(bond.from)!, to: place.get(bond.to)! })),
  }
}

/** The atoms of each part, in the order of the source. */
export function partsOf(atoms: readonly Atom[]): number[][] {
  const seen = new Set<number>()
  return atoms.flatMap((_, first) => {
    if (seen.has(first)) return []
    const part = [first]
    seen.add(first)
    for (const each of part)
      for (const next of atoms[each]!.joins)
        if (next !== own && !seen.has(next)) {
          seen.add(next)
          part.push(next)
        }
    return [part.sort((a, b) => a - b)]
  })
}

/** These can turn with a pair of electrons in the place of a fourth atom. */
const hasPair = /^(?:N|P|S|As|Se|Sb|Te)$/
function checkTurn(atoms: Atom[], at: number, { symbol, hydrogens, joins }: Atom) {
  const isGood =
    joins.length === 4 && (!joins.includes(own) || hydrogens === 1 || (hydrogens === 0 && hasPair.test(symbol)))
  if (!isGood)
    wrong(`${calledOf(atoms, at)} has @, but it does not have four neighbours. A hydrogen counts, as in [C@H]`)
  // By the rule for a hydrogen, one looks from the pair of electrons here. RDKit looks from the first atom after it, and draws the mirror image.
  if (joins[0] === own && !hydrogens)
    wrong(
      `${calledOf(atoms, at)} has @ and no atom before it, and programs do not agree on what that means. Write another atom first, as in C[S@](=O)CC`,
    )
}

/** Whether `other` is above the atom, seen along the double bond. */
export const isAbove = ({ from, side }: Bond, atom: number): boolean => (side === '/') === (from === atom)
/** Two parts on one end of a double bond are never on the same side. */
function checkSides(bonds: Bond[]) {
  for (const { from, to, order } of bonds)
    if (order === 2)
      for (const end of [from, to]) {
        const sides = bonds
          .filter((each) => each.side && (each.from === end || each.to === end))
          .map((each) => isAbove(each, end))
        if (sides.length > 2 || (sides.length === 2 && sides[0] === sides[1]))
          wrong('the / and \\ around a double bond do not agree')
      }
}
