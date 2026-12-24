// What a server imports from the package.
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { makeDraw, ownOf, type Draw, type Kind, type Options, type Renderer, type Result } from './draw.ts'
import { diagramAttributes, diagramChoiceOf, exactDiagram, diagramLookOf, faultOfDiagram, faultOfLook, faultOfNumber, idOf, isOn, lookOf, numberOf, writtenSwitch, type DiagramFit, type DiagramLook, type Direction, type Look } from './settings.ts'
import { clean, escape, longestName, longestWords, partsOf, textOf, unescape } from './safe.ts'

export type { DiagramFit, DiagramLook, Direction, Draw, Kind, Look, Options, Result }

/** The build writes the file of each renderer here. */
declare const RENDERERS: Partial<Record<Kind, string>>

/** The folder to serve. It holds content.css, content.js and the files that they need. */
export const contentDir: string = join(import.meta.dirname, 'content')

/** Draws one source. It gives the drawing without the element around it, and says whether it is good. A wrong source never throws. */
export const draw: Draw = makeDraw(async (kind) => {
  const file = RENDERERS[kind]
  if (!file) throw new Error(`This version has no ${kind}`)
  return ((await import(pathToFileURL(join(contentDir, file)).href)) as { default: Renderer }).default
})

const said = new Set<string>()
/** Writes a warning to the console, once. A server runs for a long time, so it does not remember more than some hundred. */
function warn(kind: Kind, warnings: string[]): void {
  for (const each of warnings) {
    const message = `<ubc-${kind}> ${clean(each, longestWords)}` // it can have words of a person, who could write a line of a log
    if (said.has(message)) continue
    if (said.size > 500) said.clear()
    said.add(message)
    console.warn(message)
  }
}

/** The `id` of an equation, and the mark that says that we made it. src/numbers.ts reads both. */
const idAttributes = (number: string) => ` id="${escape(idOf(number))}" data-ubc-id="${escape(idOf(number))}"`

type Settings = Options & { look?: Look | DiagramLook; fit?: DiagramFit }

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
  const onOrOff = (name: string, value: boolean | undefined) => (value === undefined ? '' : ` ${name}="${value ? '' : 'false'}"`)
  const choice = (name: 'look' | 'direction' | 'fit') => { const value = diagramChoiceOf(name, own[name]); return value && ` ${name}="${value}"` }
  const current = clean(own.current, longestName)
  return choice('look') + (current && ` current="${escape(current)}"`) + choice('direction') + choice('fit')
    + onOrOff('open', writtenSwitch(own.open)) + (isOn(own.wordsFirst) ? ' words-first=""' : '') + onOrOff('caption', writtenSwitch(own.caption))
}
/** `draw` warns for a direction. It does not know what only the styles read. */
const diagramFaults = (look: unknown, fit: unknown) => [faultOfDiagram('look', look), faultOfDiagram('fit', fit)].filter(Boolean)

async function element(kind: Kind, source: string, options: Settings | undefined, names: (keyof Settings)[]): Promise<string> {
  const own = ownOf(options)
  const { html, warnings, number } = await draw(kind, source, kind === 'diagram' ? { ...own, open: isListOpen(own.open, own.look) } : own)
  const isBlock = isOn(own.block)
  if (kind === 'formula') warnings.push(...[faultOfLook(own.look, isBlock)].filter(Boolean))
  if (kind === 'diagram') warnings.push(...diagramFaults(own.look, own.fit))
  warn(kind, warnings)
  const settings = names.map((name) => {
    if (name === 'block' || name === 'brief') return isOn(own[name]) ? ` ${name}=""` : ''
    const words = name === 'number' ? isBlock && numberOf(own.number) : name === 'look' ? isBlock && lookOf(own.look)
      : clean(own[name], name === 'name' ? longestName : longestWords)
    return words ? ` ${name}="${escape(words)}"` : ''
  })
  return `<ubc-${kind}${settings.join('')}${kind === 'diagram' ? attributesOfDiagram(own) : ''}${number ? idAttributes(number) : ''}>${html}</ubc-${kind}>`
}

/** Maths in LaTeX, as HTML. Put it in the page as it is. With `number: '2.2'`, a link to `#equation-2.2` finds it. Use each number once on a page. */
export const formula = (source: string, options?: { block?: boolean; describe?: string; number?: string; look?: Look }): Promise<string> => element('formula', source, options, ['block', 'describe', 'number', 'look'])
/** A molecule in SMILES, as HTML. Put it in the page as it is. */
export const molecule = (source: string, options: { name: string; describe?: string; brief?: boolean }): Promise<string> => element('molecule', source, options, ['name', 'describe', 'brief'])
/** A diagram in Mermaid, as HTML. Put it in the page as it is. */
export const diagram = (source: string, options: DiagramOptions): Promise<string> => element('diagram', source, options, ['name', 'describe', 'brief'])

