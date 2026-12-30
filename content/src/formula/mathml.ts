// The tree of MathML that Temml makes, and what a part of it holds.

/** What Temml makes. A text has only `text`. */
export type Node = {
  type?: string
  children?: Node[]
  attributes?: Record<string, string>
  classes?: string[]
  style?: Record<string, unknown>
  text?: string
  href?: string
  toMarkup(): string
}

/** What is in a part. Temml puts an object of its own there when nothing is. */
export const inside = (node: Node): Node[] => (Array.isArray(node.children) ? node.children : [])

/** All the words in a part. */
export const textOf = (node: Node): string => node.text ?? inside(node).map(textOf).join('')

/** Whether there is anything to see. */
export const hasInk = (node: Node): boolean =>
  node.type !== 'mphantom' &&
  node.type !== 'annotation' &&
  (!!node.classes?.includes('ubc-m-ink') ||
    (node.type === 'mspace' && !!node.attributes?.mathbackground) ||
    (node.text !== undefined ? /[^\s\u2061-\u2064]/.test(node.text) : inside(node).some(hasInk)))
