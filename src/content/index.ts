/// <reference lib="dom" preserve="true" />
// What a server imports from the package.
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  makeDraw,
  ownOf,
  type Draw,
  type Kind,
  type MoleculeOptions,
  type Options,
  type Renderer,
  type Result,
} from './draw.ts'
import {
  diagramAttributes,
  diagramChoiceOf,
  diagramLookOf,
  exactDiagram,
  faultOfDiagram,
  faultOfLook,
  faultOfNumber,
  idOf,
  isOn,
  lookOf,
  moleculeLookOf,
  numberOf,
  writtenSwitch,
  type DiagramFit,
  type DiagramLook,
  type Direction,
  type Look,
  type MoleculeLook,
} from './settings.ts'
import { decode, readTags, unknownCode, wordsIn } from './read-tags.ts'
import { clean, escape, kinds, longestName, longestWords, partsOf, textOf } from './safe.ts'

export type { DiagramFit, DiagramLook, Direction, Draw, Kind, Look, MoleculeLook, Options, Result }

/** The build writes the file of each renderer here. */
declare const RENDERERS: Partial<Record<Kind, string>>

/** The way from this file to the folder that the app serves. The build writes it. */
declare const CONTENT: string

/** The folder that the app serves. It holds content.css, content.js and the files that they need. */
const folder = join(import.meta.dirname, CONTENT)

/** Draws one source. It gives the drawing without the element around it, and says whether it is good. A wrong source never throws. */
export const draw: Draw = makeDraw(async (kind) => {
  const file = RENDERERS[kind]
  if (!file) throw new Error(`This version has no ${kind}`)
  return ((await import(pathToFileURL(join(folder, file)).href)) as { default: Renderer }).default
})

const said = new Set<string>()
/** The most warnings that one text gives. A person who writes many wrong numbers does not fill the log. */
const mostWarnings = 20
/** Writes a warning to the console, once. A server runs for a long time, so it does not remember more than some hundred. */
function warn(kind: Kind, warnings: string[], count = { left: mostWarnings }): void {
  for (const each of warnings) {
    if (count.left <= 0) return
    // One line, so nobody can write a false line in the log.
    const message = `<ubc-${kind}> ${each}`.replace(/[\0-\x1f\x7f-\x9f\u2028\u2029]+/g, ' ').slice(0, 500)
    if (said.has(message)) continue
    if (said.size > 500) said.clear()
    said.add(message)
    count.left--
    console.warn(message)
  }
}

/** The `id` of an equation, and the mark that says that we made it. src/content/numbers.ts reads both. */
const idAttributes = (number: string) => ` id="${escape(idOf(number))}" data-ubc-id="${escape(idOf(number))}"`

type Settings = Omit<Options, 'look'> & { look?: Look | MoleculeLook | DiagramLook; fit?: DiagramFit }

