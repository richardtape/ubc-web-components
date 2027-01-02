// Decides which tests a change can touch. It reads no file: facts.ts does that. When it does not know, it chooses more.
//
// A test with the mark `onePage` is about the page in its title. Any other test is as wide as its spec file.
import type { Facts, Spec, Test } from './facts.ts'

/** Why a changed file runs what it runs. */
export type Reason = { file: string; why: string }

/** The answer for a list of changed files. `everything` says why all tests run, when they do. */
export type Choice = { tests: Test[]; elements: string[]; reasons: Reason[]; everything?: string }

/** What one changed file means. */
type Change = { file: string; why: string; tags: string[]; isEverything: boolean }

/** The settings of the tests, and the file that builds before each run. */
const settings =
  /^(package(-lock)?\.json|(content\/)?playwright\.config\.ts|tsconfig[\w.]*\.json|(content\/)?tests\/build\.ts)$/
/** `npm run docs` makes these from src/, pages/, examples/ and content/. */
const made = /^(docs\/|custom-elements\.json$|guide\/)/
const sources = /^(src|pages|examples|content|docs)\//
/** Maths, molecules and diagrams: content/, and their sources in src/content/. */
const isSecond = (file: string) => file.startsWith('content/') || file.startsWith('src/content/')
const list = (words: string[]) => [words.slice(0, -1).join(', '), words.at(-1)].filter(Boolean).join(' and ')

/** The page that a test is about: the path of a page of examples/ or docs/ in its title, when the test has the mark `onePage`.
 * Without the mark, a test with a page in its title can still add an element to that page. */
export function pageOf({ title, isOnePage }: Test, { pages }: Facts): string | undefined {
  if (!isOnePage) return undefined
  for (const part of title) {
    const path = /(?:^|[\s,])((?:examples|docs)\/[\w./-]+\.html)(?![\w/-])/.exec(part)?.[1]
    if (path && pages[path]) return path
  }
  return undefined
}

/** A path with `*` as a pattern. `*` is any text, also with `/`, because a spec makes the rest of such a path while it runs. */
const shapeOf = (name: string) =>
  new RegExp(
    `^${name
      .replaceAll('**/', '*')
      .split(/\*+/)
      .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
      .join('.*')}$`,
  )

