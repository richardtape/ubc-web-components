// Makes each page of examples/<kind>/ from its source in examples/<kind>/source/, as an app's server does: with drawIn().
// Build the package first. Then run `node content/scripts/examples.ts`.
// The pages of `inBrowser` stay as their source, so they draw in the browser.
import { globSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { drawIn as DrawIn } from '../src/index.ts'

export const kinds = ['formula', 'molecule'] as const
type Kind = (typeof kinds)[number]
export const folderOf = (kind: Kind): string => join(import.meta.dirname, '../examples', kind)
export const folder: string = folderOf('formula')
const inBrowser = ['arrives.html', 'tutor.html']

/** Every page of one kind that this script makes, by its name. A test compares them with the files on the disk. */
export async function make(drawIn: typeof DrawIn, kind: Kind = 'formula'): Promise<Map<string, string>> {
  const files = new Map<string, string>()
  const folder = folderOf(kind)
  for (const file of globSync('*.html', { cwd: join(folder, 'source') }).sort()) {
    const source = readFileSync(join(folder, 'source', file), 'utf8')
    const made = source.replace('\n', `\n<!-- Made by scripts/examples.ts from source/${file}. Do not edit it. -->\n`)
    const drawn = inBrowser.includes(file) ? made : await drawIn(made)
    // Only wrong.html shows mistakes. Any other means that a source is wrong, or that this version has no renderer of the kind.
    if (file !== 'wrong.html' && drawn.includes('ubc-problem')) throw new Error(`examples/${kind}/source/${file} does not draw`)
    files.set(file, drawn)
  }
  return files
}

if (import.meta.main) {
  const { drawIn } = (await import(new URL('../dist/index.js', import.meta.url).href)) as { drawIn: typeof DrawIn }
  for (const kind of kinds) for (const [file, text] of await make(drawIn, kind)) writeFileSync(join(folderOf(kind), file), text)
}
