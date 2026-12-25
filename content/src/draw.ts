// Draws a source: it asks a renderer, puts the words beside the drawing, and looks at the result before anyone gets it.
// A server and a page use this same code. Only the way to load a renderer is different.
import { clean, cleanSource, escape, inspect, kinds, limits, longestName, longestWords, mostParts, notAllowed, numberOf, partsOf, problem, sentence, textOf, type Kind } from './safe.ts'
import { directionOf, faultOfDiagram, isOn, writtenSwitch, type Direction } from './settings.ts'
import { lookStyles } from './look-styles.ts'
import { blocks, shared } from './styles.ts'

export type { Kind }
export { fitOnStage } from './fit.ts'

/** The rules of what is inside a shadow root, for each kind, and those of the looks. A wrong source needs them too, when no renderer is there. */
export const styles: Readonly<Record<Kind | 'look', string>> = {
  formula: shared.parts, molecule: shared.parts + blocks.molecule.parts, diagram: shared.parts + blocks.diagram.parts, look: lookStyles.host + lookStyles.parts,
}

/** What a renderer makes. */
export type Drawing = {
  /** The drawing. `notAllowed` in safe.ts says what it can hold. Every word of the source in it went through `escape`. */
  html: string
  /** The same facts as a list, in HTML. Molecules and diagrams have it. */
  words?: string
  /** A name that we made from the drawing, such as "Flowchart, 4 steps". It is plain text. */
  madeName?: string
  /** The name and the description that the author wrote in the source, as plain text. */
  name?: string
  describe?: string
  /** What the reader should know about the drawing, as plain text. Diagrams have it. */
  note?: string
  /** The text of a \tag, as plain text. Maths has it. */
  number?: string
  /** What the author should know, each a sentence that starts after the tag: "has a colour that we ignore." */
  warnings?: string[]
}
/** A source that is wrong. `mistake` is a sentence in our words, as plain text, with no full stop. An empty one says "It has a mistake.", or "Line 2 has a mistake."
 * `number` is the text of a \tag, so that a link to wrong maths works too. */
export type Mistake = { mistake: string; line?: number; number?: string
  /** A file of the library did not load. The source can be right, so the reader sees that, and the next try loads the file again. */
  late?: boolean }
/** What a renderer gets beside the source. `direction` and `current` are for diagrams, and '' when nobody wrote them. */
export type RendererOptions = { block: boolean; brief: boolean; direction: Direction | ''; current: string }
/** `src/<kind>.ts` has one as its default export. The source is clean, not empty, and inside the limit of its kind. It can throw: then the reader sees "It has a mistake." */
export type Renderer = (source: string, options: RendererOptions) => Drawing | Mistake | Promise<Drawing | Mistake>

export type Options = {
  /** What a person calls this drawing. Molecules and diagrams need it. */
  name?: string
  /** What the drawing means, in the author's words. */
  describe?: string
  /** The drawing is in a label, a button or a projector page: it has no list to open. */
  brief?: boolean
  /** Maths on a line of its own. */
  block?: boolean
  /** The number of maths on a line of its own, such as 2.2. It wins over a \tag in the source. */
  number?: string
  // The settings of a diagram. What only the styles read, its look and its fit, is not here.
  /** The way a flowchart runs, in place of what the source says. */
  direction?: Direction
  /** The box where the reader is, by its id in the source. */
  current?: string
  /** Whether people see the name beside the drawing. With `brief` they do not, unless this is on. */
  caption?: boolean
  /** The list in words starts open. */
  open?: boolean
  /** The words come before the drawing. */
  wordsFirst?: boolean
}
export type Result = {
  html: string
  ok: boolean
  /** Why it could not draw. It is there when `ok` is false. */
  message?: string
  /** The renderer did not load, and another try can work. */
  isLate?: boolean
  /** The number that the equation shows. It is clean. */
  number?: string
  /** For the developer, not for the reader. */
  warnings: string[]
}
export type Draw = (kind: Kind, source: string, options?: Options) => Promise<Result>

const notLoaded = 'the part that draws it did not load'
const nothing = 'there is nothing to draw'
/** The faults of `inspect` that a right source can have. */
const sizes = new Set(['very long HTML', 'a drawing that is slow to draw', 'a drawing that is too tall'])
/** How long a renderer can wait for its own files, in ms. A drawing that has begun cannot be stopped. */
const longestWait = 10_000

