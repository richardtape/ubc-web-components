// About how wide and how large the parts of the MathML are, in em.
import { inside, type Node } from './mathml.ts'

/** Temml writes this for a part that has no width. */
export const noWidth = '0.1px'

/** How many em each unit of Temml is, about. */
const emIn = { em: 1, ex: 0.5, pt: 0.1, px: 0.1, '%': 0.01 }

/** A length in em, or more than any that we accept. */
export const emOf = (value = '0'): number => {
  const [, size, unit] = /^([+-]?[\d.]+)(em|ex|pt|px|%)$/.exec(value) ?? []
  if (size) return Number(size) * emIn[unit as 'em']
  return Number(value) === 0 ? 0 : 99
}

/** The tags whose second part and third part are smaller letters. */
export const indexes = /^(?:msub|msup|msubsup|mmultiscripts|munder|mover|munderover)$/

/** The size of the letters in a part, beside the letters around it. An index is smaller. */
export const sizeIn = (node: Node, i: number): number =>
  emOf(node.attributes?.mathsize ?? '1em') *
  (node.attributes?.scriptlevel === '1' || (i > 0 && indexes.test(node.type ?? '')) ? 0.71 : 1)

/** The groups of signs, and the width of each in em. The first group that has a sign counts. */
const widths: [RegExp, number][] = [
  [/[\p{M}\p{Default_Ignorable_Code_Point}]/u, 0],
  [/[\s.,:;!|'`ijlI∣⋅′]/, 0.27],
  [/[()[\]{}/ftrsJ]/, 0.36],
  [/[mwMW…⋯∑∏∞←-⇿]/, 0.92],
  [/[\p{Lu}\p{Sm}]/u, 0.7],
]

/** The width of a sign in the maths font, in em. The groups are not wrong by more than a tenth. */
export const widthOfSign = (sign: string): number => widths.find(([group]) => group.test(sign))?.[1] ?? 0.51

/** The empty space that a part makes. A browser puts some at the sides of a sign such as `<`; Temml writes it when it is another one. */
export const spaceOf = ({ type, attributes = {}, children }: Node): number => {
  if (type === 'mspace') return emOf(attributes.width)
  return type === 'mo' && !Object.keys(attributes).length && /\p{Sm}/u.test(children?.[0]?.text ?? '') ? 0.5 : 0
}

/** The tags whose parts stand above each other. */
export const stacks = /^(?:mfrac|mover|munder|munderover|mtable)$/

/** About how wide a part is, in em. Of parts above each other, the widest counts. */
export function widthOf(node: Node): number {
  if (node.text !== undefined) return [...node.text].reduce((sum, sign) => sum + widthOfSign(sign), 0)
  if (node.type === 'mspace') return spaceOf(node)
  if (node.attributes?.width === noWidth || node.type === 'annotation') return 0
  const all = inside(node).map((child, i) => widthOf(child) * sizeIn(node, i))
  if (stacks.test(node.type ?? '')) return Math.max(0, ...all)
  if (node.type === 'msubsup') return (all[0] ?? 0) + Math.max(all[1] ?? 0, all[2] ?? 0)
  return all.reduce((sum, each) => sum + each, spaceOf(node))
}

/** How much larger than the letters around it the largest letters in a part are. */
export const largestIn = (node: Node): number =>
  Math.max(1, ...inside(node).map((child, i) => largestIn(child) * sizeIn(node, i)))