/** What a developer writes for `diagram()`. The attributes of `<ubc-diagram>` mean the same. */
export type DiagramOptions = {
  /** What a person calls the diagram. Every diagram needs one. People see it as the caption. */
  name: string
  /** What the drawing means, in your words. */
  describe?: string
  /** It has no list to open: for a label, a button or a projector. */
  brief?: boolean
  /** `figure`, the default, `key` or `board`. With none, it has the one of `data-diagrams` around it. `key` opens the list in words. */
  look?: DiagramLook
  /** The box where the reader is, by its id in the source. */
  current?: string
  /** The way a flowchart runs, in place of what the source says. */
  direction?: Direction
  /** A flowchart that is too wide runs down the page with `turn`, the default. With `scroll`, it keeps its form and scrolls. */
  fit?: DiagramFit
  /** The list in words starts open. `false` keeps it closed in the look `key`. */
  open?: boolean
  /** The words come before the drawing. */
  wordsFirst?: boolean
  /** `false` hides the name that people see. With `brief`, `true` shows it. */
  caption?: boolean
}
/** The look `key` shows its list. The styles cannot open one, so the HTML says it. */
const isListOpen = (open: unknown, look: unknown): boolean => writtenSwitch(open) ?? diagramLookOf(look) === 'key'
/** The attributes of the settings that only a diagram has. */
function attributesOfDiagram(own: Partial<Settings>): string {
  const onOrOff = (name: string, value: boolean | undefined) =>
    value === undefined ? '' : ` ${name}="${value ? '' : 'false'}"`
  const choice = (name: 'look' | 'direction' | 'fit') => {
    const value = diagramChoiceOf(name, own[name])
    return value && ` ${name}="${value}"`
  }
  const current = clean(own.current, longestName)
  return (
    choice('look') +
    (current && ` current="${escape(current)}"`) +
    choice('direction') +
    choice('fit') +
    onOrOff('open', writtenSwitch(own.open)) +
    (isOn(own.wordsFirst) ? ' words-first=""' : '') +
    onOrOff('caption', writtenSwitch(own.caption))
  )
}
/** `draw` warns for a direction. It does not know what only the styles read. */
const diagramFaults = (look: unknown, fit: unknown) =>
  [faultOfDiagram('look', look), faultOfDiagram('fit', fit)].filter(Boolean)

/** The settings that are only on or off. */
const switches: readonly string[] = ['block', 'brief', 'hydrogens', 'stereo', 'colors'] satisfies (keyof Options)[]
async function element(
  kind: Kind,
  source: string,
  options: Settings | undefined,
  names: (keyof Settings)[],
): Promise<string> {
  const own = ownOf(options)
  const { html, warnings, number } = await draw(
    kind,
    source,
    (kind === 'diagram' ? { ...own, open: isListOpen(own.open, own.look) } : own) as Options,
  )
  const isBlock = isOn(own.block)
  if (kind === 'formula') warnings.push(...[faultOfLook(own.look, isBlock)].filter(Boolean))
  if (kind === 'diagram') warnings.push(...diagramFaults(own.look, own.fit))
  warn(kind, warnings)
  const settings = names.map((name) => {
    if (switches.includes(name)) return isOn(own[name]) ? ` ${name}=""` : ''
    if (name === 'open') return own.open == null ? '' : ` open="${isOn(own.open) ? '' : 'false'}"`
    const words =
      name === 'number'
        ? isBlock && numberOf(own.number)
        : name === 'look'
          ? kind === 'molecule'
            ? moleculeLookOf(own.look)
            : isBlock && lookOf(own.look)
          : clean(own[name], name === 'name' ? longestName : longestWords)
    return words ? ` ${name}="${escape(words)}"` : ''
  })
  return `<ubc-${kind}${settings.join('')}${kind === 'diagram' ? attributesOfDiagram(own) : ''}${number ? idAttributes(number) : ''}>${html}</ubc-${kind}>`
}

/** Maths in LaTeX, as HTML. Put it in the page as it is. With `number: '2.2'`, a link to `#equation-2.2` finds it. Use each number once on a page. */
export const formula = (
  source: string,
  options?: { block?: boolean; describe?: string; number?: string; look?: Look },
): Promise<string> => element('formula', source, options, ['block', 'describe', 'number', 'look'])
/** A molecule in SMILES, as HTML. Put it in the page as it is. Each setting is the attribute of `<ubc-molecule>` with its name. A screen reader always says `describe`, so do not write the answer of a question in it. */
export const molecule = (
  source: string,
  options: { name: string; describe?: string; brief?: boolean; look?: MoleculeLook } & Omit<MoleculeOptions, 'look'>,
): Promise<string> =>
  element('molecule', source, options, [
    'name',
    'describe',
    'brief',
    'look',
    'mark',
    'hydrogens',
    'stereo',
    'colors',
    'caption',
    'open',
  ])
/** A diagram in Mermaid, as HTML. Put it in the page as it is. */
export const diagram = (source: string, options: DiagramOptions): Promise<string> =>
  element('diagram', source, options, ['name', 'describe', 'brief'])

