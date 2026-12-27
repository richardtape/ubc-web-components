// Diagrams from Mermaid. A page cannot tell a server how wide it is, so one diagram can have up to three drawings: as the author wrote it,
// downwards, and downwards with narrow boxes. The styles show the one that fits, by the classes that `write` gives them.
// This file knows nothing of the looks.
import type { Drawing, Mistake } from './draw.ts'
import { draw, read, type Form, type List, type Read, type Way } from './mermaid.ts'
import { rewrite, type Marked, type Picture } from './mermaid-svg.ts'
import { escape, longest, mostParts, partsOf } from './safe.ts'
import { boxesOf, madeNameOf, wordsOf, type Models, type Type } from './words.ts'

/** The rules of the looks. The build and content.js take them from here. */
export { diagramStyles as styles } from './diagram-styles.ts'

type Options = { block: boolean; brief: boolean; direction?: string; current?: string }

const ways: Record<string, Way> = { down: 'TB', up: 'BT', right: 'LR', left: 'RL' }
/** The widths, in em, at which the styles can change to another drawing. */
export const steps = [15, 20, 25, 30, 35, 40, 45, 50, 55, 60]
/** What `draw` puts around the drawings and the words: its own tags, and the name and the description of the author. */
const frame = { parts: 60, length: 40_000 }
/** What `draw` allows for the drawings, when the words have this many tags and characters. */
export const roomBeside = (words: string) => ({
  parts: mostParts.diagram - frame.parts - partsOf(words),
  length: longest - frame.length - words.length,
})

/** `notAllowed` refuses a drawing with a side of 1,250em. */
const largest = 19_990

/** The widest drawing of another type that gets a narrow one. */
const widest = 4000

/** For a narrow place. The padding is small, because the measurer gives each line room already. 20 boxes in groups are 340 units wide. */
const narrow = { flowchart: { nodeSpacing: 16, rankSpacing: 28, padding: 3, wrappingWidth: 88, minNodeWidth: 40 } }
const narrowSequence = (width: number) => ({
  sequence: { showSequenceNumbers: true, mirrorActors: false, actorMargin: 14, width, messageMargin: 26, wrap: true },
})
/** The width of most phones, less the room around a drawing. */
const phone = 340

/** The shapes of a question. The words of its arrows are the answers. */
const questions = /^(?:diam|decision|diamond|question|choice)$/

/** What each type draws, and a drawing with none of it is empty. Groups, starts, ends and notes can stand alone. */
const thingsIn: Record<Type, List[]> = {
  flowchart: ['vertices', 'subgraphs'],
  sequence: ['participants'],
  state: ['states'],
  class: ['classes', 'notes', 'namespaces'],
  er: ['entities', 'subgraphs'],
}

type One = Picture & { name: 'written' | 'turned' | 'narrow' }

/** Letters of languages with no spaces between words. A line can end after each of them. */
const alone =
  /([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}\u3000-\u303f\uff00-\uffef])/gu
/** What a line must not cut: words, with the signs that stand on them. A line can end after a hyphen and a slash. */
const wordsIn = (lines: string[]) =>
  lines
    .flatMap((each) => each.replace(alone, ' $1 ').replace(/[-/]/g, '$& ').split(/\s+/))
    .filter(Boolean)
    .sort()
    .join(' ')

/** All drawings of a source, the widest first. Each is at least a tenth narrower than the one before it. */
async function drawings(
  { type, own, model }: Read,
  boxes: Marked[],
  way: Way | undefined,
): Promise<{ all: One[]; warnings: string[] }> {
  const notes: string[] = []
  const one = async (name: One['name'], form: Form): Promise<One | undefined> => {
    const made = await draw(own, form)
    if (!made) return
    notes.push(...made.warnings)
    return { name, ...rewrite(made.svg, boxes) }
  }
  const written = await one('written', { way })
  if (!written) return { all: [], warnings: notes }
  const all = [written]
  /** Takes a drawing when it is worth it, and when it cuts no word that the first one has as a whole. */
  const take = (next: One | undefined) => {
    const isGood = next && next.width <= all.at(-1)!.width * 0.9 && wordsIn(next.lines) === wordsIn(written.lines)
    if (isGood) all.push(next)
    return isGood
  }
  if (written.width <= steps[0]! * 16) return { all, warnings: notes }
  // Only a flowchart becomes much narrower. A very wide one of another type costs time, and is still too wide.
  if (type !== 'flowchart' && written.width > widest) return { all, warnings: notes }
  if (type === 'sequence') {
    for (const width of [84, 100, 120, 140]) if (take(await one('narrow', { config: narrowSequence(width) }))) break
  } else {
    // Only the model of a sequence has no direction.
    if (/LR|RL/.test(way ?? model.direction!)) take(await one('turned', { way: 'TB', isDown: true }))
    take(
      await one('narrow', {
        way: /BT/.test(way ?? model.direction!) ? 'BT' : 'TB',
        isDown: true,
        width: phone,
        config: narrow,
      }),
    )
  }
  return { all, warnings: notes }
}

