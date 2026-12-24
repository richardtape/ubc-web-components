// What a server imports from the package.
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { makeDraw, ownOf, type Draw, type Kind, type MoleculeOptions, type Options, type Renderer, type Result } from './draw.ts'
import { faultOfLook, faultOfNumber, idOf, isOn, lookOf, moleculeLookOf, numberOf, type Look, type MoleculeLook } from './settings.ts'
import { clean, escape, longestName, longestWords, partsOf, textOf, unescape } from './safe.ts'

export type { Draw, Kind, Look, MoleculeLook, Options, Result }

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
    const message = `<ubc-${kind}> ${each}`
    if (said.has(message)) continue
    if (said.size > 500) said.clear()
    said.add(message)
    console.warn(message)
  }
}

/** The `id` of an equation, and the mark that says that we made it. src/numbers.ts reads both. */
const idAttributes = (number: string) => ` id="${escape(idOf(number))}" data-ubc-id="${escape(idOf(number))}"`

/** The settings that are only on or off. */
const switches: readonly string[] = ['block', 'brief', 'hydrogens', 'stereo', 'colors'] satisfies (keyof Options)[]
async function element(kind: Kind, source: string, options: Options | undefined, names: (keyof Options)[]): Promise<string> {
  const own = ownOf(options)
  const { html, warnings, number } = await draw(kind, source, own)
  const isBlock = isOn(own.block)
  if (kind === 'formula') warnings.push(...[faultOfLook(own.look, isBlock)].filter(Boolean))
  warn(kind, warnings)
  const settings = names.map((name) => {
    if (switches.includes(name)) return isOn(own[name]) ? ` ${name}=""` : ''
    if (name === 'open') return own.open == null ? '' : ` open="${isOn(own.open) ? '' : 'false'}"`
    const words = name === 'number' ? isBlock && numberOf(own.number) : name === 'look' ? (kind === 'molecule' ? moleculeLookOf(own.look) : isBlock && lookOf(own.look))
      : clean(own[name], name === 'name' ? longestName : longestWords)
    return words ? ` ${name}="${escape(words)}"` : ''
  })
  return `<ubc-${kind}${settings.join('')}${number ? idAttributes(number) : ''}>${html}</ubc-${kind}>`
}

/** Maths in LaTeX, as HTML. Put it in the page as it is. With `number: '2.2'`, a link to `#equation-2.2` finds it. Use each number once on a page. */
export const formula = (source: string, options?: { block?: boolean; describe?: string; number?: string; look?: Look }): Promise<string> => element('formula', source, options, ['block', 'describe', 'number', 'look'])
/** A molecule in SMILES, as HTML. Put it in the page as it is. Each setting is the attribute of `<ubc-molecule>` with its name. A screen reader always says `describe`, so do not write the answer of a question in it. */
export const molecule = (source: string, options: { name: string; describe?: string; brief?: boolean; look?: MoleculeLook } & Omit<MoleculeOptions, 'look'>): Promise<string> =>
  element('molecule', source, options, ['name', 'describe', 'brief', 'look', 'mark', 'hydrogens', 'stereo', 'colors', 'caption', 'open'])
/** A diagram in Mermaid, as HTML. Put it in the page as it is. */
export const diagram = (source: string, options: { name: string; describe?: string; brief?: boolean }): Promise<string> => element('diagram', source, options, ['name', 'describe', 'brief'])

/** The most tags that `drawIn` adds to one text. */
const mostPartsInText = 20_000
/** One of our elements, as `markdownToHtml` writes it: the tag, one escaped text, the end tag. An element that holds a drawing is not this. */
const elements = /<ubc-(formula|molecule|diagram)((?: [a-z-]+(?:="[^"<>]*")?)*)>([^<]*)<\/ubc-\1>/g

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
    const settings = new Map([...attributes.matchAll(/ ([a-z-]+)(?:="([^"]*)")?/g)].reverse().map(([, each = '', value = '']) => [each, unescape(value)])) // of two equal ones the first counts, as in a browser
    const isBlock = isOn(settings.get('block') ?? false)
    const { html: drawing, warnings, number } = await draw(kind, unescape(source), {
      ...(kind === 'molecule' && Object.fromEntries(settings)),
      name: settings.get('name') ?? '', describe: settings.get('describe') ?? '', brief: isOn(settings.get('brief') ?? false), block: isBlock, number: settings.get('number') ?? '',
    })
    let written = attributes
    const before = text.slice(at, found.index)
    findIds(before)
    // An element that was in a page can have an id of ours from there.
    const isOurs = kind === 'formula' && settings.has('id') && settings.get('id') === settings.get('data-ubc-id')
    if (isOurs) written = written.replace(/ (?:id|data-ubc-id)="[^"]*"/g, '')
    else findIds(attributes)
    const look = kind === 'formula' ? lookOf(settings.get('look')) : kind === 'molecule' && moleculeLookOf(settings.get('look'))
    if (look) written = written.replace(/ look="[^"]*"/, ` look="${look}"`)
    if (kind === 'formula') {
      warnings.push(...[faultOfLook(settings.get('look'), isBlock)].filter(Boolean))
      if (number && (isOurs || !settings.has('id'))) places.push({ number, isWritten: !!numberOf(settings.get('number')), at: done.length + 2 })
    }
    warn(kind, warnings)
    parts += partsOf(drawing)
    done.push(before, `<ubc-${kind}${written}`, '', '>', drawing, `</ubc-${kind}>`)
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
