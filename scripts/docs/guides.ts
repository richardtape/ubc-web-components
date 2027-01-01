// Makes what the build adds to guide/, the short files for an AI agent: the last part of the file of each element, and the file of its look.
import { extras } from '../../src/extras.ts'
import type { ElementDoc, Entry, Value } from '../manifest.ts'
import { buildHeadings } from './parts.ts'

/** The last part of the file of an element: how its script comes, and where more is. SKILL.md has what is the same for each script. */
export function moreOf({ tagName, members }: ElementDoc): string {
  const script = extras[tagName]
  const lines = [
    ...(script
      ? [`Its script is \`/ui/${script}.js\`, and \`ubc.js\` loads it. \`SKILL.md\` says how scripts come.`]
      : []),
    ...(script && members.some(({ kind }) => kind === 'method')
      ? [`Before you call a method, write \`await customElements.whenDefined('${tagName}')\`.`]
      : []),
    `Its look: \`guide/look/${tagName}.md\`.`,
    `Long examples and details: \`docs/${tagName}-build.md\`. Read one part of it: ${buildHeadings.map(({ id }) => `\`#${id}\``).join(', ')}.`,
  ]
  return `\n## More\n${lines.map((line) => `- ${line}\n`).join('')}`
}

/** The named values that change only this element. A value of another element that this one uses too changes both, so it is not here. */
export function ownValuesOf(element: ElementDoc, values: Value[], elements: ElementDoc[]): Entry[] {
  const layers = new Map(values.map(({ name, layer }) => [name, layer]))
  return element.cssProperties.filter(
    ({ name }) =>
      layers.get(name) === 'element' &&
      !elements.some(({ tagName }) => tagName !== element.tagName && name.startsWith(`--${tagName}-`)),
  )
}

/** The default of a value, as an agent needs it. A long formula says only which value it comes from. */
export function shortDefault(value: string): string {
  if (value.length <= 60) return `\`${value}\``
  const from = /--[a-z]+-[\w-]+/.exec(value)
  return from ? `from \`${from[0]}\`` : 'a formula'
}

const cell = (text: string) => text.replaceAll('|', '\\|').replaceAll('\n', ' ')
/** A table of named values in Markdown. Without `hasDefaults`, it has only the name and what the value sets. */
export const valueTableOf = (values: Entry[], hasDefaults = true): string =>
  [
    `| Name | What it sets |${hasDefaults ? ' Default |' : ''}`,
    `|---|---|${hasDefaults ? '---|' : ''}`,
    ...values.map(
      ({ name, description = '', default: value = '' }) =>
        `| \`${name}\` | ${cell(description)} |${hasDefaults ? ` ${cell(shortDefault(value))} |` : ''}`,
    ),
  ].join('\n')

/**
 * The file of guide/look/ for one element. `own` are its values, `recipe` is what a person wrote for it, and can be empty.
 * `uses` says how often our examples set each value: what people change most comes first. `shared` are values that it uses too, such as those of each button, or of ubc-choice.
 */
export function lookFileOf(
  { tagName, cssParts }: ElementDoc,
  own: Entry[],
  recipe: string,
  uses: ReadonlyMap<string, number>,
  shared: Entry[] = [],
): string {
  const usesOf = ({ name }: Entry) => uses.get(name) ?? 0
  const sorted = own.toSorted((a, b) => usesOf(b) - usesOf(a))
  return `${[
    `# The look of ${tagName}`,
    own.length
      ? 'Set a value in your own stylesheet, in `:root` or on one element. The ones that apps change most come first. `guide/look.md` has the values of the whole page, such as the colours and the corners.'
      : 'This element has no values of its own. It follows the values of the whole page: read `guide/look.md`.',
    ...(recipe ? [recipe.trim()] : []),
    ...(own.length ? [valueTableOf(sorted)] : []),
    ...(shared.length
      ? [
          'It also uses these values. A change reaches other parts of the page too, so set them on this element alone if you need that:',
          shared.map(({ name }) => `- \`${name}\``).join('\n'),
        ]
      : []),
    ...(cssParts.length
      ? [
          `When no value does what you need, use a part: \`${tagName}::part(${cssParts[0]!.name})\`.`,
          cssParts.map(({ name, description = '' }) => `- \`${name}\`: ${cell(description)}`).join('\n'),
        ]
      : []),
  ].join('\n\n')}\n`
}
