// One try to draw: takes the places, turns them, and checks what the library drew against the source.
import { Molecule } from 'openchemlib'
import type { Joined } from '../molecule-words.ts'
import { calledOf, type Smiles } from '../smiles.ts'
import { checkChain, chainsOf } from './chains.ts'
import { coveredIn, crossingsOf, crowdedIn, leastSeen, seenOf } from './clear.ts'
import { joinedOf } from './from-library.ts'
import { checkLetters, readSvg, type Label, type Raw } from './letters.ts'
import { isWedged, type FindPlaces, type ways } from './places.ts'
import { different, Hidden, keyOf, placeOf, type Point } from './shared.ts'
import { checkSides, crossUnknown } from './sides.ts'
import { checkTurn } from './turns.ts'

/** The library makes a drawing smaller when it does not fit in this. */
const room = 20_000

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

/** One try to draw: the places of the library, what we read from them, and how clear they are. */
export type Layout = {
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

/** One try with these hydrogens, this way, turn and seed. It throws `Different` when the drawing is not that of the source. */
export function tryOut(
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
  if (turned) turn(molecule, turned)
  if (withHydrogens.length) {
    plainHydrogens(smiles, molecule)
    crossUnknown(smiles, molecule, bonds)
  }
  molecule.ensureHelperArrays(Molecule.cHelperCIP)
  // The library can forget a shape when it finds the places again.
  if (!centres.every((at) => isWedged(molecule, at))) different()

  const raw = readSvg(molecule.toSVG(room, room, 'x', depiction))
  if (raw.at.length !== molecule.getAllAtoms()) different()
  const { labels, dots } = checkLetters(smiles, molecule, raw)
  const joined = bonds.map((bond) => joinedOf(molecule, bond, raw.at))
  const every = Array.from({ length: molecule.getAllBonds() }, (_, bond) => bond)
  checkSeen(atoms, molecule, raw, every)
  const hydrogenOf = (at: number) =>
    every.filter((bond) => molecule.getBondAtom(0, bond) === at && molecule.getBondAtom(1, bond) >= atoms.length)
  for (const at of atoms.keys()) checkTurn(smiles, molecule, at, raw.at, hydrogenOf(at), warnings)
  checkDoubles(smiles, molecule, joined, raw.at, warnings)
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

/** Turns each place by so many degrees. */
function turn(molecule: Molecule, turned: number) {
  const [cos, sin] = [Math.cos((turned * Math.PI) / 180), Math.sin((turned * Math.PI) / 180)]
  for (let at = 0; at < molecule.getAllAtoms(); at++) {
    const [x, y] = [molecule.getAtomX(at), molecule.getAtomY(at)]
    molecule.setAtomX(at, x * cos - y * sin)
    molecule.setAtomY(at, x * sin + y * cos)
  }
}

/** It gives a wedge to a hydrogen of an atom that has no shape, such as the middle of propane. That says nothing, so it is a plain line. */
function plainHydrogens({ atoms }: Smiles, molecule: Molecule) {
  for (const at of atoms.keys())
    if (!atoms[at]!.turn)
      for (let bond = 0; bond < molecule.getAllBonds(); bond++) {
        if (molecule.getBondAtom(0, bond) === at && placeOf(molecule, bond))
          molecule.setBondType(bond, Molecule.cBondTypeSingle)
      }
}

/** A person sees each bond between its letters. */
function checkSeen(atoms: Smiles['atoms'], molecule: Molecule, raw: Raw, every: readonly number[]) {
  for (const bond of every) {
    const [from, to] = [molecule.getBondAtom(0, bond), molecule.getBondAtom(1, bond)]
    // Without a line between them, two atoms look like two parts.
    if (seenOf(raw, from, to) >= leastSeen) continue
    if (Math.max(from, to) >= atoms.length) different()
    throw new Hidden(
      `the letters of ${calledOf(atoms, from)} and ${calledOf(atoms, to)} cover the bond between them, so we cannot draw it`,
    )
  }
}

/** The sides of each double bond that is alone, and then of each row of them. */
function checkDoubles(
  smiles: Smiles,
  molecule: Molecule,
  joined: Joined[],
  places: readonly Point[],
  warnings: string[],
) {
  const chains = chainsOf(smiles, joined)
  const inChain = new Set(chains.flatMap((chain) => chain.slice(1).map((at, i) => keyOf(at, chain[i]!))))
  for (const each of joined)
    if (!inChain.has(keyOf(each.from, each.to))) checkSides(smiles, molecule, each, places, warnings)
  for (const chain of chains) checkChain(smiles, molecule, chain, joined, places, warnings)
}
