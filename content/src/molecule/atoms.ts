// Whether each atom, hydrogen, charge and bond of the library is that of the source.
import { Molecule } from 'openchemlib'
import { calledOf, isMetal, type Smiles } from '../smiles.ts'
import { besideOf, different, keyOf } from './shared.ts'

const ownOrder = ({ keep, written }: Smiles): number[] => {
  // The library puts each [H] at the end, and the last atom that is none in its place. So we make its numbers ours again.
  const order = Array.from({ length: written }, (_, at) => at)
  const isKept = new Set(keep)
  let last = written - 1
  for (let at = 0; at <= last; at++) {
    while (last >= 0 && !isKept.has(order[last]!)) last--
    if (at < last && !isKept.has(order[at]!)) [order[at], order[last]] = [order[last]!, order[at]!]
  }
  return order
}

/** Puts the atoms of the library in the order of ours. */
function reorder(smiles: Smiles, molecule: Molecule, order: readonly number[]) {
  const now = order.slice(0, smiles.atoms.length).map((each) => smiles.keep.indexOf(each))
  for (let at = 0; at < now.length; at++)
    while (now[at] !== at) {
      const other = now[at]!
      molecule.swapAtoms(at, other)
      ;[now[at], now[other]] = [now[other]!, other]
    }
  molecule.ensureHelperArrays(Molecule.cHelperCIP)
}

/**
 * Compares the atoms and bonds of the library with ours, and gives the library's bond for each of ours. The library writes a nitro group
 * with five bonds as N+ and O−, and then ours becomes the same.
 */
export function checkAtoms(smiles: Smiles, molecule: Molecule): number[] {
  const { atoms, bonds } = smiles
  const order = ownOrder(smiles)
  // Then it makes an atom of each hydrogen of a metal, and puts these last.
  const extra = atoms.reduce(
    (sum, { symbol, hydrogens }) => sum + (symbol !== 'Al' && isMetal(symbol) ? hydrogens : 0),
    0,
  )
  if (molecule.getAllAtoms() !== atoms.length + extra || molecule.getAllBonds() !== bonds.length + extra) different()
  reorder(smiles, molecule, order)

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
  checkOrders(smiles, molecule, places, sums)
  for (const at of atoms.keys()) checkAtom(smiles, molecule, at, sums)
  return places
}

/** Each bond has the order of the source. A nitro group of five bonds becomes the one with charges, also in `smiles`. */
function checkOrders({ atoms, bonds }: Smiles, molecule: Molecule, places: readonly number[], sums: readonly number[]) {
  for (const [at, bond] of bonds.entries()) {
    const order = molecule.getBondOrder(places[at]!)
    if (
      bond.order === order ||
      ((bond.order === 0 || molecule.isAromaticBond(places[at]!)) && (order === 1 || order === 2))
    )
      continue
    const [nitrogen, other] =
      atoms[bond.from]!.symbol === 'N' && sums[bond.from] === 5 ? [bond.from, bond.to] : [bond.to, bond.from]
    if (!isNitro(atoms, molecule, sums, { nitrogen, other }, order === bond.order - 1)) different()
    bond.order = order
    atoms[nitrogen]!.charge = 1
    atoms[other]!.charge = -1
  }
}

/** Whether the library wrote a nitrogen with five bonds as N+ and O−. `isOneLess` says that its bond has one order less. */
function isNitro(
  atoms: Smiles['atoms'],
  molecule: Molecule,
  sums: readonly number[],
  { nitrogen, other }: { nitrogen: number; other: number },
  isOneLess: boolean,
): boolean {
  return (
    atoms[nitrogen]!.symbol === 'N' &&
    sums[nitrogen] === 5 &&
    !atoms[nitrogen]!.charge &&
    !atoms[other]!.charge &&
    isOneLess &&
    molecule.getAtomCharge(nitrogen) === 1 &&
    molecule.getAtomCharge(other) === -1
  )
}

/** One atom of the library is the one of the source: its element, mass, charge and hydrogens. */
function checkAtom({ atoms, bonds }: Smiles, molecule: Molecule, at: number, sums: readonly number[]) {
  const atom = atoms[at]!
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
  if (atom.isAromatic && (isOdd || found !== atom.hydrogens)) refuseRing(atoms, bonds, at)
  if (isOdd || found !== atom.hydrogens)
    different(`the hydrogens of ${calledOf(atoms, at)} are not clear. Write it in square brackets with its hydrogens`)
}

/** Says why the small letters around this atom do not work. */
function refuseRing(atoms: Smiles['atoms'], bonds: Smiles['bonds'], at: number): never {
  if (canAlternate(atoms, bonds, at))
    different('we cannot draw this ring with small letters. Write its double bonds, as in C1=CC=CC=C1')
  const isShort = atoms.some(
    ({ symbol, isBracket, isAromatic, joins }) => symbol === 'N' && !isBracket && isAromatic && joins.length === 2,
  )
  return different(
    `the small letters do not make an aromatic ring${isShort ? '. A nitrogen with a hydrogen is [nH]' : ''}`,
  )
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
    if (symbol === 'C') return !charge
    return /^(?:N|P|As)$/.test(symbol) ? joins.length + hydrogens - charge === 2 : charge === 1
  })
  return needs.length > 0 && needs.length % 2 === 0
}
