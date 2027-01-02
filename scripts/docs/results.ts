// The results of the accessibility checks: what accessibility/results.json holds, and which results the code has left behind.
//
// A result keeps a fingerprint of the code of its element, as it was in the version that was checked. The fingerprint is made
// without spaces and comments. So a new format keeps a result, and a changed line makes it old: nobody has to remember.
// When in doubt it errs to the safe side: a result can look old after a change that means nothing, and never the other way.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { transformSync } from 'esbuild'
import { filesOf, loadedLaterBy, nameOf } from '../manifest.ts'
import { smallStyles } from '../styles.ts'
import { themeFiles, themeFilesOf } from '../theme.ts'

const root = join(import.meta.dirname, '../..')
/** Where the results are. `npm run accessibility` writes this file. */
export const resultsFile = 'accessibility/results.json'

/** The four checks of an element, in the order of the table. */
export const checks = [
  { id: 'automated', name: 'Automated' },
  { id: 'keyboard', name: 'Expert, keyboard' },
  { id: 'screen-reader', name: 'Expert, screen reader' },
  { id: 'phone', name: 'Phone' },
] as const
export type Check = (typeof checks)[number]['id']

/**
 * One check of one element. `who` is a role and never a name. `words` say what the problem is, or what a reader must know.
 * `fingerprint` is that of the code of the element in `version`, and `shared` is that of the code that all elements share.
 */
export type Result = {
  element: string
  check: Check
  version: string
  date: string
  who: string
  browser: string
  screenReader: string
  result: 'passed' | 'problem'
  words: string
  fingerprint: string
  shared: string
}
/** Gives the text of a file of the repository by its path. It throws for a file that is not there. */
type Reader = (file: string) => string

const fromDisk: Reader = (file) => readFileSync(join(root, file), 'utf8')
/** What git said for a file of a version: its text, or the error when that version does not have it. Many results are of one version. */
const known = new Map<string, { text: string } | { error: unknown }>()
/** The files as they were at a commit or a tag, such as `v0.5.0`. */
export const readAt =
  (ref: string): Reader =>
  (file) => {
    const name = `${ref}:${file}`
    let found = known.get(name)
    if (!found) {
      try {
        const text = execFileSync('git', ['show', name], {
          cwd: root,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'ignore'],
        })
        found = { text }
      } catch (error) {
        found = { error }
      }
      known.set(name, found)
    }
    if ('error' in found) throw found.error
    return found.text
  }

/** The code that all elements share. A change here makes no result old: the page says it in one line above the table. */
export const sharedFiles = [
  'src/base.ts',
  'src/language.ts',
  ...themeFiles.filter(({ tags }) => !tags.length).map(({ file }) => `src/theme/${file}`),
  // The rules of maths, molecules and diagrams. Until version 0.7.2 those were no elements of this package, so the results have this file in `shared`.
  'src/theme/content.css',
]
/** Until version 0.6.0 one file had all rules of the page, and all elements shared it. */
const oldTheme = 'src/theme.css'

const isIn = (read: Reader, file: string): boolean => {
  try {
    read(file)
    return true
  } catch {
    return false
  }
}
/** The files of this list that a version has. The result of a version keeps the fingerprint of its own files. */
const thereIn = (read: Reader, files: string[]): string[] =>
  files.filter((file) => !file.startsWith('src/theme/') || (!isIn(read, oldTheme) && isIn(read, file)))
/** The shared files of a version. */
const sharedIn = (read: Reader): string[] => [
  ...thereIn(read, sharedFiles),
  ...(isIn(read, oldTheme) ? [oldTheme] : []),
]

/**
 * The code of a file with all taken away that a new format can change: types, comments, spaces, and a `;` that guards a line.
 * The styles of an element are a text in its code, so `smallStyles` of the build takes their comments and line ends away first.
 */
function bare(file: string, text: string): string {
  if (file.endsWith('.css')) {
    const css = transformSync(text, { loader: 'css', minify: true, legalComments: 'none', logLevel: 'silent' }).code
    // esbuild keeps the spaces in a named value as they are written. Beside these signs a space means nothing.
    return css
      .replace(/\s+/g, ' ')
      .replace(/ ?([{};,()]) ?/g, (found, mark: string) => (found.startsWith(' ') && mark === '(' ? ' (' : mark))
  }
  let source = text
  try {
    source = smallStyles(text, file)
  } catch {
    // An old version can have styles that the build of today refuses. Then they count as they are written.
  }
  return transformSync(source, {
    loader: 'ts',
    minifyWhitespace: true,
    minifySyntax: true,
    legalComments: 'none',
    logLevel: 'silent',
  }).code
}

const fingerprint = (files: string[], read: Reader) => {
  const hash = createHash('sha256')
  for (const file of [...files].sort()) hash.update(`${file}\n${bare(file, read(file))}\n`)
  return hash.digest('hex').slice(0, 16)
}