/** Only the own values, each read once. What other code put on every object does not count. */
export function ownOf<T extends object>(data: T | null | undefined): Partial<T> {
  try { return Object.assign(Object.create(null), typeof data === 'object' ? data : undefined) } catch { return Object.create(null) } // a value can throw when it is read
}

const pause = () => new Promise<void>((done) => {
  if (typeof setImmediate === 'function') return void setImmediate(done)
  const { port1, port2 } = new MessageChannel()
  port1.onmessage = () => { port1.close(); done() }
  port2.postMessage(0)
})
let lastPause = 0
let queue = Promise.resolve()
/** Waits for the drawings that asked before. After 12 ms of work, everything else on the page or the server gets a turn. */
const turn = () => (queue = queue.then(async () => {
  if (performance.now() - lastPause < 12) return
  await pause()
  lastPause = performance.now()
}))

const unchecked = `<p class="ubc-made" lang="en">${escape("This text was made from the drawing's source. No person has checked it.")}</p>`
const span = (name: string, html: string) => `<span class="${name}">${html}</span>`
/** Maths on a line of its own, right or wrong. The styles of each look need exactly this. */
const equation = (number: string, html: string) =>
  span('ubc-equation', (number && span('ubc-number', `<span class="ubc-word" lang="en">Equation </span>${escape(number)}`)) + html)

function assemble(kind: Kind, drawing: Drawing, options: Options, number: string): { html: string; warnings: string[] } {
  const warnings = [...(drawing.warnings ?? [])]
  const describe = clean(options.describe, longestWords) || clean(drawing.describe, longestWords)
  if (kind === 'formula') {
    // The MathML is the content, so there is no name. It has only spans, because it can stand in a paragraph.
    const html = options.block ? equation(number, span('ubc-scroll', span('ubc-line', drawing.html))) : drawing.html
    return { html: html + (describe && span('ubc-voice', escape(describe))), warnings }
  }
  const given = clean(options.name, longestName) || clean(drawing.name, longestName)
  if (!given) warnings.push(`has no name. Write <ubc-${kind} name="…"> with a name that a person knows.`)
  const name = escape(given || clean(drawing.madeName, longestName) || `A ${kind}`)
  const picture = `<div class="ubc-drawing" role="img" aria-label="${name}">${drawing.html}</div>`
  const words = drawing.words ?? ''
  if (options.brief && !describe) warnings.push('has no describe, so a screen reader reads the whole list. Write a short describe="…".')
  if (options.brief && kind !== 'diagram') {
    return { html: `${picture}<div class="ubc-voice">${describe ? escape(describe) : words}</div>`, warnings }
  }
  const list = words && `<details class="ubc-words"${kind === 'diagram' && options.open ? ' open=""' : ''}><summary><span lang="en">Read as text:</span> ${name}</summary>`
    + `${unchecked}${words}</details>`
  if (kind === 'diagram') {
    const note = escape(clean(drawing.note, longestWords))
    const caption = given && (options.caption ?? !options.brief) ? `<p class="ubc-caption">${name}</p>` : ''
    const inside = options.brief ? [describe ? escape(describe) : words && unchecked + words, note && `<span lang="en">${note}</span>`].filter(Boolean).join(' ')
      : (describe && `<p class="ubc-describe">${escape(describe)}</p>`) + (note && `<p class="ubc-note" lang="en">${note}</p>`) + list
    const side = inside && `<div class="${options.brief ? 'ubc-voice' : 'ubc-side'}">${inside}</div>`
    const scroll = `<div class="ubc-scroll">${picture}</div>`
    return { html: `<div class="ubc-diagram-all">${caption}${options.wordsFirst ? side + scroll : scroll + side}</div>`, warnings }
  }
  return { html: `<div class="ubc-scroll">${picture}</div>${describe && `<p class="ubc-describe">${escape(describe)}</p>`}${list}`, warnings }
}

