// The places of the atoms, as the library finds them for one source.
import { Molecule, SmilesParser } from 'openchemlib'
import type { Smiles } from '../smiles.ts'
import { checkAtoms } from './atoms.ts'
import { different, Different, placeOf } from './shared.ts'

/** The small rings that the library finds. C60 has 32, and no other molecule that we know has more than 22. The time for the places grows
 * with the square of this: 50 take about 30 ms, and 200 take 150. */
const mostRings = 40

/** Any numbers. The same one gives the same drawing. The others give other places, for a drawing that is crowded: sucrose needs one. */
export const seeds = [1, 3, 4]

/** The molecule of the library, with places. Each call gives the same ones. */
export function parse(source: string): Molecule {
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

/** `again` finds a new place for each atom. `near` puts the hydrogens where there is room around the others. */
export const ways = ['again', 'near'] as const

type Places = { molecule: Molecule; bonds: number[]; centres: number[] }
/** The places of the atoms for one try: which get their hydrogens drawn, in which way, and from which number. */
export type FindPlaces = (withHydrogens: number[], way: (typeof ways)[number], seed: number) => Places

/** To find the places takes the library most of its time. So it does that once for each way, and each try gets a copy. */
export function makePlaces(source: string, smiles: Smiles): FindPlaces {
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

/** Whether a wedge begins at this atom. */
export const isWedged = (molecule: Molecule, at: number) =>
  bondsOf(molecule, at).some((bond) => molecule.getBondAtom(0, bond) === at && placeOf(molecule, bond))
const bondsOf = (molecule: Molecule, at: number) =>
  Array.from({ length: molecule.getAllConnAtoms(at) }, (_, i) => molecule.getConnBond(at, i))
