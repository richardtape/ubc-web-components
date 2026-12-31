// Reads Markdown from a model or a person, and makes a small tree. The server writes the tree as HTML, and the browser makes nodes from it.
//
// The text is never trusted, and it is never HTML. Each tag and each name of an attribute is a fixed word in the code. The text
// can only be words, or the value of one of these: `name` of a drawing, `href`, `data-language`, `start`, and `source` and `place` of a mark.
// Each of them has its own rule. The reader is this file and src/markdown/: blocks.ts reads the lines, inline.ts the words in a line,
// html.ts writes the tree as HTML, and reading.ts has what blocks and words share. After any change in them, a reviewer who did not write it
// must try to break it.
import { readLinks } from './address.ts'
import { Intake, ours, type Passed } from './budget.ts'
import { el, ownOf, tidy, type Part } from './part.ts'
import { isTaught, type Source } from './source.ts'
import { sourceList, sourcesById } from './source-list.ts'
import { read } from './markdown/blocks.ts'
import { toHtml } from './markdown/html.ts'
import { nothingYet, type Block, type Progress } from './markdown/reading.ts'

export type { Part }
export { specialFences } from './markdown/blocks.ts'
export { nothingYet, type Block, type Mark, type Progress } from './markdown/reading.ts'

export type ProseOptions = {
  /** The addresses that a link may start with, such as "https://ubc.ca/notes" or "/notes". The default is none. */
  links?: string[]
  /** The level of the heading that "#" makes. The default is 3. */
  heading?: 1 | 2 | 3 | 4 | 5 | 6
  /** The sources that the text can cite. */
  sources?: Source[]
  /** Makes the ids unique on a page: 1 to 64 letters, digits, `_` and `-`. Without it, a mark has no link to its source. */
  key?: string
  /** Who wrote the text. The default is "model", the careful one. */
  from?: 'model' | 'person'
}

// ---- The whole text

const headingOf = ({ heading }: ProseOptions) =>
  Number.isInteger(heading) && heading! >= 1 && heading! <= 6 ? heading! : 3

/**
 * Reads the blocks of a text that `tidy` made. With `open`, more words will come: what nobody can judge yet is left out.
 * `progress` says how much of the text came before this, and gets the marks and the size of the new blocks.
 */
export function readBlocks(
  text: string,
  options: ProseOptions,
  open: boolean,
  { marks, size }: Progress = nothingYet(),
): Block[] {
  const numbers = new Map<string, number>()
  for (const { source } of marks) if (!numbers.has(source)) numbers.set(source, numbers.size + 1)
  let ids: Map<string, Source> | undefined
  const isSource = (id: string) => (options.from !== 'person' && isTaught(id)) || (ids ??= sourcesById(options)).has(id)
  return read(
    text,
    { links: readLinks(options.links), heading: headingOf(options), key: options.key, marks, numbers, size, isSource },
    open,
    0,
  ).blocks
}

/**
 * What stands after the blocks. `text` is a part of the text: "…" when something was left out, and the notes of a person. `notes` are our own
 * words, for a place outside the text: that something was left out, and the list of sources of a model, with what the app checked.
 * A list comes when the text is complete.
 */
export function readEnd(
  { marks, size }: Progress,
  options: ProseOptions,
  intake: Intake,
  open: boolean,
): { text: Passed[]; notes: Passed[] } {
  const isCut = intake.isCut || size.isCut
  const isPerson = options.from === 'person'
  const list = open ? [] : sourceList(marks, options, headingOf(options), intake.rest(size))
  const notes = [
    ...(isCut ? [el('p', [ours('This text is too long to show whole.')], { lang: 'en' })] : []),
    ...(isPerson ? [] : list),
  ]
  return {
    text: [...(isCut ? [el('p', [ours('…')])] : []), ...(isPerson ? list : [])],
    notes: notes[0]
      ? [el('section', notes, { class: 'ubc-notes', 'aria-label': 'About this text, from this app' })]
      : [],
  }
}

/** Reads a whole text on the server. */
function readAll(
  text: string,
  options: ProseOptions | undefined,
): { blocks: Block[]; end: ReturnType<typeof readEnd> } {
  const all = String(text ?? '')
  const own = ownOf(options)
  const { key } = own
  // ubc-prose makes keys with a dot in them, so a key of an app is never the same as one of those.
  if (key !== undefined && !(typeof key === 'string' && /^[\w-]{1,64}$/.test(key)))
    throw new Error('key must have 1 to 64 letters, digits, "_" or "-"')
  const progress = nothingYet()
  const intake = new Intake()
  const start = intake.add('', all)
  const blocks = readBlocks(start + tidy(intake.half), own, false, progress)
  return { blocks, end: readEnd(progress, own, intake, false) }
}

/**
 * Turns Markdown from a model or a person into HTML that is safe to put in a page, inside `ubc-prose`. It reads no HTML: a tag in the text
 * shows as words. All of it is the text of the writer. What your app says about the text comes from `notesToHtml`: always write both.
 * It reads at most 50,000 characters, about 8,000 words, with 4,000 different ones, and makes at most 5,000 elements. A longer text ends
 * with "…". The sources count in it: a long text leaves less room for quotations.
 */
export function markdownToHtml(text: string, options?: ProseOptions): string {
  const { blocks, end } = readAll(text, options)
  return toHtml([...blocks.map(({ part }) => part), ...end.text])
}

/**
 * What your app says about a text: that it is too long to show whole, and the list of its sources with what your app checked. It is empty
 * when there is nothing to say. Give it the same text and the same options as `markdownToHtml`, and write it inside `ubc-sources`, after
 * `ubc-prose` and never in it. So a text can copy our words, and they still stand in the wrong place.
 */
export const notesToHtml = (text: string, options?: ProseOptions): string => toHtml(readAll(text, options).end.notes)
