// Makes custom-elements.json: every attribute, property, method, event, slot, part and named value of each element.
// The analyser reads the documentation comments. This file then takes out what is not public, and adds the named values.
// It calls the analyser as a function, because the command writes in package.json.
import { globSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, posix } from 'node:path'
import { contentScript, extras } from '../src/extras.ts'
import { themeSource, themeValues } from './theme.ts'

/** `fieldName` is the property of an attribute, and `attribute` is the attribute of a property. */
export type Entry = {
  name: string
  fieldName?: string
  description?: string
  type?: { text: string }
  default?: string
}
export type Member = Entry & { kind: 'field' | 'method'; static?: true; attribute?: string }
export type ElementDoc = {
  name: string
  tagName: string
  description: string
  attributes: Entry[]
  members: Member[]
  events: Entry[]
  slots: Entry[]
  cssParts: Entry[]
  cssProperties: Entry[]
}
export type Value = {
  name: string
  default: string
  description: string
  layer: 'base' | 'shared' | 'element' | 'given'
}
type Module = { path: string; declarations: (Partial<ElementDoc> & { members?: Member[] })[] }

/** A tag is a prefix, a hyphen and a name of one word. `ubc-` is for the elements that we adopted. Until then, an extra has the prefix of the faculty that made it. */
export const tagShape = /^[a-z]+-[a-z]+$/
/** The name of an element without its prefix. Its files have this name. */
export const nameOf = (tagName: string): string => tagName.slice(tagName.indexOf('-') + 1)

const root = join(import.meta.dirname, '..')
const read = (file: string) => readFileSync(join(root, file), 'utf8')
const load = createRequire(join(root, 'node_modules/@custom-elements-manifest/analyzer/index.js'))

/**
 * Every named value, from src/theme/: the base values in :root, and the list in values.txt.
 * A base value has its description after it, or in the first line of the comment above it. A colour that is made from another one
 * has its results at the end of that line, "A quiet area on the page: #e6edf5, #0c3059", because nobody can read the formula as a colour.
 */
