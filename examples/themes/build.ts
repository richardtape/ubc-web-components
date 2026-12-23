// Makes the three pages in each theme: node examples/themes/build.ts
// The pages in default/ are the source. A page in another theme has one more line: the stylesheet of the theme.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const here = (path: string) => new URL(path, import.meta.url)
export const themes = ['quiet-page', 'back-row', 'lab-bench', 'language-class', 'department']
export const pages = ['projector', 'presenter', 'phone']

export function pageIn(theme: string, page: string) {
  const html = readFileSync(here(`default/${page}.html`), 'utf8')
  const ours = '  <link rel="stylesheet" href="/ui/theme.css">\n'
  return html.replace(ours, `${ours}  <link rel="stylesheet" href="../${theme}.css">\n`)
}

if (process.argv[1] === here('build.ts').pathname)
  for (const theme of themes) {
    mkdirSync(here(theme), { recursive: true })
    for (const page of pages) writeFileSync(here(`${theme}/${page}.html`), pageIn(theme, page))
  }
