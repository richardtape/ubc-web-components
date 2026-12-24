// The settings of an equation and of a diagram. A server, draw.ts and content.js all read them here, so this file is small and imports nothing.

/** Where an equation stands, and how large it is. */
export type Look = 'lines' | 'textbook' | 'board'
const looks: readonly string[] = ['lines', 'textbook', 'board'] satisfies Look[]

const text = (value: unknown) => (typeof value === 'string' || Number.isFinite(value) ? String(value).trim() : '')

/** Letters that a browser draws with the letter before: Arabic, Thai, Lao, Korean, Japanese, and the colours of skin. safe.ts reads them too. */
export const lettersOverOthers = '\\u0e33\\u0eb3\\u1160-\\u11ff\\ud7b0-\\ud7ff\\uff9e\\uff9f\\u{1f3fb}-\\u{1f3ff}\\ufe70\\ufe72\\ufe74\\ufe76\\ufe78\\ufe7a\\ufe7c\\ufe7e'
/** Those, and letters that nobody can see. */
const odd = new RegExp(`[\\p{Default_Ignorable_Code_Point}${lettersOverOthers}]`, 'u')

/** The number of an equation, or '' for anything that is not one. A student or a model can write it, in a `\tag`. So it has only letters, digits, `.`, `-` and `′`. */
export function numberOf(value: unknown): string {
  const number = text(value)
  return /^[\p{L}\p{N}][\p{L}\p{N}.\-′]{0,11}$/u.test(number) && !odd.test(number) ? number : ''
}

/** The `id` of the element with this number, and '' with no number. */
export const idOf = (number: string | undefined): string => (number ? `equation-${number}` : '')
/** What the author should know when another part of the page has the `id`. */
export const faultOfNumber = (number: string): string => `has the number ${number}, but id="${idOf(number)}" is there already. So a link does not find this one.`

/** The exact name of a look, or ''. The styles know only the exact name. */
export function lookOf(value: unknown): Look | '' {
  const name = text(value).toLowerCase()
  return looks.includes(name) ? (name as Look) : ''
}

/** What the author should know about a look, or ''. */
export const faultOfLook = (value: unknown, isBlock: boolean): string =>
  !text(value) ? ''
    : !isBlock ? 'has a look, but no block, so the look does nothing. Write block.'
    : lookOf(value) ? '' : `has look="${text(value).slice(0, 40)}". Write lines, textbook or board.`

/** Whether a setting that is only on or off is on. `block="false"` is off, as in the elements. A server can give 0 or null from a database. */
export const isOn = (value: unknown): boolean => (typeof value === 'string' ? !/^\s*(false|0)\s*$/i.test(value) : !!value)

// ---- The settings of a diagram

/** How a diagram looks. */
export type DiagramLook = 'figure' | 'key' | 'board'
/** The way a flowchart runs. */
export type Direction = 'down' | 'up' | 'right' | 'left'
/** What a flowchart does that is wider than its place: it runs down the page, or it scrolls. */
export type DiagramFit = 'turn' | 'scroll'
type Choices = { look: DiagramLook; direction: Direction; fit: DiagramFit }
const choices: { [Name in keyof Choices]: readonly Choices[Name][] } = { look: ['figure', 'key', 'board'], direction: ['down', 'up', 'right', 'left'], fit: ['turn', 'scroll'] }

/** The exact name of a choice, or ''. The styles know only the exact name. */
export function diagramChoiceOf<Name extends keyof Choices>(name: Name, value: unknown): Choices[Name] | '' {
  const written = text(value).toLowerCase()
  return choices[name].find((each) => each === written) ?? ''
}
export const diagramLookOf = (value: unknown): DiagramLook | '' => diagramChoiceOf('look', value)
export const directionOf = (value: unknown): Direction | '' => diagramChoiceOf('direction', value)

/** The attributes of `<ubc-diagram>`, for a server. The class has the same list. */
export const diagramAttributes = ['name', 'describe', 'brief', 'look', 'current', 'direction', 'fit', 'open', 'words-first', 'caption'] as const
/** Gives each choice its exact name, in the attributes that were read. A wrong one stays, so that the author finds it. */
export function exactDiagram(attributes: Map<string, string>): void {
  for (const name of Object.keys(choices) as (keyof Choices)[]) {
    const exact = diagramChoiceOf(name, attributes.get(name))
    if (exact) attributes.set(name, exact)
  }
}

/** What the author should know about a choice, or ''. */
export const faultOfDiagram = (name: keyof Choices, value: unknown): string =>
  !text(value) || diagramChoiceOf(name, value) ? '' : `has ${name}="${text(value).slice(0, 40)}". Write ${choices[name].join(', ').replace(/, (\w+)$/, ' or $1')}.`

/** A setting that is on, off, or not written, when "off" is not the same as "not written": `open="false"` keeps a list closed that a look opens. */
export const writtenSwitch = (value: unknown): boolean | undefined => (value == null ? undefined : isOn(value))
