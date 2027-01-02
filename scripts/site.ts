// Makes the folder that GitHub Pages serves: docs/, and beside it the files of dist/ that a page loads. Run `npm run site` after `npm run docs`.
// A page of the docs asks for `../dist/theme.css`, so the two folders keep their places. .github/workflows/pages.yml gives the folder to
// GitHub Pages. That workflow starts only when a person starts it.
import { cpSync, globSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')

/** The guides for agents, which the start page and llms.txt link to. */
export const guides = ['SKILL.md', 'guide']

/** The first page of the site. It sends the browser to the docs with no script, and has a link for a browser that does not go. */
const first = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>UBC Web Components</title>
  <meta http-equiv="refresh" content="0; url=docs/index.html">
</head>
<body>
<p><a href="docs/index.html">The documentation of UBC Web Components</a></p>
</body>
</html>
`

/** llms.txt for the root of the site, where tools look for it. Its links start from there, and not from docs/. */
export const llmsAtRoot = (text: string): string =>
  text.replace(/\]\((?!\.\.\/|https?:)/g, '](docs/').replaceAll('](../', '](')

/** Writes the site into a folder, which it empties first. It takes `docs/` whole, the three guides for agents, and from `dist/` only what an app serves to a browser. */
export function makeSite(folder: string): void {
  rmSync(folder, { recursive: true, force: true })
  mkdirSync(join(folder, 'dist'), { recursive: true })
  cpSync(join(root, 'docs'), join(folder, 'docs'), { recursive: true })
  // dist/node.js is for a server, and the types are for an editor. No page loads them.
  for (const path of [
    'dist/theme.css',
    'dist/theme-values.txt',
    ...globSync('dist/*.js', { cwd: root }).filter((each) => each !== 'dist/node.js'),
    // Maths, molecules and diagrams, with their licences. dist/content-server/ is for a server.
    ...globSync('dist/content/*.{js,css,woff2,txt}', { cwd: root }),
  ])
    cpSync(join(root, path), join(folder, path))
  // The guides for agents are beside docs/ in the package. So a link from a page to `../SKILL.md` works in both places.
  for (const guide of guides) cpSync(join(root, guide), join(folder, guide), { recursive: true })
  writeFileSync(join(folder, 'llms.txt'), llmsAtRoot(readFileSync(join(root, 'docs/llms.txt'), 'utf8')))
  writeFileSync(join(folder, 'index.html'), first)
}

if (import.meta.main) makeSite(join(root, '_site'))
