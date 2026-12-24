// Makes each page of examples/<kind>/ from its source in examples/<kind>/source/, as an app's server does: with drawIn().
// Build the package first. Then run `node content/scripts/examples.ts`, or with one kind after it, such as `diagram`.
// The pages of `inBrowser` stay as their source, so they draw in the browser.
import { globSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { drawIn as DrawIn } from '../src/index.ts'

const folderOf = (kind: string) => join(import.meta.dirname, '../examples', kind)
export const folder: string = folderOf('formula')
/** The pages of each kind that stay as their source. */
const inBrowser: Record<string, string[]> = { formula: ['arrives.html', 'tutor.html'], diagram: ['chat.html'] }

/** Every page that this script makes, by its name. A test compares them with the files on the disk. */
export async function make(drawIn: typeof DrawIn, kind = 'formula'): Promise<Map<string, string>> {
  const files = new Map<string, string>()
  for (const file of globSync('*.html', { cwd: join(folderOf(kind), 'source') }).sort()) {
    const source = readFileSync(join(folderOf(kind), 'source', file), 'utf8')
    const made = source.replace('\n', `\n<!-- Made by scripts/examples.ts from source/${file}. Do not edit it. -->\n`)
    files.set(file, inBrowser[kind]?.includes(file) ? made : await drawIn(made))
  }
  return files
}

if (import.meta.main) {
  const { drawIn } = (await import(new URL('../dist/index.js', import.meta.url).href)) as { drawIn: typeof DrawIn }
  for (const kind of process.argv[2] ? [process.argv[2]] : Object.keys(inBrowser))
    for (const [file, text] of await make(drawIn, kind)) writeFileSync(join(folderOf(kind), file), text)
}
