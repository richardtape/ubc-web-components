// Chooses the clearest drawing from the tries, without all hydrogens or with them.
import type { Joined } from '../molecule-words.ts'
import type { Smiles } from '../smiles.ts'
import { seeds, ways, type FindPlaces } from './places.ts'
import { Different, Hidden } from './shared.ts'
import { tryOut, type Layout } from './try-out.ts'

/** The whole drawing, turned by so many degrees before the library draws its lines. */
const turns = [0, 30, 60, 90, 120, 150]
/** A larger one gets only the first places, because each new try takes time. */
const mostAgain = 60

/** What the tries have found: the clearest drawing, and why one had no drawing. */
type Found = { best?: Layout; hidden?: Hidden }

const isBetter = (one: Layout, other: Layout) =>
  one.crowded.length < other.crowded.length ||
  (one.crowded.length === other.crowded.length && one.crossings < other.crossings)

/** The drawing without all hydrogens. The library writes a carbon with a charge as C+ with no hydrogens, which is a different ion. So
 * these hydrogens are atoms of the drawing. */
export function layOut(find: FindPlaces, smiles: Smiles): Layout {
  const bare = smiles.atoms.flatMap(({ symbol, mass, charge, joins, hydrogens }, at) =>
    symbol === 'C' && !mass && charge && joins.length && hydrogens ? [at] : [],
  )
  const found: Found = {}
  for (const seed of seeds)
    if (seed === seeds[0] || (found.best && smiles.atoms.length <= mostAgain))
      if (tryTurns(find, smiles, bare, seed, found)) return found.best!
  if (found.best) return found.best
  throw found.hidden
}

/** Tries each turn with the places of one seed. True when the drawing in `found` is clear, so no more tries are needed. */
function tryTurns(find: FindPlaces, smiles: Smiles, bare: number[], seed: number, found: Found): boolean {
  for (const turned of turns)
    try {
      const layout =
        (bare.length ? attempt(() => tryOut(find, smiles, bare, 'again', turned, seed)) : undefined) ??
        tryOut(find, smiles, bare, 'near', turned, seed)
      if (!found.best || isBetter(layout, found.best)) found.best = layout
      if (!found.best.crowded.length && !found.best.crossings) return true
      // Only for letters on letters can a turn help.
      if (!layout.isCovered) break
    } catch (error) {
      // With other places, a molecule that has a drawing can only get a better one.
      if (!(error instanceof Different) || (!found.best && !(error instanceof Hidden))) throw error
      if (error instanceof Hidden) found.hidden ??= error
      else break
    }
  return false
}

/** The drawing with all hydrogens, when it is as right and as clear as the one without. */
export function withAll(find: FindPlaces, smiles: Smiles, some: Layout): Layout | undefined {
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
