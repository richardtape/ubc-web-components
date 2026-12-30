import { globSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { expect, test } from '@playwright/test'
import { elementsOf, filesOf, nameOf, namedValues, type ElementDoc, type Manifest } from '../scripts/manifest.ts'

const root = join(import.meta.dirname, '..')
const read = (file: string) => readFileSync(join(root, file), 'utf8')
const elements = (): ElementDoc[] => elementsOf(JSON.parse(read('custom-elements.json')) as Manifest)
const valuesFor = (tag: string) =>
  elements()
    .find(({ tagName }) => tagName === tag)!
    .cssProperties.map(({ name }) => name)

/** The files that a file imports for more than a type. This is a second opinion: it does not use the parser of scripts/manifest.ts. */
const importsIn = (path: string) =>
  [
    ...read(path).matchAll(
      /^(?:import|export)\s+(?!type\s)(?:([\w$*,\s]*(?:\{[^}]*\})?)\s*from\s*)?['"](\.[^'"]+)['"]/gm,
    ),
  ]
    .filter(([, names = '']) => !/^\{(?:\s*type\s[^,}]+,?)+\s*\}$/.test(names.trim()))
    .map(([, , from]) => posix.join(posix.dirname(path), from!))

const allFilesOf = (path: string, found = new Set<string>()): Set<string> => {
  if (!found.has(path)) {
    found.add(path)
    for (const each of importsIn(path)) allFilesOf(each, found)
  }
  return found
}

test.describe('the reference', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'It reads files, and opens no page.')

  test('each element has each named value that its code uses, in all the files that it imports', () => {
    const real = new Set(namedValues().map(({ name }) => name))
    const missing: string[] = []
    const paths = globSync('src/elements/*.ts', { cwd: root }).sort()
    expect(paths).toHaveLength(elements().length)
    for (const path of paths) {
      const element = elements().find(({ tagName }) => `src/elements/${nameOf(tagName)}.ts` === path)!
      const has = new Set(element.cssProperties.map(({ name }) => name))
      for (const file of allFilesOf(path)) {
        // An element can use a function or some styles from the file of another element. The class there is not its own.
        const isOther = file !== path && file.startsWith('src/elements/')
        const code = (isOther ? read(file).replace(/^export class [^]*?^\}/gm, '') : read(file)).replace(
          /\/\*[^]*?\*\//g,
          '',
        )
        for (const [, name] of code.matchAll(/var\(\s*(--[\w-]+)/g))
          if (real.has(name!) && !has.has(name!)) {
            has.add(name!)
            missing.push(`${element.tagName} ${name} (${file})`)
          }
      }
    }
    expect(missing).toEqual([])
  })

  test('an element does not have the values of another element whose file it imports', () => {
    expect(valuesFor('ubc-chat')).not.toContain('--ubc-turn-me-background')
    expect(valuesFor('ubc-cite')).not.toContain('--ubc-prose-width')
    // These are in the styles that ubc-cite takes from the file of ubc-sources.
    expect(valuesFor('ubc-cite')).toEqual(
      expect.arrayContaining(['--ubc-space-1', '--ubc-space-2', '--ubc-color-line']),
    )
  })

  test('the page of an element does not say that a value of another element changes only this one', () => {
    const tags = elements().map(({ tagName }) => tagName)
    for (const tag of tags) {
      const own = /<h3 id="own-values">[^]*?<\/table>/.exec(read(`docs/${tag}.html`))?.[0] ?? ''
      const others = [...own.matchAll(/<th scope="row"><code>(--[\w-]+)/g)]
        .map(([, name]) => name!)
        .filter((name) => tags.some((other) => other !== tag && name.startsWith(`--${other}-`)))
      expect(others, tag).toEqual([])
    }
  })

  test('a type that only names another one of ours keeps its name, which an app can import', () => {
    for (const [tag, type] of [
      ['ubc-notes', 'NoteWords'],
      ['ubc-record', 'RecordWords'],
      ['ubc-upload', 'UploadWords'],
    ]) {
      const { members } = elements().find(({ tagName }) => tagName === tag)!
      expect(members.find(({ name }) => name === 'words')!.type!.text, tag).toContain(type!)
      expect(read('src/types.ts')).toMatch(new RegExp(`export type \\{[^}]*\\b${type}\\b`))
    }
  })

  test('it follows each import once, on one line or on more, and knows an import of only types', () => {
    const made: Record<string, string> = {
      'src/elements/made.ts': `import {\n  one, // it's a word\n  type One,\n} from '../made/one.ts'\nimport type { Two } from '../made/two.ts'\nimport { type Three } from "../made/three.ts"\nimport { join } from 'node:path'`,
      'src/made/one.ts': `export { four } from './four.ts'\nconst words = "import { no } from './no.ts'" // import './no.ts'`,
      'src/made/two.ts': `import '../elements/made.ts'`,
      'src/made/three.ts': '',
      'src/made/four.ts': `import { one } from './one.ts'\nimport { made } from '../elements/made.ts'`,
    }
    const from = (path: string) => made[path]!
    expect(filesOf('src/elements/made.ts', { read: from })).toEqual([
      'src/elements/made.ts',
      'src/made/one.ts',
      'src/made/four.ts',
    ])
    expect(filesOf('src/elements/made.ts', { withTypes: true, read: from })).toEqual([
      'src/elements/made.ts',
      'src/made/one.ts',
      'src/made/two.ts',
      'src/made/three.ts',
      'src/made/four.ts',
    ])
  })
})
