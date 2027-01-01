// Reads the SVG of the library, and checks that its letters are those that the source asks for.
import { Molecule } from 'openchemlib'
import type { Smiles } from '../smiles.ts'
import { different, type Point } from './shared.ts'

/** A letter or a sign of the drawing, and its place. */
export type Text = { x: number; y: number; size: number; text: string; name?: string; isCentred?: boolean }
/** What we take from the SVG of the library. */
export type Raw = {
  at: Point[]
  texts: Text[]
  lines: string[]
  ink: Point[][]
  dots: Point[]
  box: { left: number; top: number; right: number; bottom: number }
}

/** Reads the SVG of the library, and takes only the numbers and the letters from it. */
export function readSvg(svg: string): Raw {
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
  for (const [, name = '', written = '', text = ''] of svg.matchAll(/<(\w+)([^>]*)>([^<]*)/g))
    readElement(raw, name, written, text)
  return raw
}

/** Adds one element of the SVG of the library. One that we do not know means that there is no drawing. */
function readElement(raw: Raw, name: string, written: string, text: string) {
  const of = (each: string) => new RegExp(` ${each}="([^"]*)"`).exec(written)?.[1] ?? different()
  const number = (each: string) => {
    const value = Number(of(each))
    return Number.isFinite(value) ? value : different()
  }
  if (name === 'svg' || name === 'style') return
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
  } else if (name === 'polygon') readPolygon(raw, of('points'))
  else if (name === 'circle') {
    raw.lines.push(`<circle cx="${number('cx')}" cy="${number('cy')}" r="${number('r')}"/>`)
    raw.dots.push([number('cx'), number('cy')])
  } else different()
}

function readPolygon(raw: Raw, written: string) {
  const points = written
    .trim()
    .split(' ')
    .map((each) => each.split(',').map(Number) as Point)
  if (points.length < 3 || points.flat().some((each) => !Number.isFinite(each))) different()
  raw.lines.push(`<polygon points="${points.map((each) => each.join(',')).join(' ')}"/>`)
  raw.ink.push([...points, points[0]!])
}

/** One letter of the drawing: the atom that it belongs to, and what it is. */
export type Label = { atom: number; what: 'symbol' | 'charge' | 'mass' | 'count' | 'hydrogen' }

/** Each letter that the source asks for, in the order in which the library writes them. The drawing must have these and no other. */
export function checkLetters(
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
  const alone = atoms.map((atom, at) => {
    addAtom(atom, molecule, at, atoms.length, add)
    return dotsOf(atom, molecule, at)
  })
  for (let at = atoms.length; at < molecule.getAllAtoms(); at++) add(at, 'hydrogen', 'H')
  if (texts.length !== expected.length || texts.some(({ text }, at) => text !== expected[at])) different()
  if (dots.length !== alone.reduce((sum, { count, isAllene }) => sum + count + Number(isAllene), 0)) different()
  return { labels, dots: alone.map(({ count }) => count) }
}

type Add = (atom: number, what: Label['what'], text: string) => void

/** The letters of one atom, when it has any. `count` is the number of atoms of the source. */
function addAtom(
  { symbol, mass, charge, hydrogens }: Smiles['atoms'][number],
  molecule: Molecule,
  at: number,
  count: number,
  add: Add,
) {
  const isDrawn = molecule.getAllConnAtoms(at) > 0
  const radical = molecule.getAtomRadical(at)
  const drawn = Array.from({ length: molecule.getAllConnAtoms(at) }, (_, i) => molecule.getConnAtom(at, i)).filter(
    (each) => each >= count,
  ).length
  const left = hydrogens - drawn
  if (symbol !== 'C' || mass || charge || (radical && left) || !isDrawn) {
    add(at, 'symbol', symbol)
    if (charge) add(at, 'charge', `${Math.abs(charge) > 1 ? Math.abs(charge) : ''}${charge > 0 ? '+' : '-'}`)
    if (mass) add(at, 'mass', String(mass))
    if (left > 1) add(at, 'count', String(left))
    if (left) add(at, 'hydrogen', 'H')
  }
}

/** The dots of one atom, and whether the library draws one more dot there for two double bonds. */
function dotsOf({ symbol, mass, charge, joins }: Smiles['atoms'][number], molecule: Molecule, at: number) {
  const radical = molecule.getAtomRadical(at)
  const count = countOf(radical)
  const isAllene =
    symbol === 'C' &&
    !mass &&
    !charge &&
    !radical &&
    joins.length === 2 &&
    [0, 1].every((i) => molecule.getConnBondOrder(at, i) === 2)
  return { count, isAllene }
}

/** The library has a number for one and for two dots. A third state shows a line, and then the letters are not the same. */
function countOf(radical: number): number {
  if (radical === Molecule.cAtomRadicalStateD) return 1
  if (radical === Molecule.cAtomRadicalStateT) return 2
  return radical ? different() : 0
}
