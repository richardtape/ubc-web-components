// Makes each page of examples/<kind>/ from its source in examples/<kind>/source/, as an app's server does: with drawIn(). It takes every kind.
// Run `npm run build` first. Then run `node content/scripts/examples.ts`.
// The pages of `inBrowser` stay as their source, so they draw in the browser.
import { globSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import type { drawIn as DrawIn } from '../../src/content/index.ts'

export const folder: string = join(import.meta.dirname, '../examples')
const inBrowser = ['formula/arrives.html', 'formula/tutor.html', 'molecule/arrives.html', 'diagram/chat.html']

/** Every page that this script makes, by its kind and name: `formula/quiz.html`. A test compares them with the files on the disk, and can give another folder. */
export async function make(drawIn: typeof DrawIn, from: string = folder): Promise<Map<string, string>> {
  const files = new Map<string, string>()
  for (const path of globSync('*/source/*.html', { cwd: from }).sort()) {
    const source = readFileSync(join(from, path), 'utf8')
    const name = basename(path)
    const file = `${basename(dirname(dirname(path)))}/${name}`
    const made = source.replace('\n', `\n<!-- Made by scripts/examples.ts from source/${name}. Do not edit it. -->\n`)
    files.set(file, inBrowser.includes(file) ? made : await drawIn(made))
  }
  return files
}

if (import.meta.main) {
  const { drawIn } = (await import(new URL('../../dist/content-server/index.js', import.meta.url).href)) as {
    drawIn: typeof DrawIn
  }
  for (const [file, text] of await make(drawIn)) writeFileSync(join(folder, file), text)
}
