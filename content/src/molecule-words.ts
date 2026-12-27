// A molecule in words: its formula, and a list with each atom, what it has, and what it joins. It says what the drawing shows, and
// no more: (R), (S), (E) and (Z) can be the answer of a question, so they are there only when the drawing has them.
// All words are ours: names of elements, numbers and signs. None is copied from the source, so there is nothing to escape.
import { calledOf, elements, isMetal, partsOf, type Smiles } from './smiles.ts'

/** What the drawing shows of an atom, beside what the source says. */
export type Shown = {
  /** Electrons that are not in a bond, which the drawing shows as dots. */
  dots: number
  /** (R), (S), (E) or (Z), or nothing. */
  letter: string
  isMarked: boolean
  /** A hydrogen of its own that the drawing puts in front or behind. */
  hydrogen?: Place
}
export type Place = 'front' | 'behind' | ''
/** One atom of each end of a double bond, and where they are. */
export type Sides = { atoms: [number, number]; isSame: boolean }
/** `place` is where `to` is, seen from `from`. `chain` is about double bonds in a row, and stands at the first of them. */
export type Joined = {
  from: number
  to: number
  order: number
  isAromatic: boolean
  place: Place
  letter: string
  sides?: Sides | 'unknown'
  chain?: Sides | 'unknown sides' | 'unknown turn'
}

const minus = '\u2212'
export const chargeOf = (charge: number): string =>
  charge ? `${Math.abs(charge) > 1 ? Math.abs(charge) : ''}${charge > 0 ? '+' : minus}` : ''

// ---- The formula

/** Without carbon, chemists write HCl, NH3 and H2SO4, and not the order of the alphabet. What is not here is a metal, and comes first. */
const withOxygen = 'H B Si C Sb As P N Te Se S At I Br Cl O F'.split(' ')
const without = 'B Si C Sb As P N H Te Se S At I Br Cl O F'.split(' ')

/** The formula, one for each part, in the order of the source: "Fe3+ · 3 Cl−". It is HTML, or plain text for a name. */
export function formulaOf({ atoms }: Smiles, isPlain = false): string {
  const small = (tag: 'sub' | 'sup', text: string | number) => (isPlain ? String(text) : `<${tag}>${text}</${tag}>`)
  const count = (number: number) => (number > 1 ? small('sub', number) : '')
  const parts = new Map<string, number>()
  for (const part of partsOf(atoms)) {
    const counts = new Map<string, number>()
    const add = (key: string, number: number) => {
      if (number) counts.set(key, (counts.get(key) ?? 0) + number)
    }
    let charge = 0
    for (const at of part) {
      const { symbol, mass, hydrogens, charge: own } = atoms[at]!
      add(`${symbol} ${mass}`, 1)
      add('H 0', hydrogens)
      charge += own
    }
    const all = [...counts.keys()]
      .map((key) => key.split(' '))
      .map(([symbol = '', mass]) => ({ symbol, mass: Number(mass) }))
    const has = (symbol: string) => all.some((each) => each.symbol === symbol)
    const order = has('O') ? withOxygen : without
    const rank = (symbol: string) => (has('C') ? ['C', 'H'].indexOf(symbol) >>> 0 : order.indexOf(symbol))
    all.sort(
      (a, b) =>
        rank(a.symbol) - rank(b.symbol) || (a.symbol < b.symbol ? -1 : a.symbol > b.symbol ? 1 : a.mass - b.mass),
    )
    const html =
      all
        .map(
          ({ symbol, mass }) => `${mass ? small('sup', mass) : ''}${symbol}${count(counts.get(`${symbol} ${mass}`)!)}`,
        )
        .join('') + (charge ? small('sup', chargeOf(charge)) : '')
    parts.set(html, (parts.get(html) ?? 0) + 1)
  }
  return [...parts].map(([html, number]) => (number > 1 ? `${number} ${html}` : html)).join(' · ')
}

// ---- The list

