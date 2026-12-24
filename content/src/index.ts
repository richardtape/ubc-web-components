// What a server imports from the package.
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isOn, makeDraw, ownOf, type Draw, type Kind, type Options, type Renderer, type Result } from './draw.ts'
import { faultOfLook, idOf, lookOf, numberOf, type Look } from './settings.ts'
import { clean, escape, longestName, longestWords, partsOf, textOf, unescape } from './safe.ts'

export type { Draw, Kind, Look, Options, Result }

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

type Settings = Options & { look?: Look }
async function element(kind: Kind, source: string, options: Settings | undefined, names: (keyof Settings)[]): Promise<string> {
  const own = ownOf(options)
  const { html, warnings, number } = await draw(kind, source, own)
  const isBlock = isOn(own.block)
  if (kind === 'formula') warnings.push(...[faultOfLook(own.look, isBlock)].filter(Boolean))
  warn(kind, warnings)
  const settings = names.map((name) => {
    if (name === 'block' || name === 'brief') return isOn(own[name]) ? ` ${name}=""` : ''
    const words = name === 'number' ? isBlock && numberOf(own.number) : name === 'look' ? isBlock && lookOf(own.look)
      : clean(own[name], name === 'name' ? longestName : longestWords)
    return words ? ` ${name}="${escape(words)}"` : ''
  })
  return `<ubc-${kind}${settings.join('')}${number ? ` id="${escape(idOf(number))}"` : ''}>${html}</ubc-${kind}>`
}

/** Maths in LaTeX, as HTML. Put it in the page as it is. With `number: '2.2'`, a link to `#equation-2.2` finds it. Use each number once on a page. */
export const formula = (source: string, options?: { block?: boolean; describe?: string; number?: string; look?: Look }): Promise<string> => element('formula', source, options, ['block', 'describe', 'number', 'look'])
/** A molecule in SMILES, as HTML. Put it in the page as it is. */
export const molecule = (source: string, options: { name: string; describe?: string; brief?: boolean }): Promise<string> => element('molecule', source, options, ['name', 'describe', 'brief'])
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
  /** The places to link to that the text has already. An id is there once. */
  const ids = new Set([...text.matchAll(/ id="(equation-[^"<>]*)"/g)].map(([, id = '']) => unescape(id)))
  for (const found of text.matchAll(elements)) {
    const [all, name, attributes = '', source = ''] = found
    if (!source.trim()) continue
    const kind = name as Kind
    if (parts > mostPartsInText) {
      warn(kind, ['is in a text with too many drawings, so the last ones stay as source.'])
      break
    }
    const settings = new Map([...attributes.matchAll(/ ([a-z-]+)(?:="([^"]*)")?/g)].map(([, each = '', value = '']) => [each, unescape(value)]))
    const isBlock = isOn(settings.get('block') ?? false)
    const { html: drawing, warnings, number } = await draw(kind, unescape(source), {
      name: settings.get('name') ?? '', describe: settings.get('describe') ?? '', brief: isOn(settings.get('brief') ?? false), block: isBlock, number: settings.get('number') ?? '',
    })
    let written = attributes
    if (kind === 'formula') {
      const look = lookOf(settings.get('look'))
      if (look) written = written.replace(/ look="[^"]*"/, ` look="${look}"`)
      warnings.push(...[faultOfLook(settings.get('look'), isBlock)].filter(Boolean))
      const id = idOf(number)
      if (id && !settings.has('id')) {
        if (ids.has(id)) warnings.push(`has the number ${number}, but id="${id}" is there already. So a link does not find this one.`)
        else written += ` id="${escape(id)}"`
        ids.add(id)
      }
    }
    warn(kind, warnings)
    parts += partsOf(drawing)
    done.push(text.slice(at, found.index), `<ubc-${kind}${written}>`, drawing, `</ubc-${kind}>`)
    at = found.index + all.length
  }
  return done.join('') + text.slice(at)
}
