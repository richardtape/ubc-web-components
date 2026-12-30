// Turns each inline style and fixed colour that Temml writes into a class of math-styles.ts.
import { classes, colours } from '../math-styles.ts'
import type { Node } from './mathml.ts'

/** Also for a ground behind the maths, which walk.ts finds. */
export const ignoredColour = 'has a colour that we ignore. Use red, green, blue or orange.'
const colourOf: Record<string, string> = {
  '#ff0000': 'red',
  '#00ff00': 'green',
  '#0000ff': 'blue',
  '#ff8000': 'orange',
} satisfies Record<string, keyof typeof colours>

/** The inline styles of a part, each as `name:value`. */
export function stylesOf({ style, attributes }: Node): string[] {
  const written = Object.entries(style ?? {}).map(
    ([name, value]) => `${name.replace(/[A-Z]/g, (each) => `-${each.toLowerCase()}`)}:${String(value).trim()}`,
  )
  if (attributes?.style)
    written.push(
      ...attributes.style
        .split(';')
        .filter(Boolean)
        .map((each) => each.replace(/\s*:\s*/, ':').trim()),
    )
  return written
}

/** Adds the class of a colour to `names`, or a warning for a colour that we do not have. */
export function colourClass(value: string, names: string[], warnings: Set<string>): void {
  const name = colourOf[value.toLowerCase()]
  if (name) names.push(`ubc-m-${name}`)
  else warnings.add(ignoredColour)
}

/** Adds the class of one style to `names`, or a warning when we have no rule for it. */
export function classOf(each: string, names: string[], warnings: Set<string>): void {
  const frame = /^(border:0\.0667em solid) /.exec(each)?.[1]
  if (frame) warnings.add(ignoredColour)
  // The room of a part that is raised, up to the next tenth.
  const name =
    classes.get(
      frame ??
        each.replace(
          /^(padding:.*?)(0?\.\d+)em/,
          (_, before: string, room: string) => `${before}${Math.ceil(Number(room) * 10 - 0.001) / 10}em`,
        ),
    ) ?? classes.get(each)
  if (name) names.push(name)
  else warnings.add(`has a size or a space that we ignore: ${each}.`)
}