const capital = (text: string) => text[0]!.toUpperCase() + text.slice(1)
const several = (number: number, one: string) => `${number} ${one}${number === 1 ? '' : 's'}`
const kinds = ['', 'single', 'double', 'triple', 'quadruple']
const and = (all: string[]) => (all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`)

export function wordsOf(
  smiles: Smiles,
  shown: readonly Shown[],
  joined: readonly Joined[],
  rings: readonly number[][],
): string {
  const { atoms } = smiles
  const called = (at: number) => calledOf(atoms, at)
  const items = atoms.map(({ symbol, mass, hydrogens, charge }, at) => {
    const { dots, letter, isMarked, hydrogen } = shown[at]!
    const has =
      [
        hydrogens &&
          `with ${several(hydrogens, 'hydrogen')}${hydrogen ? ` (${hydrogen === 'front' ? 'wedge: it is in front' : 'dashed: it is behind'})` : ''}`,
        charge && `charge ${charge > 0 ? '+' : minus}${Math.abs(charge)}`,
        dots && (dots > 1 ? `${dots} electrons that are not in a bond` : '1 unpaired electron'),
        letter && `(${letter})`,
      ]
        .filter(Boolean)
        .map((each) => `, ${each}`)
        .join('') + (isMarked ? ', <strong>marked</strong>' : '')
    const joins = joined
      .filter(({ from, to }) => from === at || to === at)
      .map(({ from, to, order, isAromatic, place, letter, sides, chain }) => {
        const other = from === at ? to : from
        const wedge =
          place &&
          `${place === 'front' ? 'wedge' : 'dashed'}: ${from === at ? called(to) : 'this atom'} is ${place === 'front' ? 'in front' : 'behind'}`
        // Only once for each double bond, at its first atom.
        const said = ({ atoms: [one, two], isSame }: Sides) =>
          `${called(one)} and ${called(two)} are on ${isSame ? 'the same side' : 'opposite sides'}`
        const across =
          at > other
            ? ''
            : sides
              ? sides === 'unknown'
                ? 'crossed lines: the sides are not known'
                : said(sides)
              : !chain
                ? ''
                : chain === 'unknown sides'
                  ? 'the sides of the ends of these double bonds are not known'
                  : chain === 'unknown turn'
                    ? 'the turn of the ends of these double bonds is not known'
                    : `${said(chain)} of these double bonds`
        const more = [letter && `(${letter})`, (wedge || across) && `(${wedge || across})`].filter(Boolean).join(' ')
        return `${isAromatic ? 'aromatic' : kinds[order]} bond to ${called(other)}${more && ` ${more}`}`
      })
    return `<li>${capital(elements.get(symbol)!)}${mass ? `-${mass}` : ''}${has}: ${joins.join(', ') || 'no bonds'}.</li>`
  })
  const parts = partsOf(atoms)
  const about = [
    parts.length > 1 && `${parts.length} parts, with no bond between them.`,
    joined.some(({ isAromatic }) => isAromatic) &&
      'The drawing shows aromatic bonds as single and double lines in turn.',
    smiles.rings &&
      `${several(smiles.rings, 'ring')}${rings.length === smiles.rings ? `: ${rings.map((ring) => `${ring.length} atoms (${numbersOf(ring)})`).join(', ')}` : ''}.`,
  ]
    .filter(Boolean)
    .join(' ')
  return `<ol lang="en">${items.join('')}</ol>${about && `<p lang="en">${about}</p>`}`
}

/** `4 to 9`, or `1, 3 and 5`. */
function numbersOf(ring: readonly number[]): string {
  const all = ring.map((each) => each + 1).sort((a, b) => a - b)
  return all.at(-1)! - all[0]! === all.length - 1 ? `${all[0]} to ${all.at(-1)}` : and(all.map(String))
}

// ---- What is not usual

/** The most bonds that an atom usually has, with its charge. Metals and noble gases are not here. */
const most: Record<string, Record<number, number>> = {
  H: { 0: 1, 1: 0, [-1]: 0 },
  B: { 0: 3, [-1]: 4 },
  C: { 0: 4, 1: 3, [-1]: 3 },
  N: { 0: 3, 1: 4, [-1]: 2 },
  O: { 0: 2, 1: 3, [-1]: 1 },
  F: { 0: 1, [-1]: 0 },
  Si: { 0: 4 },
  P: { 0: 5, 1: 4, [-1]: 6 },
  S: { 0: 6, 1: 5, [-1]: 5 },
  Se: { 0: 6 },
  Cl: { 0: 7, [-1]: 0 },
  Br: { 0: 7, [-1]: 0 },
  I: { 0: 7, [-1]: 4 },
}
/** With less than this, and no dots, an atom has too few bonds. */
const least: Record<string, number> = { C: 4, N: 3, O: 2 }
/** One sentence for each atom with an odd number of bonds: "Carbon 2 has 5 bonds. That is not usual." A double bond counts as two. */
export function noteOf({ atoms }: Smiles, joined: readonly Joined[], dots: readonly number[]): string {
  const sums = atoms.map(({ hydrogens }) => hydrogens)
  const isOnMetal = new Set<number>()
  // What stands around a metal gives it electrons, so an ammonia there has a fourth bond, as usual.
  for (const { from, to, order } of joined) {
    if (isMetal(atoms[from]!.symbol) || isMetal(atoms[to]!.symbol)) isOnMetal.add(from).add(to)
    else {
      sums[from]! += order
      sums[to]! += order
    }
  }
  const odd = atoms.flatMap(({ symbol, charge, hydrogens }, at) => {
    const sum = sums[at]!
    const all = sum + dots[at]!
    const isOdd =
      sum > (most[symbol]?.[charge] ?? Infinity) ||
      (!charge &&
        !isOnMetal.has(at) &&
        (all < (least[symbol] ?? 0) ||
          // These have 1, 3, 5 or 7 bonds, or 4 and a dot as in ClO2, and with a hydrogen only one. A sulfur with a hydrogen has two.
          (/^(?:Cl|Br|I)$/.test(symbol) &&
            sum > 0 &&
            ((sum % 2 === 0 && !(sum === 4 && dots[at])) || (hydrogens > 0 && sum > 1))) ||
          (/^Se?$/.test(symbol) && hydrogens > 0 && sum > 2)))
    return isOdd ? [at] : []
  })
  const said = odd
    .slice(0, 3)
    .map(
      (at) =>
        `${capital(calledOf(atoms, at))} has ${sums[at] ? several(sums[at]!, 'bond') : 'no bonds'}. That is not usual.`,
    )
  return said.join(' ') + (odd.length > 3 ? ` ${several(odd.length - 3, 'more atom')} like this.` : '')
}