/** The most tags that `drawIn` adds to one text. */
const mostPartsInText = 20_000
/** One of our elements, as `markdownToHtml` writes it: the tag, one escaped text, the end tag. An element that holds a drawing is not this. */
const elements = /<ubc-(formula|molecule|diagram)((?: [a-z-]+(?:="[^"<>]*")?)*)>([^<]*)<\/ubc-\1>/g

/** The attributes that `drawIn` keeps: those that any element of ours can have, and then those of its kind. Every other one goes.
 * `id` can come back beside them: see `places` below. */
const common = ['name', 'describe', 'id', 'class', 'lang', 'dir', 'title']
const kept: Record<Kind, readonly string[]> = {
  formula: [...common, 'block', 'number', 'look', 'data-formulas'],
  molecule: [...common, 'brief'],
  diagram: [...common, ...diagramAttributes, 'data-diagrams'],
}
/** The start of a tag, written new from the settings that were read. Never search in HTML that is written: a value can look like an attribute. */
const tagOf = (kind: Kind, settings: Map<string, string>) =>
  `<ubc-${kind}${[...settings].filter(([name]) => kept[kind].includes(name)).map(([name, value]) => ` ${name}${value && `="${escape(value)}"`}`).join('')}`

/**
 * Draws each of our three elements in a text, and changes nothing else. An equation with a number gets its `id`, and a look its exact name.
 * It takes the output of `markdownToHtml`. It is not a reader of any HTML: it also finds an element in a comment or a script.
 */
export async function drawIn(html: string): Promise<string> {
  const text = textOf(html)
  const done: string[] = []
  let at = 0
  let parts = 0
  /** The ids that the text has already. They stay. */
  const ids = new Set<string>()
  const findIds = (html: string) => { for (const [, , id = ''] of html.matchAll(/\sid\s*=\s*(["']?)(equation-[^"'<>\s]*)\1/gi)) ids.add(unescape(id)) }
  /** The equations that need an id, and the place in `done` for it. */
  const places: { number: string; isWritten: boolean; at: number }[] = []
  for (const found of text.matchAll(elements)) {
    const [all, name, attributes = '', source = ''] = found
    if (!source.trim()) continue
    const kind = name as Kind
    if (parts > mostPartsInText) {
      warn(kind, ['is in a text with too many drawings, so the last ones stay as source.'])
      break
    }
    const settings = new Map<string, string>()
    // Of two with one name, a browser takes the first.
    for (const [, each = '', value = ''] of attributes.matchAll(/ ([a-z-]+)(?:="([^"]*)")?/g)) if (!settings.has(each)) settings.set(each, unescape(value))
    const isBlock = isOn(settings.get('block') ?? false)
    const { html: drawing, warnings, number } = await draw(kind, unescape(source), {
      name: settings.get('name') ?? '', describe: settings.get('describe') ?? '', brief: isOn(settings.get('brief') ?? false), block: isBlock, number: settings.get('number') ?? '',
      ...(kind === 'diagram' && {
        direction: settings.get('direction') as Direction, current: settings.get('current') ?? '', wordsFirst: isOn(settings.get('words-first')),
        open: isListOpen(settings.get('open'), settings.get('look')), caption: writtenSwitch(settings.get('caption')),
      }),
    })
    const before = text.slice(at, found.index)
    findIds(before)
    // An element that was in a page can have an id of ours from there.
    const isOurs = kind === 'formula' && settings.has('id') && settings.get('id') === settings.get('data-ubc-id')
    if (isOurs) settings.delete('id')
    else if (settings.has('id')) ids.add(settings.get('id')!)
    if (kind === 'formula') {
      const look = lookOf(settings.get('look'))
      warnings.push(...[faultOfLook(settings.get('look'), isBlock)].filter(Boolean))
      if (look) settings.set('look', look)
      if (number && (isOurs || !settings.has('id'))) places.push({ number, isWritten: !!numberOf(settings.get('number')), at: done.length + 2 })
    }
    if (kind === 'diagram') {
      exactDiagram(settings)
      warnings.push(...diagramFaults(settings.get('look'), settings.get('fit')))
    }
    warn(kind, warnings)
    parts += partsOf(drawing)
    done.push(before, tagOf(kind, settings), '', '>', drawing, `</ubc-${kind}>`)
    at = found.index + all.length
  }
  findIds(text.slice(at))
  // The same rule as in src/numbers.ts: the attribute `number` before a \tag, then the first.
  for (const { number, at } of places.sort((a, b) => Number(b.isWritten) - Number(a.isWritten))) {
    if (ids.has(idOf(number))) warn('formula', [faultOfNumber(number)])
    else done[at] = idAttributes(number)
    ids.add(idOf(number))
  }
  return done.join('') + text.slice(at)
}