/** Makes `draw`. `load` gets the renderer of a kind. */
export function makeDraw(load: (kind: Kind) => Promise<Renderer>): Draw {
  const loaded = new Map<Kind, Promise<Renderer>>()
  const rendererOf = (kind: Kind) => {
    let renderer = loaded.get(kind)
    if (!renderer) {
      renderer = load(kind)
      loaded.set(kind, renderer)
      renderer.catch(() => loaded.delete(kind)) // so the next drawing tries again
    }
    return renderer
  }

  return async (kind, source, given) => {
    if (!kinds.includes(kind)) throw new TypeError('draw needs formula, molecule or diagram as its first value')
    // Also a source that fails takes time, so each waits for its turn.
    await turn()
    const options = ownOf(given)
    const block = isOn(options.block)
    const brief = isOn(options.brief)
    const all = textOf(source)
    const isEquation = kind === 'formula' && block
    const notes: string[] = []
    let number = ''
    /** Takes the first number that is good. */
    const take = (value: unknown) => {
      if (kind !== 'formula' || !textOf(value).trim()) return
      const good = numberOf(value)
      if (!block) notes.push('has a number, but no block, so the number does nothing. Write block.')
      else if (!good) notes.push(`has a number that we cannot show: "${clean(value, 40)}". Write at most 12 letters and digits, such as 2.2. It can have . and - after the first one.`)
      else number ||= good
    }
    take(options.number)
    const direction = kind === 'diagram' ? directionOf(options.direction) : ''
    const current = kind === 'diagram' ? clean(options.current, longestName) : ''
    if (kind === 'diagram') notes.push(...[faultOfDiagram('direction', options.direction)].filter(Boolean))
    const failed = (reason: string, line?: number): Result => {
      const html = problem(kind, all, reason, { line, isInLine: !block })
      return { html: isEquation ? equation(number, html) : html, ok: false, message: sentence(reason, line), warnings: notes.map((each) => clean(each, longestWords)), ...(number && { number }) }
    }
    // Before anything else reads it, so a very long text costs nothing.
    if (all.length > limits[kind]) return failed(`it is longer than ${limits[kind].toLocaleString('en')} characters`)
    const own = cleanSource(all)
    if (!clean(own.replace(/[\p{Cf}\p{Default_Ignorable_Code_Point}]/gu, ''))) return failed(nothing)

    let render: Renderer
    try { render = await rendererOf(kind) } catch { return { ...failed(notLoaded), isLate: true } }
    try {
      const begun = render(own, { block, brief, direction, current }) // before the timer, because it can throw at once
      let timer: unknown
      const late = new Promise<undefined>((done) => { timer = setTimeout(done, longestWait) })
      const made = await Promise.race([begun, late]).finally(() => clearTimeout(timer as number))
      const drawing = ownOf<Partial<Drawing & Mistake>>(made)
      if (made === undefined || drawing.late) return { ...failed(notLoaded), isLate: true }
      take(drawing.number)
      if (drawing.mistake !== undefined) return failed(clean(drawing.mistake, longestName).replace(/\.$/, ''), drawing.line)
      if (typeof drawing.html !== 'string') return failed('')
      const { html, warnings } = assemble(kind, drawing as Drawing, Object.assign(options, { block, brief, open: isOn(options.open), wordsFirst: isOn(options.wordsFirst), caption: writtenSwitch(options.caption) }), number)
      if (partsOf(html) > mostParts[kind]) return failed('it makes too many parts')
      // The drawing alone, so it cannot close a tag of ours. Then all of it, with the words.
      const { faults, isEmpty } = inspect(drawing.html, kind, true)
      if (kind !== 'formula') faults.push(...inspect(drawing.words ?? '', kind, true).faults)
      faults.push(...notAllowed(html, kind))
      if (faults.length) return { ...failed(faults.every((each) => sizes.has(each)) ? 'it is too large to draw' : ''), warnings: [...notes, clean(`has a drawing that is not safe to show: ${[...new Set(faults)].join('; ')}.`, longestWords)] }
      if (isEmpty) return failed(nothing)
      return { html, ok: true, warnings: [...notes, ...warnings].map((each) => clean(each, longestWords)), ...(number && { number }) }
    } catch {
      // A library can throw anything here, also "too much recursion". Its words are for its developers.
      return failed('')
    }
  }
}