const em = (units: number) => `${Math.round((units / 16) * 100) / 100}em`
/** The first step that holds a drawing. A drawing that is wider than all of them has none. */
const stepOf = ({ width }: Picture) => steps.find((each) => each * 16 >= width)

/** The drawings as HTML, with the classes that show exactly one of them at each width. When not all fit in the room, the one in the middle goes
 * first, and never the narrowest: it is the one for a phone. When not even that one fits, it gives nothing. */
export function write(given: readonly One[], room = roomBeside('')): string {
  let all = [...given]
  // A drawing needs a step of its own, or it never shows.
  all = all.filter(
    (each, at) => at === 0 || at === all.length - 1 || (stepOf(each) && stepOf(each) !== stepOf(all[at - 1]!)),
  )
  const isOver = () =>
    all.reduce((sum, each) => sum + each.parts, 0) > room.parts ||
    all.reduce((sum, each) => sum + each.inside.length + 300, 0) > room.length
  while (all.length && isOver()) all.splice(all.length > 2 ? 1 : 0, 1)
  const isTooWide = all.length > 1 && !stepOf(all[0]!)
  return all
    .map((each, at) => {
      const names = ['pic', each.name]
      const before = at > 0 ? stepOf(all[at - 1]!) : undefined
      if (at === 0 && isTooWide) names.push('too-wide')
      else if (at < all.length - 1) names.push(`from-${stepOf(each)}`)
      if (before) names.push(`below-${before}`)
      return `<svg xmlns="http://www.w3.org/2000/svg" class="${names.map((name) => `ubc-dia-${name}`).join(' ')}" viewBox="${each.x} ${each.y} ${each.width} ${each.height}" width="${em(each.width)}" height="${em(each.height)}">${each.inside}</svg>`
    })
    .join('')
}

export default async function diagram(
  source: string,
  { direction = '', current = '' }: Options,
): Promise<Drawing | Mistake> {
  const found = await read(source)
  if ('mistake' in found) return found
  const { type, model } = found
  const warnings = [...found.warnings]

  const boxes = boxesOf(type, model)
  if (!thingsIn[type].some((each) => model[each]!.length)) return { mistake: 'there is nothing to draw' }
  const here = current ? boxes.find(({ id }) => id === current) : undefined
  if (current && !here)
    warnings.push(
      type === 'sequence'
        ? 'has current, and a sequence has no box where a reader can be.'
        : `has no box "${current}" for current. Write the id of a box, as it is in the source.`,
    )
  const way = Object.hasOwn(ways, direction) ? ways[direction] : undefined
  if (way && type !== 'flowchart') warnings.push('has a direction, and only a flowchart can have one.')

  // The words that the author wrote for a box. Mermaid does not show them in a small circle or a bar.
  const names = new Map<string, string>()
  const asks = new Set<string>()
  for (const { id, text, type: shape } of type === 'flowchart' ? (model as Models['flowchart']).vertices : []) {
    if (text !== id) names.set(id, text)
    if (shape && questions.test(shape)) asks.add(id)
  }
  for (const { id, kind } of type === 'state' ? (model as Models['state']).states : [])
    if (kind === 'choice') asks.add(id)
  const marked = boxes.map(
    ({ id, number, marks }): Marked => ({
      id,
      name: names.get(id) ?? '',
      number,
      marks,
      isHere: id === here?.id,
      isQuestion: asks.has(id),
    }),
  )
  const told = wordsOf(type, model, { current: here?.id ?? '' })
  if ('missing' in told)
    warnings.push(
      `has something that we cannot say in words: ${told.missing}. The reader gets the source in place of the list.`,
    )
  const words =
    'html' in told
      ? told.html
      : `<p>${escape('We could not write this diagram as a list. Here is its source:')}</p><p><code class="ubc-dia-source">${escape(source)}</code></p>`
  const made = await drawings(found, marked, type === 'flowchart' ? way : undefined)
  const all = made.all.filter(({ width, height }) => Math.max(width, height) < largest)
  const html = write(all, roomBeside(words))
  if (!html) return { mistake: 'it is too large to draw' }
  const silent = all[0]!.silent[0]
  if (silent)
    warnings.push(`has a shape that shows no words, so nobody sees "${silent}" in the drawing. Write another shape.`)
  return {
    html,
    words,
    madeName: madeNameOf(type, model),
    name: found.name,
    describe: found.describe,
    warnings: [...new Set([...warnings, ...made.warnings])],
  }
}
