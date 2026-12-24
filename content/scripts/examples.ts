// Makes each page of examples/formula/ from its source in examples/formula/source/, as an app's server does: with drawIn().
// Build the package first. Then run `node content/scripts/examples.ts`.
// The pages of `inBrowser` stay as their source, so they draw in the browser.
import { globSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { drawIn as DrawIn } from '../src/index.ts'

export const folder: string = join(import.meta.dirname, '../examples/formula')
const inBrowser = ['arrives.html', 'tutor.html']

/** Every page that this script makes, by its name. A test compares them with the files on the disk. */
export async function make(drawIn: typeof DrawIn): Promise<Map<string, string>> {
  const files = new Map<string, string>()
  for (const file of globSync('*.html', { cwd: join(folder, 'source') }).sort()) {
    const source = readFileSync(join(folder, 'source', file), 'utf8')
    const made = source.replace('\n', `\n<!-- Made by scripts/examples.ts from source/${file}. Do not edit it. -->\n`)
    files.set(file, inBrowser.includes(file) ? made : await drawIn(made))
  }
  return files
}

if (import.meta.main) {
  const { drawIn } = (await import(new URL('../dist/index.js', import.meta.url).href)) as { drawIn: typeof DrawIn }
  for (const [file, text] of await make(drawIn)) writeFileSync(join(folder, file), text)
}