const folderOf = (path: string) => /^examples\/[^/*]+\//.exec(path)?.[0]

/** A reader of the facts that keeps what it worked out for each spec. */
function makeReader(facts: Facts) {
  const shapes = new Map<string, RegExp[]>()
  const tags = new Map<string, Set<string>>()
  const shapesOf = (file: string) => {
    if (!shapes.has(file)) shapes.set(file, facts.specs[file]!.names.map(shapeOf))
    return shapes.get(file)!
  }
  /** The spec names this file, or the folder of examples that it is in. */
  const names = (file: string, changed: string) => {
    const folder = folderOf(changed)
    return (
      shapesOf(file).some((shape) => shape.test(changed)) ||
      (!!folder && facts.specs[file]!.names.some((name) => name.startsWith(folder)))
    )
  }
  /** The tags that a spec writes, and the ones on each page that it names. A spec that names a file of a folder of examples
   * can open each page there: the server of the folder gives them. */
  const tagsOf = (file: string) => {
    if (!tags.has(file)) {
      const onPages = Object.entries(facts.pages)
        .filter(([path]) => names(file, path))
        .flatMap(([, found]) => found)
      tags.set(file, new Set([...facts.specs[file]!.tags, ...onPages]))
    }
    return tags.get(file)!
  }
  /** The spec names this file itself, or a folder below `tests/` or `scripts/` that has it. A spec that reads all of `tests/`
   * knows nothing about one helper. */
  const namesClosely = (file: string, changed: string) =>
    facts.specs[file]!.names.some((name) => {
      const start = name.split('*')[0]!
      return name === changed || (start.split('/').length > 2 && names(file, changed) && changed.startsWith(start))
    })
  return { names, namesClosely, tagsOf }
}
type Reader = ReturnType<typeof makeReader>

/** What a changed file of src/ means: the elements that have it, or everything. */
function sourceChange(file: string, facts: Facts): Omit<Change, 'file'> {
  const all = Object.keys(facts.elements)
  const tags = all.filter((tag) => facts.elements[tag]!.includes(file)).sort()
  // The start file of the core imports it, so it is on each page, also when an element imports it too.
  if (facts.core.includes(file)) return { why: 'each page loads it, so everything runs', tags: [], isEverything: true }
  if (tags.length === all.length) return { why: 'each element uses it, so everything runs', tags, isEverything: true }
  if (tags.length) return { why: `a file of ${list(tags)}`, tags, isEverything: false }
  if (file.startsWith('src/theme/'))
    return { why: 'it has the look of ordinary HTML or of a pattern, so everything runs', tags, isEverything: true }
  // After a move, the new path is a file of its element, and each file that imported the old one changed its import.
  if (!facts.files.includes(file))
    return { why: 'it is gone, and the files that imported it changed too', tags, isEverything: false }
  if (facts.inNoScript.includes(file))
    return { why: 'it is in no script, so only the types of the package change', tags, isEverything: false }
  return { why: 'it belongs to no element, so everything runs', tags, isEverything: true }
}

/** What one changed file means, before we look at the tests. */
function changeOf(file: string, facts: Facts, { names, namesClosely }: Reader): Change {
  const some = (why: string): Change => ({ file, why, tags: [], isEverything: false })
  const every = (why: string): Change => ({ file, why: `${why}, so everything runs`, tags: [], isEverything: true })
  if (settings.test(file)) return every('it sets the tools of the tests')
  if (file.startsWith('scripts/') && !file.startsWith('scripts/tests/'))
    return every('the scripts build what the tests load')
  if (facts.specs[file] || file.endsWith('.spec.ts')) return some('a spec runs itself, and the specs that read it')
  if (file.startsWith('src/') && !isSecond(file)) return { file, ...sourceChange(file, facts) }
  if (isSecond(file)) return some('maths, molecules and diagrams: all tests of content/, and the docs')
  if (file.startsWith('examples/'))
    return some('an example: the tests of its folder, the specs that name it, and the docs')
  if (/^(pages|docs)\//.test(file)) return some('the docs')
  const specs = Object.entries(facts.specs).filter(([path, spec]) => spec.imports.includes(file) || names(path, file))
  const knows = specs.some(([path, spec]) => spec.imports.includes(file) || namesClosely(path, file))
  if (/^(tests|scripts)\//.test(file) && !knows) return every('no spec names it')
  return some(specs.length ? `${specs.length} spec files import or name it` : 'no test reads it')
}

/** A change touches a page of the docs. `npm run docs` makes the page from pages/ and examples/, and it shows maths, molecules and diagrams.
 * The words of the source are in it too. A spec checks that docs/ is what `npm run docs` makes, so the page is then a changed file itself. */
function touchesDocs(changed: string, page: string): boolean {
  if (/^(pages|examples)\//.test(changed) || isSecond(changed)) return true
  return changed === page || (changed.startsWith('docs/') && !/^docs\/[\w-]+\.html$/.test(changed))
}

/** A change touches a test that is about one page. */
function touchesPage(change: Change, page: string, file: string, facts: Facts, { names }: Reader): boolean {
  if (change.tags.some((tag) => facts.pages[page]!.includes(tag))) return true
  if (page.startsWith('docs/')) return touchesDocs(change.file, page)
  if (folderOf(change.file) === folderOf(page)) return true
  // Another page of examples/ is not this one. Any other file of examples/ that the spec names can be on each of its pages, as a theme is.
  // A file of src/ comes to a page only in an element, and the test adds none.
  return /^examples\/.*(?<!\.html)$/.test(change.file) && names(file, change.file)
}

/** A change touches a test that is as wide as its spec. */
function touchesSpec(change: Change, file: string, spec: Spec, { names, tagsOf }: Reader): boolean {
  const tags = tagsOf(file)
  if (change.tags.some((tag) => tags.has(tag))) return true
  // It reads the rules of all files of src/theme/ at once.
  if (change.file.startsWith('src/theme/') && spec.imports.includes('scripts/theme.ts')) return true
  // It names no element that we can find, so it can be about each of them.
  if (!tags.size && change.file.startsWith('src/') && !isSecond(change.file) && !isSecond(file)) return true
  if (names(file, change.file)) return true
  return sources.test(change.file) && spec.names.some((name) => made.test(name))
}

function touches(change: Change, test: Test, facts: Facts, reader: Reader): boolean {
  const spec = facts.specs[test.file]
  // A spec that we do not know is new, or its list is old. It runs.
  if (!spec || change.isEverything) return true
  if (change.file === test.file || spec.imports.includes(change.file)) return true
  const page = pageOf(test, facts)
  // Another spec is touched only when it reads this one, as a spec that checks all titles does.
  if (change.file.endsWith('.spec.ts')) return !page && reader.names(test.file, change.file)
  // tests/content.spec.ts tests these files in the package.
  if (isSecond(change.file) && (isSecond(test.file) || test.file === 'tests/content.spec.ts')) return true
  if (page) return touchesPage(change, page, test.file, facts, reader)
  return touchesSpec(change, test.file, spec, reader)
}

/** The tests that the changed files can touch, and why. */
export function choose(changed: string[], facts: Facts, tests: Test[]): Choice {
  const reader = makeReader(facts)
  const changes = [...new Set(changed)].sort().map((file) => changeOf(file, facts, reader))
  const first = changes.find((change) => change.isEverything)
  return {
    tests: tests.filter((test) => changes.some((change) => touches(change, test, facts, reader))),
    elements: [...new Set(changes.flatMap((change) => change.tags))].sort(),
    reasons: changes.map(({ file, why }) => ({ file, why })),
    ...(first && { everything: `${first.file}: ${first.why}` }),
  }
}