const fileOf = (tag: string) => `src/elements/${nameOf(tag)}.ts`
/** What an element loads after its script, with the code that puts each drawing in the page, and the rules in content.css. */
const laterFiles = (tag: string) => {
  const own = loadedLaterBy(tag)
  return own.length ? [...own, 'src/content/draw.ts', 'src/content/page-styles.ts'] : []
}
/** The files of one element: its own file, each file that it imports or loads later, and its rules for the page, without the shared ones. */
const ownFiles = (tag: string, read: Reader) => [
  ...[fileOf(tag), ...laterFiles(tag)]
    .flatMap((file) => filesOf(file, { read }))
    .filter((file) => !sharedFiles.includes(file)),
  ...thereIn(read, themeFilesOf(tag)),
]

/**
 * The elements that the code of an element puts in a page itself: it writes their tag in HTML, or makes them.
 * `ubc-chat` draws each reply with `ubc-prose`, and imports no line of it. A change there can break a check of the chat.
 */
function madeBy(files: string[], read: Reader): string[] {
  const code = files.map((file) => bare(file, read(file))).join('\n')
  const named = [...code.matchAll(/(?:<|createElement\(["'`])([a-z]+-[a-z]+)\b/g)].map((match) => match[1]!)
  return [...new Set(named)].filter((tag) => {
    try {
      return read(fileOf(tag)).includes(`@element ${tag}`)
    } catch {
      return false // an element of HTML, such as <my-thing> in an example, or one that this version does not have
    }
  })
}

/**
 * The fingerprint of the code of an element: its file, each file that it imports, its rules for the page, and the same of each element that it makes.
 * The files that all elements share are not in it.
 */
export function fingerprintOf(tag: string, read: Reader = fromDisk): string {
  const tags = new Set([tag])
  const files = new Set<string>()
  // A Set also gives the tags that we add while we go through it.
  for (const each of tags) {
    const own = ownFiles(each, read)
    for (const file of own) files.add(file)
    for (const made of madeBy(own, read)) tags.add(made)
  }
  return fingerprint([...files], read)
}

/** The fingerprint of the code that all elements share. */
export const sharedFingerprint = (read: Reader = fromDisk): string => fingerprint(sharedIn(read), read)

export const readResults = (): Result[] => (JSON.parse(fromDisk(resultsFile)) as { results: Result[] }).results

/** What a page shows for one check of one element. */
export type State = { state: 'none' } | { state: 'passed' | 'changed' | 'problem'; result: Result }

/**
 * The state of one check. The newest result counts: by its date, and then by its place in the file.
 * A check that passed is old when the code of the element has another fingerprint now.
 */
export function stateOf(results: Result[], tag: string, check: Check, now: string): State {
  const result = results
    .filter((each) => each.element === tag && each.check === check)
    .reduce<Result | undefined>((newest, each) => (!newest || each.date >= newest.date ? each : newest), undefined)
  if (!result) return { state: 'none' }
  if (result.result === 'problem') return { state: 'problem', result }
  return { state: result.fingerprint === now ? 'passed' : 'changed', result }
}

/** What is wrong with the results, each as a sentence that says what to write. `tags` are the elements that exist. */
export function faultsOf(results: Result[], tags: readonly string[]): string[] {
  const faults: string[] = []
  results.forEach((each, at) => {
    const fault = (words: string) =>
      faults.push(`${resultsFile}, result ${at + 1} (${each.element}, ${each.check}): ${words}`)
    if (!tags.includes(each.element)) fault(`there is no element "${each.element}".`)
    if (!checks.some(({ id }) => id === each.check))
      fault(`"${each.check}" is no check. Write one of ${checks.map(({ id }) => id).join(', ')}.`)
    if (!/^\d+\.\d+\.\d+$/.test(each.version)) fault('write `version` as in package.json, such as 0.5.0.')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(each.date)) fault('write `date` as 2026-12-27.')
    if (!each.who) fault('write in `who` the role of the person, such as "accessibility tester". Never write a name.')
    if (each.result !== 'passed' && each.result !== 'problem') fault('write "passed" or "problem" in `result`.')
    if (each.result === 'problem' && !each.words) fault('write in `words` what the problem is.')
    if (each.check === 'screen-reader' && !each.screenReader)
      fault('write in `screenReader` which screen reader it was, with its version.')
    if (each.check !== 'automated' && !each.browser && !each.words)
      fault('write the `browser`, or say in `words` why it is not known.')
    for (const name of ['fingerprint', 'shared'] as const)
      if (!/^[0-9a-f]{16}$/.test(each[name]))
        fault(`\`${name}\` is not a fingerprint. Add a result with \`npm run accessibility\`.`)
  })
  return faults
}