/** The most tags that `drawIn` adds to one text. */
const mostPartsInText = 20_000
/** A molecule takes up to three times as long for each tag as other drawings, so its tags count more. The slowest ones together take about 5 seconds. */
const molecularWeight = 2.5
/** A source that is wrong gives few tags, but it can take as long as a good one. So it counts as this many. Short maths is quick. */
const partsOfFailure = (kind: Kind, source: string) => (kind === 'formula' ? Math.max(10, source.length / 10) : 1000)

/** The attributes that `drawIn` keeps: those that any element of ours can have, and then those of its kind. Every other one goes, with a warning. */
const common = [
  'name',
  'describe',
  'id',
  'class',
  'lang',
  'dir',
  'title',
  'slot',
  'hidden',
  'inert',
  'translate',
  'aria-hidden',
  'aria-describedby',
]
const kept: Record<Kind, readonly string[]> = {
  formula: [...common, 'block', 'number', 'look', 'data-formulas'],
  molecule: [...common, 'brief', 'look', 'mark', 'hydrogens', 'stereo', 'colors', 'caption', 'open', 'data-molecules'],
  diagram: [...common, ...diagramAttributes, 'data-diagrams'],
}
/** What `draw` gets for the settings that only a diagram has. */
function diagramOptions(settings: Map<string, string>): Options {
  const read = (name: string) => (settings.has(name) ? decode(settings.get(name)!) : undefined)
  return {
    direction: read('direction') as Direction,
    current: read('current') ?? '',
    wordsFirst: isOn(read('words-first')),
    open: isListOpen(read('open'), read('look')),
    caption: writtenSwitch(read('caption')),
  }
}
/** The settings that only a molecule has, from its attributes. `open` that is not there is not the same as `open="false"`. */
const settingsOfMolecule = (
  settings: Map<string, string>,
  read: (name: string) => string,
  has: (name: string) => boolean,
): MoleculeOptions => ({
  look: read('look') as MoleculeLook,
  mark: read('mark'),
  caption: read('caption'),
  hydrogens: has('hydrogens'),
  stereo: has('stereo'),
  colors: has('colors'),
  ...(settings.has('open') && { open: has('open') }),
})
/** A value goes back as it was written, so a browser reads the same words. Only what could end it gets a code. */
const quoted = (value: string) => value.replace(/["<>]/g, escape)

/**
 * Draws each of our three elements in a text. An equation with a number gets its `id`, and a look its exact name.
 * The text is HTML that starts outside a tag. What is not one of our elements with only words in it stays as it is, and so does all that is
 * in a comment, in a script, or in the value of an attribute. Of an element that it draws, it keeps the attributes in `kept`.
 * A server that takes texts from people limits their length before this, and gives the text of each person in a call of its own: the limit of
 * drawings is for one call.
 */
export async function drawIn(html: string): Promise<string> {
  const text = textOf(html)
  const { tags, stop } = readTags(text)
  const rest = stop ? text.slice(stop.at) : ''
  const count = { left: mostWarnings }
  const done: string[] = []
  let at = 0
  let parts = 0
  /** The ids that the text has already. They stay. */
  const ids = new Set<string>()
  /** The equations that need an id, and the place in `done` for it. */
  const places: { number: string; rank: number; at: number }[] = []
  for (const [i, tag] of tags.entries()) {
    const kind = kinds.find((each) => tag.name === `ubc-${each}`)
    const close = tags[i + 1]
    const id = decode(tag.attributes.get('id') ?? '')
    if (id && (!kind || tag.isEnd)) {
      if (!tag.isEnd) ids.add(id)
    }
    if (!kind || tag.isEnd) continue
    const isPair = !!close?.isEnd && close.name === tag.name
    const written = isPair ? text.slice(tag.end, close.start) : ''
    const source = wordsIn(written)
    const fault = tag.inside
      ? `is directly in <${tag.inside}>, where a browser shows no drawing. Put it around the <${tag.inside}>, or after it.`
      : close && close.isEnd && !isPair
        ? 'has no end tag, so drawIn leaves it as it is.'
        : // What a server drew begins with one of these. Any other tag comes from LaTeX such as `x<y`.
          close && !isPair && !['span', 'div', 'math'].includes(close.name)
          ? `holds <${/^[\w-]{1,20}/.exec(close.name)![0]}>, so drawIn leaves it as it is. In its text, write &lt; for <.`
          : source.trim() && parts > mostPartsInText
            ? 'is in a text with too many drawings, so the last ones stay as source.'
            : ''
    if (fault) warn(kind, [fault], count)
    if (fault || !source.trim()) {
      if (id) ids.add(id)
      continue
    }
    const settings = new Map(tag.attributes)
    const read = (name: string) => decode(settings.get(name) ?? '')
    const has = (name: string) => settings.has(name) && isOn(read(name))
    const isBlock = has('block')
    const {
      html: drawing,
      ok,
      warnings,
      number,
    } = await draw(kind, source, {
      name: read('name'),
      describe: read('describe'),
      brief: has('brief'),
      block: isBlock,
      number: read('number'),
      ...(kind === 'diagram'
        ? diagramOptions(settings)
        : kind === 'molecule' && settingsOfMolecule(settings, read, has)),
    })
    // An element that was in a page can have an id of ours from there.
    const isOurs = kind === 'formula' && !!id && id === read('data-ubc-id')
    settings.delete('data-ubc-id')
    if (isOurs) settings.delete('id')
    else if (id) ids.add(id)
    if (kind === 'molecule' && moleculeLookOf(read('look'))) settings.set('look', moleculeLookOf(read('look')))
    if (kind === 'formula') {
      const written = settings.has('look') ? read('look') : undefined
      const look = lookOf(written)
      warnings.push(...[faultOfLook(written, isBlock)].filter(Boolean))
      if (look) settings.set('look', look)
      if (number && (isOurs || !settings.has('id')))
        places.push({
          number,
          rank: (tag.isInNoscript ? 2 : 0) + (numberOf(read('number')) ? 0 : 1),
          at: done.length + 2,
        })
    }
    if (kind === 'diagram') {
      warnings.push(...diagramFaults(read('look'), read('fit')))
      exactDiagram(settings)
    }
    const code = unknownCode(written)
    if (code) warnings.push(`has the code ${code}, which drawIn does not know. Write the character itself.`)
    const gone = [...settings.keys()].filter((name) => !kept[kind].includes(name))
    if (gone.length)
      warnings.push(
        `loses ${gone.slice(0, 5).join(', ')} in drawIn, which keeps only the attributes that it knows. Put it on an element around this one.`,
      )
    warn(kind, warnings, count)
    parts += ok ? partsOf(drawing) * (kind === 'molecule' ? molecularWeight : 1) : partsOfFailure(kind, source)
    const attributes = [...settings]
      .filter(([name]) => kept[kind].includes(name))
      .map(([name, value]) => ` ${name}${value && `="${quoted(value)}"`}`)
    done.push(text.slice(at, tag.start), `<ubc-${kind}${attributes.join('')}`, '', '>', drawing, `</ubc-${kind}>`)
    at = close!.end
  }
  const missed = kinds.find((kind) => rest.toLowerCase().includes(`<ubc-${kind}`))
  if (stop && missed) warn(missed, [`stays as source after "${rest.slice(0, 40)}", because ${stop.why}.`])
  // The same rule as in src/content/numbers.ts: the attribute `number` before a \tag, then the first. One in a noscript comes last.
  for (const { number, at } of places.sort((a, b) => a.rank - b.rank)) {
    // After a stop, nobody knows which of the words is an id.
    if (ids.has(idOf(number)) || rest.includes(idOf(number))) warn('formula', [faultOfNumber(number)], count)
    else done[at] = idAttributes(number)
    ids.add(idOf(number))
  }
  return done.join('') + text.slice(at)
}