export function namedValues(): Value[] {
  const css = themeSource()
  const rules = css.slice(css.indexOf('/* Layer 1'), css.indexOf(':where([data-ubc-brand])'))
  const base = [
    ...rules.matchAll(/(?:\/\*((?:(?!\*\/)[\s\S])*)\*\/\s*)?(--ubc-[\w-]+): ([^;]+);(?: \/\* (.+?) \*\/)?/g),
  ].map(([, above = '', name, value, after = above.split('\n')[0]!.trim()]): Value => {
    const [, words, light, dark] = /^(.+?)(?:: (#\w{6}), (#\w{6}))?\.?$/.exec(after) ?? []
    const description = words
      ? `${words[0]!.toUpperCase()}${words.slice(1)}.${light ? ' We make it from `--ubc-color-brand`.' : ''}`
      : ''
    return { name: name!, default: light ? `light-dark(${light}, ${dark})` : value!, description, layer: 'base' }
  })
  const list = themeValues()
  const parts = (
    [
      ['shared', 'Layer 2:'],
      ['element', 'Layer 3:'],
      ['given', 'An element sets these'],
    ] as const
  ).map(([layer, start]) => ({ layer, at: list.indexOf(start) }))
  const listed = [...list.matchAll(/^\s*(--[a-z]+-[\w-]+) \| (.+?) \| (.+)$/gm)].map(
    (match): Value => ({
      name: match[1]!,
      default: match[2]!,
      description: match[3]!,
      layer: parts.findLast(({ at }) => at < match.index)!.layer,
    }),
  )
  return [...base, ...listed]
}

// The few parts of the TypeScript compiler that this file uses. It is the compiler of the analyser: the one of the build has no such functions.
type Syntax = object
type Names = { elements?: { isTypeOnly: boolean }[] }
/** An import or an export has these fields. Any other statement has none of them. */
type Statement = Syntax & {
  moduleSpecifier?: { text: string }
  isTypeOnly?: boolean
  importClause?: { name?: Syntax; isTypeOnly: boolean; namedBindings?: Names }
  exportClause?: Names
}
type SourceFile = Syntax & { statements: Statement[] }
type Compiler = {
  ScriptTarget: { ES2022: number }
  ModifierFlags: { Private: number; Protected: number }
  createSourceFile(path: string, source: string, target: number, withParents: boolean): SourceFile
  forEachChild(node: Syntax, visit: (child: Syntax) => void): void
  getCombinedModifierFlags(member: Syntax): number
  isClassDeclaration(node: Syntax): node is Syntax & { members: (Syntax & { name?: { text: string } })[] }
  isPrivateIdentifier(node: Syntax): boolean
  isStringLiteralLike(node: Syntax): node is Syntax & { text: string }
  isTemplateHead(node: Syntax): node is Syntax & { text: string }
  isTemplateMiddleOrTemplateTail(node: Syntax): node is Syntax & { text: string }
  isVariableDeclaration(node: Syntax): node is Syntax & { name: { text?: string }; initializer?: Syntax }
  isAsExpression(node: Syntax): node is Syntax & { expression: Syntax }
  isObjectLiteralExpression(node: Syntax): node is Syntax & { properties: Syntax[] }
  isPropertyAssignment(node: Syntax): node is Syntax & { name: { text: string }; initializer: Syntax }
  isArrayLiteralExpression(node: Syntax): node is Syntax & { elements: Syntax[] }
}
const loadCompiler = () => load('typescript') as Compiler

const parse = (path: string, source: string) => {
  const ts = loadCompiler()
  return ts.createSourceFile(path, source, ts.ScriptTarget.ES2022, true)
}

/** The relative imports of a file. An import of only types gives the file no styles, so it counts only with `withTypes`. */
function importsOf(path: string, source: string, withTypes: boolean): string[] {
  const isOnlyTypes = ({ importClause, exportClause, isTypeOnly }: Statement) => {
    const names = (importClause?.namedBindings ?? exportClause)?.elements
    return (
      isTypeOnly ||
      importClause?.isTypeOnly ||
      (!importClause?.name && !!names?.length && names.every((name) => name.isTypeOnly))
    )
  }
  return parse(path, source)
    .statements.filter((statement) => withTypes || !isOnlyTypes(statement))
    .flatMap(({ moduleSpecifier }) => moduleSpecifier?.text ?? [])
    .filter((from) => from.startsWith('.'))
    .map((from) => posix.join(posix.dirname(path), from))
}

/** A file and all that it imports, to the end. Each file is there once, and the nearest are first. */
export function filesOf(path: string, { withTypes = false, read: readFile = read } = {}): string[] {
  const files = new Set([path])
  // A Set also gives the files that we add while we go through it.
  for (const file of files) for (const each of importsOf(file, readFile(file), withTypes)) files.add(each)
  return [...files]
}

/**
 * The files with the drawing and the rules of maths, a molecule or a diagram. Its script loads them later, so no import of the element
 * names them. It is an empty list for any other element.
 */
export function loadedLaterBy(tag: string): string[] {
  const name = `src/content/${nameOf(tag)}`
  return extras[tag] === contentScript ? [`${name}.ts`, `${name}-styles.ts`] : []
}

/** The words in quotation marks and backticks in a file, so without its comments. Without `withClasses`, it leaves out what is in a class. */
export function stringsIn(path: string, withClasses: boolean): string[] {
  const ts = loadCompiler()
  const found: string[] = []
  const visit = (node: Syntax): void => {
    if (ts.isClassDeclaration(node) && !withClasses) return
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node))
      found.push(node.text)
    ts.forEachChild(node, visit)
  }
  visit(parse(path, read(path)))
  return found
}

/** Our words of an element that an app can change with its property `words`. `texts` has one text, or two when the second is for a special case. */
export type OurWords = { about: string; words: { name: string; texts: string[] }[] }

/**
 * The words of an element, from the object `defaults` in its file or in a file that it imports. `about` is the comment above that object.
 * An element with no such object has no words to change.
 */
