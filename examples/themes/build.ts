// Makes the pages in each theme: node examples/themes/build.ts
// A page in a theme has one more line than the page it comes from: the stylesheet of the theme. The projector, presenter and phone
// pages come from default/. The two pages of a course come from ../app/.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const here = (path: string) => new URL(path, import.meta.url)
export const themes = ['quiet-page', 'back-row', 'lab-bench', 'language-class', 'department']
export const pages = ['projector', 'presenter', 'phone', 'course', 'everything']
const ofCourse = ['course', 'everything']

export function pageIn(theme: string, page: string) {
  const ours = '  <link rel="stylesheet" href="/ui/theme.css">\n'
  let html = readFileSync(here(ofCourse.includes(page) ? `../app/${page}.html` : `default/${page}.html`), 'utf8')
  if (ofCourse.includes(page)) html = html.replace(ours, `${ours}  <script src="../scheme.js"></script>\n`).replaceAll('signed-out.html', '#signed-out')
  return theme === 'default' ? html : html.replace(ours, `${ours}  <link rel="stylesheet" href="../${theme}.css">\n`)
}

if (process.argv[1] === here('build.ts').pathname)
  for (const theme of ['default', ...themes]) {
    mkdirSync(here(theme), { recursive: true })
    for (const page of pages) writeFileSync(here(`${theme}/${page}.html`), pageIn(theme, page))
  }
