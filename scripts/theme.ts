// The files of src/theme/, in the order of dist/theme.css. The build joins them, and the tests and the tools read the joined text.
import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const folder = join(import.meta.dirname, '../src/theme')

/**
 * Each file with its rules, in the order that they have in `dist/theme.css`. Of two rules that are as strong as each other, the later one wins.
 * `tags` are the elements that the file is for. It is empty for ordinary HTML and for a pattern: each page can have those.
 */
export const themeFiles: readonly { file: string; tags: readonly string[] }[] = [
  { file: 'base.css', tags: [] },
  { file: 'page.css', tags: [] },
  { file: 'controls.css', tags: [] },
  { file: 'tables.css', tags: [] },
  { file: 'table.css', tags: ['ubc-table'] },
  { file: 'dialog.css', tags: [] },
  { file: 'text.css', tags: [] },
  { file: 'app.css', tags: ['ubc-app'] },
  { file: 'stage.css', tags: ['ubc-stage'] },
  { file: 'chart.css', tags: ['ubc-chart'] },
  { file: 'join.css', tags: [] },
  { file: 'cards.css', tags: ['ubc-cards'] },
  { file: 'message.css', tags: ['ubc-message'] },
  { file: 'timer.css', tags: ['ubc-timer'] },
  { file: 'error.css', tags: [] },
  { file: 'asking.css', tags: ['ubc-choice', 'ubc-writing'] },
  { file: 'pick.css', tags: ['ubc-pick'] },
  { file: 'choice.css', tags: ['ubc-choice'] },
  { file: 'writing.css', tags: ['ubc-writing'] },
  { file: 'speak.css', tags: ['ubc-speak'] },
  { file: 'upload.css', tags: ['ubc-upload'] },
  { file: 'steps.css', tags: [] },
  { file: 'answers.css', tags: [] },
  { file: 'prose.css', tags: ['ubc-prose', 'ubc-sources', 'ubc-cite'] },
  // The elements of the second package. It has no list here, so its rules are for each page.
  { file: 'content.css', tags: [] },
  { file: 'chat.css', tags: ['ubc-chat', 'ubc-turn'] },
  { file: 'question.css', tags: ['ubc-question'] },
  { file: 'menu.css', tags: ['ubc-menu'] },
  { file: 'band.css', tags: [] },
  { file: 'week-links.css', tags: [] },
  { file: 'choice-times.css', tags: ['ubc-choice'] },
  { file: 'notes.css', tags: ['ubc-notes'] },
  { file: 'plot.css', tags: ['ubc-plot'] },
  { file: 'record.css', tags: ['ubc-record'] },
  { file: 'flashcards.css', tags: ['ubc-flashcards'] },
]

/** The files with the rules of one element, as paths from the root, such as `src/theme/choice.css`. */
export const themeFilesOf = (tag: string): string[] =>
  themeFiles.filter(({ tags }) => tags.includes(tag)).map(({ file }) => `src/theme/${file}`)

/** The comments above the layer, and what is in the layer. */
const oneLayer = /^((?:\s*\/\*[\s\S]*?\*\/)*)\s*@layer ubc \{\n([\s\S]*)\n\}\s*$/
/** What can hold a bracket that is no bracket of a rule. */
const noRule = /\/\*[\s\S]*?\*\/|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'/g

/** The first bracket that has no partner closes the layer before the end of the text, so a rule stands outside it. */
function closesEarly(inside: string): boolean {
  let depth = 0
  for (const [bracket] of inside.replace(noRule, '').matchAll(/[{}]/g)) {
    depth += bracket === '{' ? 1 : -1
    if (depth < 0) return true
  }
  return depth !== 0
}

/** Joins the text of each file, in order, into one `@layer ubc`. Each text has all its rules in such a layer of its own. */
export function joinTheme(texts: string[]): string {
  const parts = texts.map((text) => {
    const [, above = '', inside] = oneLayer.exec(text) ?? []
    if (inside === undefined || closesEarly(inside))
      throw new Error(
        `Each file of src/theme/ has one "@layer ubc { … }" around all its rules. Near: ${text.trim().slice(0, 80)}`,
      )
    const comment = above.trim().replace(/^(?=.)/gm, '  ')
    return comment ? `${comment}\n${inside}` : inside
  })
  return `@layer ubc {\n${parts.join('\n\n')}\n}\n`
}

/** All rules of `theme.css`, with our comments and without the list of named values. It throws for a file that the list above does not have. */
export function themeSource(): string {
  const listed = themeFiles.map(({ file }) => file)
  const forgotten = globSync('*.css', { cwd: folder }).filter((file) => !listed.includes(file))
  if (forgotten.length)
    throw new Error(`Add ${forgotten.join(', ')} to themeFiles in scripts/theme.ts. Else its rules are in no page.`)
  return joinTheme(listed.map((file) => readFileSync(join(folder, file), 'utf8')))
}

/** The list of the named values, with its fallbacks: `--ubc-name | fallback | what it is`. */
export const themeValues = (): string => readFileSync(join(folder, 'values.txt'), 'utf8')