export function wordsOf(path: string): OurWords | undefined {
  const ts = loadCompiler()
  const textsOf = (node: Syntax): string[] => {
    if (ts.isStringLiteralLike(node)) return [node.text]
    if (ts.isArrayLiteralExpression(node)) return node.elements.flatMap(textsOf)
    throw new Error(`${path}: each of \`defaults\` is a text, or a list of texts`)
  }
  for (const file of filesOf(path, { withTypes: true })) {
    const source = read(file)
    let found: OurWords | undefined
    const visit = (node: Syntax): void => {
      if (ts.isVariableDeclaration(node) && node.name.text === 'defaults' && node.initializer) {
        const object = ts.isAsExpression(node.initializer) ? node.initializer.expression : node.initializer
        if (ts.isObjectLiteralExpression(object))
          found = {
            about: /\/\*\* (.+?) \*\/\n(?:export )?const defaults = /s.exec(source)?.[1] ?? '',
            words: object.properties
              .filter((each) => ts.isPropertyAssignment(each))
              .map((each) => ({ name: each.name.text, texts: textsOf(each.initializer) })),
          }
      }
      if (!found) ts.forEachChild(node, visit)
    }
    visit(parse(file, source))
    if (found) return found
  }
  return undefined
}

const valuesIn = (css: string) =>
  [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/var\(\s*(--[a-z]+-[\w-]+)/g)].map((match) => match[1]!)

/**
 * The named values that an element uses: in its own styles, in all the files that it imports or loads later, and in the rules of theme.css for it.
 * It can import a function or some styles from the file of another element. The class there is the other element, so its values do not count.
 */
function valuesOf(tag: string, path: string, all: Value[]): Entry[] {
  const files = new Set([path, ...loadedLaterBy(tag)].flatMap((file) => filesOf(file)))
  const code = [...files].flatMap((file) => stringsIn(file, file === path || !file.startsWith('src/elements/')))
  const rules = [
    ...themeSource()
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .matchAll(/([^{}]+)\{([^{}]*)\}/g),
  ]
    .filter(([, selector]) => new RegExp(`${tag}(?![\\w-])`).test(selector!))
    .map(([, , body]) => body!)
  const used = new Set([...code, ...rules].flatMap(valuesIn))
  return all
    .filter(({ name }) => used.has(name) || name.startsWith(`--${tag}-`))
    .map(({ name, default: value, description }) => ({ name, description, default: value }))
}

/** Puts the shape of an exported type where its name is, because a reader of the manifest does not have the source.
 * `files` are the texts of the file of the element and of all that it imports, and the first one that has the type counts. The type can have more than one line, comments, and another such type in it. */
function spellOut(type: string, files: string[]): string {
  const [, name, list = ''] = /^(\w+)(\[\])?$/.exec(type) ?? []
  if (!name) return type
  const shape = files
    .map((file) => new RegExp(`^export type ${name} = (\\{\\n[^]*?^\\}|.+)`, 'm').exec(file)?.[1])
    .find(Boolean)
  if (!shape) return type
  if (!shape.includes('\n')) {
    // A reader does not have that other type, so the name says more.
    const isOurs = (word: string) => files.some((file) => new RegExp(`^export type ${word} = `, 'm').test(file))
    return (shape.match(/\b[A-Z]\w+/g) ?? []).some(isOurs) ? type : `${shape}${list}`
  }
  const lines = shape
    .replace(/\/\*[^]*?\*\/|\/\/.*/g, '')
    .split('\n')
    .slice(1, -1)
    .map((line) => line.trim())
    .filter(Boolean)
  return `{ ${lines.map((line) => line.replace(/: (\w+(?:\[\])?)$/, (_, inner: string) => `: ${spellOut(inner, files)}`)).join('; ')} }${list}`
}

/** The class that maths, molecules and diagrams share. It has their property `source`, so their reference needs its members too. */
const sharedClass = 'src/content/drawings/base.ts'

/** The members of each class that a page can use. The analyser also gives private parts, and properties of other objects. */
function publicMembers(ts: Compiler, file: SourceFile): Set<string> {
  const names = new Set<string>()
  for (const statement of file.statements)
    if (ts.isClassDeclaration(statement))
      for (const member of statement.members) {
        const flags = ts.getCombinedModifierFlags(member)
        const isHidden = flags & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected)
        if (!isHidden && member.name && !ts.isPrivateIdentifier(member.name)) names.add(member.name.text)
      }
  return names
}

