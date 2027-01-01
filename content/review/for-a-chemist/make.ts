// Makes for-a-chemist.html from source.html: one file that opens with a double-click, with no server, no network and no script.
// It is for a person who checks our drawings, so it is in no package and not in docs/, and the strict policy does not bind it.
// Build first: `npm run build`, then `node content/scripts/build.ts`. Then run `node content/review/for-a-chemist/make.ts`.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { themeSource } from '../../../scripts/theme.ts'
import type { drawIn as DrawIn } from '../../../src/content/index.ts'

export const folder: string = import.meta.dirname
const root = join(folder, '../../..')

/** The whole page. `contentCss` is the built content.css. */
export async function make(drawIn: typeof DrawIn, contentCss: string = join(root, 'content/dist/content/content.css')): Promise<string> {
  const read = (file: string) => readFileSync(file, 'utf8')
  // There is no maths, so the page needs no maths font.
  const styles = [themeSource(), read(contentCss).replace(/@font-face\s*\{[^}]*\}/g, ''), read(join(folder, 'own.css'))].join('\n')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s*\n+/g, '\n')
  // Everything else goes in before the drawings: nobody changes the text of a page that drawIn wrote.
  const source = read(join(folder, 'source.html')).replace('/* styles */', () => `\n${styles}\n`)
    .replace('\n', '\n<!-- Made by make.ts from source.html. Do not edit it. -->\n')
  const page = await drawIn(source)
  if (page.includes('class="ubc-problem')) throw new Error('A molecule of source.html does not draw')
  return page
}

if (import.meta.main) {
  const { drawIn } = (await import(new URL('../../dist/index.js', import.meta.url).href)) as { drawIn: typeof DrawIn }
  writeFileSync(join(folder, 'for-a-chemist.html'), await make(drawIn))
}
