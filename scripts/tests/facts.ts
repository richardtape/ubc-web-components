// Reads what the choice of tests needs from the repository: the files of each element, what each spec names, and the elements on each page.
import { existsSync, globSync, readFileSync, statSync } from 'node:fs'
import { join, posix } from 'node:path'
import { extras } from '../../src/extras.ts'
import { filesOf, stringsIn } from '../manifest.ts'
import { themeFilesOf } from '../theme.ts'

/** What one spec file says about itself. All paths are from the root, with `/`. */
export type Spec = {
  /** The tags that it writes, in its own text and in the helpers of tests/ that it imports. */
  tags: string[]
  /** The files that it imports, to the end. */
  imports: string[]
  /** The paths that it writes. One that ends with `*` is the start of a path that the spec makes while it runs. */
  names: string[]
}

/** One test. `title` has the groups around it first, without the file. `isOnePage`: it has the mark `onePage` of tests/pages.ts.
 * `helper` is the file with the code of the test, when a helper makes it for the spec. */
export type Test = { file: string; title: string[]; isOnePage?: boolean; helper?: string }

/** All that the choice needs to know. */
export type Facts = {
  /** The files that make each element, by its tag: its own file and all that it imports, its files of src/theme/, and the file that defines an extra. */
  elements: Record<string, string[]>
  /** The files that each page loads, and that are no element: the start file of `ubc.js`, and what it imports itself. */
  core: string[]
  /** Each spec file, by its path. */
  specs: Record<string, Spec>
  /** The tags on each page of examples/, docs/ and tests/, by its path, and the tags that those elements can make.
   * A page of the docs has the tags of the examples that it shows. A script of examples/ is here too: a server can write an element. */
  pages: Record<string, string[]>
  /** The files of src/ that are in no script of dist/, but for src/content/, as `src/types.ts`. A change there changes only the types of the package. */
  inNoScript: string[]
  /** Each file that is there, so we know when a changed file is gone. */
  files: string[]
}

const root = join(import.meta.dirname, '../..')
const read = (file: string) => readFileSync(join(root, file), 'utf8')
const find = (pattern: string | string[]) => globSync(pattern, { cwd: root }).sort()

