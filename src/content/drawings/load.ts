// Loads what draws, when the first source asks for it: draw.ts, with a renderer for each kind. All elements of a page share it.
import type { Draw, Kind, Renderer } from '../draw.ts'

/** The build writes the names of the files here: draw.ts, and each renderer. They stand beside content.js, wherever an app serves them. */
declare const DRAW: string
declare const RENDERERS: Partial<Record<Kind, string>>

/** The address of a file that stands beside content.js. */
export const urlOf = (file: string) => new URL(file, import.meta.url).href

/** The styles that came with a renderer, as text. */
export const stylesOf = new Map<Kind, string>()
type DrawFile = typeof import('../draw.ts')
/** What came with draw.ts. It is undefined before that. */
export let drawFile: DrawFile | undefined

async function importRenderer(kind: Kind): Promise<Renderer> {
  const file = RENDERERS[kind]
  if (!file) throw new Error(`This version has no ${kind}`)
  const { default: renderer, styles } = (await import(urlOf(file))) as { default: Renderer; styles?: string }
  if (styles) stylesOf.set(kind, styles)
  return renderer
}

const renderers = new Map<Kind, Promise<Renderer>>()
/** Two calls share one request. WebKit sends two for the same import() when the first is on its way. */
function loadRenderer(kind: Kind): Promise<Renderer> {
  let renderer = renderers.get(kind)
  if (!renderer) {
    renderer = importRenderer(kind)
    renderers.set(kind, renderer)
    renderer.catch(() => renderers.delete(kind)) // so the next drawing tries again
  }
  return renderer
}

let drawing: Promise<Draw> | undefined
/** Loads draw.ts, once. */
export function loadDrawFile(): Promise<Draw> {
  if (!drawing) {
    drawing = import(urlOf(DRAW)).then((file: DrawFile) => {
      drawFile = file
      return file.makeDraw(loadRenderer)
    })
    drawing.catch(() => {
      drawing = undefined
    }) // so the next drawing tries again
  }
  return drawing
}
/** A renderer loads at the same time, and does not wait for draw.ts. */
export function loadDraw(kind: Kind): Promise<Draw> {
  void loadRenderer(kind) // `draw` asks for it again, and says when it did not load
  return loadDrawFile()
}
