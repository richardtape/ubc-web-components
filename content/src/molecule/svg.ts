// Writes the drawing as SVG again, with no style, from what we read from the library.
import type { Molecule } from 'openchemlib'
import type { Joined, Shown } from '../molecule-words.ts'
import { aroundOf, bandOf, bandWidth, type Band } from './band.ts'
import { boxOf, type Box } from './boxes.ts'
import { moveCharges } from './charges.ts'
import type { Label, Raw, Text } from './letters.ts'
import { ringOf } from './outline.ts'
import { minus, short, unit, type Point } from './shared.ts'
import { stereoOf } from './stereo.ts'

/** The letters of the library, with our minus sign, and a colour when `colors` asks for one. */
function textsOf(raw: Raw, labels: readonly Label[], molecule: Molecule, colors: boolean): Text[] {
  // The library writes a hyphen, which is too short for a charge.
  return raw.texts.map((each, i): Text => {
    const { atom, what } = labels[i]!
    return {
      ...each,
      text: what === 'charge' ? each.text.replace('-', minus) : each.text,
      ...(colors && what === 'symbol' && molecule.getAtomLabel(atom) !== 'C' && { name: `ubc-mol-${each.text}` }),
    }
  })
}

/** The part of the plane that the picture shows: the drawing of the library, each letter and the band. */
function viewOf(box: Box, boxes: readonly Box[], reach: readonly Point[]) {
  const all: Box[] = [
    box,
    ...boxes.map(({ left, top, right, bottom }) => ({
      left: left - 3,
      top: top - 3,
      right: right + 3,
      bottom: bottom + 3,
    })),
    ...reach.map(([x, y]) => ({
      left: x - bandWidth / 2 - 1,
      right: x + bandWidth / 2 + 1,
      top: y - bandWidth / 2 - 1,
      bottom: y + bandWidth / 2 + 1,
    })),
  ]
  const left = Math.floor(Math.min(...all.map((each) => each.left)))
  const top = Math.floor(Math.min(...all.map((each) => each.top)))
  const width = Math.ceil(Math.max(...all.map((each) => each.right))) - left
  const height = Math.ceil(Math.max(...all.map((each) => each.bottom))) - top
  return { left, top, width, height }
}

const textOf = ({ x, y, size, text, name, isCentred }: Text) =>
  `<text${name ? ` class="${name}"` : ''} x="${short(x)}" y="${short(y)}"${isCentred ? ' text-anchor="middle"' : ''} font-size="${size}">${text}</text>`

/** The SVG of the picture, from its parts. */
function pictureOf(
  { left, top, width, height }: ReturnType<typeof viewOf>,
  band: Band,
  lines: readonly string[],
  texts: readonly Text[],
  letters: readonly Text[],
): string {
  const path = (name: string, wide: number) =>
    `<path class="${name}" d="${band.path}" fill="none" stroke-width="${wide}" stroke-linecap="round" stroke-linejoin="round"/>`
  const size = width / unit
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" class="ubc-mol-pic${size > 14 ? ' ubc-mol-wide' : ''}${size > 28 ? ' ubc-mol-very-wide' : ''}" viewBox="${left} ${top} ${width} ${height}" width="${short(size)}em" height="${short(height / unit)}em">` +
    // The styles show the ring or the two others. The ring has nothing inside it, for a ground that the styles do not know.
    (band.path &&
      ringOf(band.parts, (bandWidth - 1.5) / 2)
        .map(
          (d) =>
            `<path class="ubc-mol-ring" d="${d}" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`,
        )
        .join('') +
        path('ubc-mol-edge', bandWidth) +
        path('ubc-mol-mark', bandWidth - 3)) +
    (lines.length ? `<g class="ubc-mol-lines">${lines.join('')}</g>` : '') +
    (texts.length + letters.length
      ? `<g class="ubc-mol-letters">${[...texts, ...letters.map((each) => ({ ...each, name: 'ubc-mol-stereo' }))].map(textOf).join('')}</g>`
      : '') +
    '</svg>'
  )
}

/** The drawing as SVG. `count` is the number of atoms of the source, and the others are drawn hydrogens. */
export function svgOf(
  raw: Raw,
  labels: Label[],
  molecule: Molecule,
  shown: Shown[],
  joined: Joined[],
  marked: Set<number>,
  colors: boolean,
  count: number,
): string {
  const texts = textsOf(raw, labels, molecule, colors)
  const boxes = texts.map(boxOf)
  moveCharges(raw, labels, texts, boxes)
  const around = aroundOf(molecule, raw.at.length)
  const band = bandOf(raw.at, around, joined, marked, labels, boxes, count)
  const letters = stereoOf(raw, around, shown, joined, boxes, band.parts)
  return pictureOf(viewOf(raw.box, boxes, band.reach), band, raw.lines, texts, letters)
}