/** What each element has for itself, or for the browser to call. */
const ownUse = new Set([
  'tag',
  'styles',
  'observedAttributes',
  'switches',
  'connectedCallback',
  'disconnectedCallback',
  'attributeChangedCallback',
  'formAssociated',
  'formDisabledCallback',
  'formStateRestoreCallback',
])

export async function makeManifest() {
  const { create } = await import(load.resolve('./src/create.js'))
  const ts = loadCompiler()
  const paths = globSync('src/elements/*.ts', { cwd: root }).sort()
  const files = paths.map((path) => parse(path, read(path)))
  const shared = parse(sharedClass, read(sharedClass))
  // The analyser gives an element the members of the class that it extends, when it has the file of that class.
  const all = create({ modules: [...files, shared] }) as { modules: Module[] }
  const modules = all.modules.filter(({ path }) => path !== sharedClass)
  const values = namedValues()

  const elements = modules.map(({ path, declarations }) => {
    const sources = filesOf(path, { withTypes: true }).map(read)
    const ownMembers = publicMembers(ts, files[paths.indexOf(path)]!)
    const isPublic = new Set([...ownMembers, ...(filesOf(path).includes(sharedClass) ? publicMembers(ts, shared) : [])])
    const found = declarations.find(({ tagName }) => tagName)
    if (!found) throw new Error(`${path} has no element with @element in its comment`)
    const list = (entries: Entry[] | undefined) =>
      (entries ?? []).map(({ name, type, default: value, description = '' }) => ({
        name,
        ...(type && { type: { text: spellOut(type.text, sources) } }),
        ...(value && { default: value }),
        description,
      }))
    const members = (found.members ?? [])
      .filter(({ name }) => isPublic.has(name) && !ownUse.has(name))
      .map(({ kind, name, static: isStatic, type, description = '' }) => ({
        kind,
        name,
        ...(isStatic && { static: isStatic }),
        ...(type && { type: { text: spellOut(type.text, sources) } }),
        description,
      }))
    // `define` makes the setting of each attribute. It has the type and the words of its attribute.
    const attributes = list(found.attributes).map((entry) => ({
      ...entry,
      fieldName: entry.name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase()),
    }))
    const settings = attributes.map(({ name, fieldName, type, description }) => ({
      kind: 'field' as const,
      name: fieldName,
      attribute: name,
      ...(type && { type: { text: `${type.text} | null` } }),
      description,
    }))
    const isSetting = ({ name }: Entry) => settings.some((setting) => setting.name === name)
    if (members.filter(isSetting).length !== settings.length)
      throw new Error(`${path}: write "declare" for each of ${settings.map(({ name }) => name).join(', ')}`)
    const element = {
      kind: 'class',
      customElement: true,
      name: found.name!,
      tagName: found.tagName!,
      description: found.description ?? '',
      attributes,
      members: [...settings, ...members.filter((member) => !isSetting(member))],
      events: list(found.events),
      slots: list(found.slots),
      cssParts: list(found.cssParts),
      cssProperties: valuesOf(found.tagName!, path, values),
    }
    return element
  })
  /** The script that defines an element: the core, or the one of an extra. */
  const scriptOf = (tagName: string) => `dist/${extras[tagName] ?? 'ubc'}.js`
  return {
    schemaVersion: '1.0.0',
    readme: 'README.md',
    // The page loads ubc.js, which defines most elements, and loads the script of an extra by itself. They export nothing to import.
    modules: [...new Set(['dist/ubc.js', ...elements.map(({ tagName }) => scriptOf(tagName))])].map((path) => {
      const own = elements.filter(({ tagName }) => scriptOf(tagName) === path)
      return {
        kind: 'javascript-module',
        path,
        declarations: own,
        exports: own.map(({ name, tagName }) => ({
          kind: 'custom-element-definition',
          name: tagName,
          declaration: { name, module: path },
        })),
      }
    }),
  }
}

export type Manifest = Awaited<ReturnType<typeof makeManifest>>
export const elementsOf = (manifest: Manifest): ElementDoc[] =>
  manifest.modules.flatMap(({ declarations }) => declarations as unknown as ElementDoc[])
