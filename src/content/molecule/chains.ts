// Double bonds in a row, such as C=C=C: what their ends show.
import type { Molecule } from 'openchemlib'
import type { Joined } from '../molecule-words.ts'
import { calledOf, type Smiles } from '../smiles.ts'
import { isGivenAbove, isShapedAt, ranksOf, sidesOf, signAt } from './sides.ts'
import { different, isOnlyHydrogen, keyOf, type Point } from './shared.ts'

/** Double bonds in a row, such as C=C=C=C, each as its atoms. */
export function chainsOf({ atoms }: Smiles, joined: readonly Joined[]): number[][] {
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
export function checkChain(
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