/** The folders and the files of the root that a test can name. */
const pathShape =
  /(?<![\w.-])(?:(?:src|examples|docs|dist|pages|scripts|content|tests|tools|ui)\/[\w./*-]*|(?:[A-Z]+\.md|custom-elements\.json|package(?:-lock)?\.json)\b)(\$\{)?/g

/** The tags of our elements in a text. `--ubc-table-gap` counts for `ubc-table`: the text is about that element. */
export function tagsIn(text: string, known: Set<string>): string[] {
  const found = [...text.matchAll(/(?<!\w)ubc-[a-z]+/g)].map(([tag]) => tag).filter((tag) => known.has(tag))
  return [...new Set(found)].sort()
}

/** The paths that a text names. `/ui/` is `dist/` in a test, as in an app. */
export function pathsIn(text: string): string[] {
  // An import of only types reads no file when the test runs.
  const code = text.replace(/\bimport type\s[^'"]*?from\s*['"][^'"]*['"]/g, '')
  const found = [...code.matchAll(pathShape)].map(([all, computed]) => {
    const path = (computed ? all.slice(0, -2) : all).replace(/^ui\//, 'dist/').replace(/\.$/, '')
    // A path with a part that the spec makes later, or the path of a folder, is the start of a path.
    return computed || path.endsWith('/') ? `${path}*` : path
  })
  return [...new Set(found)].sort()
}

/** The files of each element, with its rules for the page. An extra also has the file that defines it. */
function readElements(): Record<string, string[]> {
  const all = find('src/elements/*.ts').map((path): [string, string[]] => {
    const tag = /^ \* @element (\S+)/m.exec(read(path))?.[1] ?? `ubc-${posix.basename(path, '.ts')}`
    const entry = extras[tag] ? [`src/${extras[tag]}.ts`] : []
    return [tag, [...filesOf(path), ...entry, ...themeFilesOf(tag)]]
  })
  return Object.fromEntries(all)
}

/** The scripts of its own that a page loads. They can make elements too. A copy in docs/ loads `ubc.js` with such a path: that is ours. */
function scriptsOf(path: string, html: string): string[] {
  return [...html.matchAll(/<script[^>]*\ssrc="([^"/][^":]*)"/g)]
    .map(([, src]) => posix.join(posix.dirname(path), src!.split('?')[0]!))
    .filter((file) => !file.startsWith('dist/') && existsSync(join(root, file)))
}

/** The elements that each element can put in a page. An element makes another with `createElement`, or writes its tag in HTML.
 * The elements of one script count as one: `ubc-prose` makes a `ubc-cite` for each source, and no line of it says so. */
function readMakers(elements: Record<string, string[]>): (tags: string[]) => string[] {
  const known = new Set(Object.keys(elements))
  const shared = Object.values(elements).reduce((all, files) => all.filter((file) => files.includes(file)))
  const made = new Map<string, string[]>()
  for (const [tag, files] of Object.entries(elements)) {
    const own = files.filter((file) => file.endsWith('.ts') && !shared.includes(file)) // a stylesheet makes no element
    const written = own.flatMap((file) => stringsIn(file, true)).flatMap((text) => text.match(/<ubc-[a-z]+/g) ?? [])
    const created = own.flatMap((file) => read(file).match(/createElement\(\s*['"`]ubc-[a-z]+/g) ?? [])
    const together = Object.keys(elements).filter((other) => extras[tag] && extras[other] === extras[tag])
    made.set(tag, [...together, ...tagsIn([...written, ...created].join('\n'), known)])
  }
  return (tags) => {
    const all = new Set(tags)
    // A Set also gives the tags that we add while we go through it.
    for (const tag of all) for (const each of made.get(tag) ?? []) all.add(each)
    return [...all].sort()
  }
}

/** The tags on each page. */
function readPages(known: Set<string>, withMade: (tags: string[]) => string[]): Record<string, string[]> {
  const pages: Record<string, string[]> = {}
  const folders = ['examples/**', 'content/examples/**', 'docs', 'docs/examples/**', 'tests/*']
  for (const path of find(folders.map((folder) => `${folder}/*.html`))) {
    const html = read(path)
    // In the HTML only an element counts, and not a link to its page of the docs. A script can make an element from its name.
    const written = (html.match(/<ubc-[a-z]+/g) ?? []).map((tag) => tag.slice(1))
    pages[path] = withMade(tagsIn([...written, ...scriptsOf(path, html).map(read)].join('\n'), known))
  }
  for (const path of find(['examples/**/*.js', 'content/examples/**/*.js']))
    pages[path] = withMade(tagsIn(read(path), known))
  for (const path of find('docs/*.html')) {
    const frames = [...read(path).matchAll(/<iframe[^>]*\ssrc="([^":]+)"/g)].map(
      ([, src]) => `docs/${src!.split(/[?#]/)[0]}`,
    )
    const own = posix.basename(path, '.html')
    const tags = [...pages[path]!, ...frames.flatMap((frame) => pages[frame] ?? []), ...(known.has(own) ? [own] : [])]
    pages[path] = [...new Set(tags)].sort()
  }
  return pages
}

const isFile = (path: string) => statSync(join(root, path), { throwIfNoEntry: false })?.isFile() ?? false

/** The text of a file of ours, and nothing for a built file or one that is not there: such an import leads no further. */
const readSource = (file: string) =>
  file.endsWith('.ts') && !/(^|\/)dist\//.test(file) && isFile(file) ? read(file) : ''

/** A helper that serves a whole folder to each spec, as `tests/class-server.ts` does, names no file of it. */
const isWholeFolder = (name: string) => /^\w+\/[*/]*(\.\w+)?$/.test(name)

/** What each spec file imports and names. The helpers of tests/ count as its own text. */
function readSpecs(known: Set<string>, withMade: (tags: string[]) => string[]): Record<string, Spec> {
  // The second package builds all its source before its tests, so each of its specs has all of it.
  const second = [...new Set(find('src/content/*.ts').flatMap((file) => filesOf(file)))]
  const all = find(['tests/*.spec.ts', 'content/tests/*.spec.ts']).map((path): [string, Spec] => {
    const direct = filesOf(path).slice(1)
    const helpers = direct.filter((file) => /^(content\/)?tests\//.test(file)).map(read)
    const written = [...pathsIn(read(path)), ...pathsIn(helpers.join('\n')).filter((name) => !isWholeFolder(name))]
    // The second package writes its paths from its own folder.
    const fromRoot = path.startsWith('content/')
      ? written.map((name) => name.replace(/^(?!content\/|src\/content\/)/, 'content/'))
      : written
    // A path that is no file is the start of a path: a folder with no `/` at its end, or the first of two pieces.
    const names = fromRoot.map((name) => (name.includes('*') || isFile(name) ? name : `${name}*`))
    // A spec loads some files of src/ and some helpers in a page, by their paths, with no import that the compiler sees.
    const ours = /^(content\/)?(src|tests|scripts|examples)\/[\w/.-]+(?<!\.spec|\.d)\.ts$/
    const loaded = names.filter((name) => ours.test(name) && !/(^|\/)dist\//.test(name) && isFile(name))
    const imports = [
      ...direct,
      ...loaded.flatMap((file) => filesOf(file, { read: readSource })),
      ...(path.startsWith('content/') ? second : []),
    ]
    return [
      path,
      {
        tags: withMade(tagsIn([read(path), ...helpers].join('\n'), known)),
        imports: [...new Set(imports)],
        names: [...new Set(names)].sort(),
      },
    ]
  })
  return Object.fromEntries(all)
}

/** The start file of each script that `scripts/build.ts` builds. A test compares this list with dist/. */
export const scripts = [
  'src/index.ts',
  'src/node.ts',
  'src/speak-pieces.ts',
  ...new Set(Object.values(extras).map((name) => `src/${name}.ts`)),
]

/** Reads the repository. It takes some seconds. */
export function readFacts(): Facts {
  const elements = readElements()
  const known = new Set(Object.keys(elements))
  const withMade = readMakers(elements)
  const inScripts = new Set(scripts.flatMap((file) => filesOf(file)))
  return {
    elements,
    // An element is its own thing: we do not follow its imports here.
    core: filesOf('src/index.ts', { read: (file) => (file.startsWith('src/elements/') ? '' : read(file)) }).filter(
      (file) => !file.startsWith('src/elements/'),
    ),
    specs: readSpecs(known, withMade),
    pages: readPages(known, withMade),
    // src/content/ has a build of its own, content/scripts/build.ts.
    inNoScript: find('src/**/*.ts').filter((file) => !inScripts.has(file) && !file.startsWith('src/content/')),
    files: find(['{src,examples,pages,scripts,tests,content,docs,tools}/**/*', '*']).filter(
      (file) => !file.includes('node_modules/') && !/(^|\/)dist\//.test(file),
    ),
  }
}
