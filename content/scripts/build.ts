// Builds maths, molecules and diagrams. `index.js` is for a server. `content/` is the folder that the app serves.
// `--package <folder>` builds into the dist/ of the package: `content/`, and `content-server/` for the server file. It removes old files only there.
// `--out <folder>` and `--renderers <folder>` are for the tests, which build it with renderers of their own. There, `index.js` stands beside `content/`.
// It needs `--package` or `--out`, because it removes files in that folder.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  existsSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { build, buildSync, type BuildOptions, type Plugin } from 'esbuild'
import { pageStyles } from '../../src/content/page-styles.ts'
import { kinds } from '../../src/content/safe.ts'
import { notices } from './notices.ts'

const root = join(import.meta.dirname, '..')
const source = join(root, '../src/content')
const { values } = parseArgs({
  options: { out: { type: 'string' }, package: { type: 'string' }, renderers: { type: 'string' } },
})
/** The build removes each file that it did not build. So a wrong folder stops it before it does anything. */
function refuse(why: string): never {
  console.error(why)
  process.exit(1)
}
if (values.package !== undefined && (!values.package || basename(resolve(values.package)) !== 'dist'))
  refuse(
    `--package needs a folder with the name dist, because the build removes files there. It got "${values.package}".`,
  )
if (values.out === '') refuse('--out needs a folder. The build removes files there.')
const into =
  values.package ?? values.out ?? refuse('The build needs --package or --out. It removes files in that folder.')
const dist = resolve(into)
/** The folder of the server file in dist, and the way from it to the folder that the app serves. */
const [serverFolder, wayToContent] = values.package ? ['content-server', '../content'] : ['', 'content']
const renderers = resolve(values.renderers ?? source)
const files = (folder: string) =>
  globSync('**/*', { cwd: folder, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(folder.length + 1))

// It builds in a folder of its own on the same disk, as the build of the core does. So a reader of dist/ always finds each file.
// For the package it is in node_modules, so no folder of ours shows beside the sources.
const beside = values.package ? join(root, '../node_modules') : dirname(dist)
mkdirSync(beside, { recursive: true })
const fresh = mkdtempSync(join(beside, '.build-'))
const server = join(fresh, serverFolder)
const browser: BuildOptions = {
  bundle: true,
  minify: true,
  format: 'esm',
  charset: 'utf8',
  legalComments: 'none',
  logLevel: 'error',
  target: ['chrome140', 'edge140', 'firefox140', 'safari18'],
}
/** Parts of Temml that formula.ts refuses: CD diagrams, commands of an author's own, pictures, classes, links to another equation, and rows with a number. They are 2.6 KB that nobody uses. Temml imports them itself, so only the build can leave them out. */
const refused = [
  'environments/cd',
  'functions/def',
  'functions/includegraphics',
  'functions/html',
  'functions/envTag',
  'functions/ref',
  'functions/label',
]
const isRefused =
  /[\\/]temml[\\/]src[\\/](?:environments[\\/]cd|functions[\\/](?:def|includegraphics|html|envTag|ref|label))\.js$/
/** Files of Temml that do more than we use, 0.8 KB: a mistake with a picture of its place, and lines that a browser can break, for maths with no annotation. */
const shorter: Record<string, string> = {
  ParseError: 'export default class ParseError extends Error {}',
  linebreaking: `import { MathNode, newDocumentFragment } from './mathMLTree'
    import { DocumentFragment } from './tree'
    const open = (node) => (node instanceof DocumentFragment ? node.children.flatMap(open) : [node])
    export default function setLineBreaks(expression, _, isDisplayMode) {
      const rows = [[]]
      let block = []
      const end = () => { if (block.length) rows.at(-1).push(new MathNode('mrow', block)); block = [] }
      for (const node of expression.flatMap(open)) {
        if (node.attributes?.linebreak !== 'newline') { block.push(node); continue }
        end()
        rows.at(-1).push(node)
        rows.push([])
      }
      end()
      if (!rows[1]) return newDocumentFragment(rows[0])
      const table = new MathNode('mtable', rows.map((row) => {
        const cell = new MathNode('mtd', row)
        cell.style.textAlign = 'left'
        return new MathNode('mtr', [cell])
      }))
      if (!isDisplayMode) {
        table.setAttribute('columnalign', 'left')
        table.setAttribute('rowspacing', '0em')
      }
      return table
    }`,
}
/** What to cut in the others. We write MathML as text, so nobody needs what makes parts of a page. And `\tag` never comes here, so nobody needs the table around it. */
const cut: Record<string, [RegExp, string]> = {
  mhchem: [/throw \[[^;]*;/g, 'throw 0;'], // its reasons are not in our words, so nobody sees them
  Settings: [/\n  isTrusted\([^]*?\n  \}/, ''], // only commands that we refuse ask for it
  buildMathML: [
    /const glue = [^]*?\n(?=\/\*\*\n \* Takes a full parse tree)/,
    'const taggedExpression = (all) => all\n',
  ],
}
const forPage: [RegExp, string] = [/\n  toNode\(\) \{[^]*?\n  \}/g, '']
const withoutRefused: Plugin = {
  name: 'without-refused-parts',
  setup: ({ onLoad }) => {
    onLoad({ filter: isRefused }, () => ({
      contents: "export function parseCD() { throw new Error('CD diagrams are left out') }",
    }))
    onLoad(
      {
        filter:
          /[\\/]temml[\\/](?:src|contrib[\\/]mhchem)[\\/](?:mhchem|ParseError|linebreaking|buildMathML|Settings|tree|domTree|mathMLTree)\.js$/,
      },
      ({ path }) => {
        const name = basename(path, '.js')
        const own = readFileSync(path, 'utf8')
        const contents = shorter[name] ?? own.replace(...(cut[name] ?? forPage))
        if (contents === own) throw new Error(`${path} has another form. Look at what to leave out.`)
        return { contents, resolveDir: dirname(path) }
      },
    )
  },
}
/** Parts of Mermaid that our diagrams never load: swimlanes, two other layouts, and tables for other fonts. They would be 72 KB of files.
 * `mermaid.ts` refuses a source that asks for them. The `import()` stays in the file, and nothing calls it. */
const unused = ['layout/swimlane', 'layout/tree', 'layout/compass', 'text/font-tables'].map(
  (each) => `@mermaid-js/core/${each}`,
)
try {
  // One file for each kind. The name has a hash of what is in it, so an old copy in a browser never meets a new content.js.
  // The server loads the same files. A big renderer can load parts of itself with import(), and each part is a file too.
  const libraries = new Set<string>()
  const hashed = async (from: string, chunkNames: string) => {
    const { metafile } = await build({
      ...browser,
      external: unused,
      entryPoints: [from],
      outdir: join(fresh, 'content'),
      entryNames: '[name]-[hash]',
      chunkNames,
      splitting: true,
      metafile: true,
      plugins: [withoutRefused],
    })
    const used = Object.keys(metafile.inputs).map((file) => file.replaceAll('\\', '/'))
    for (const file of used)
      for (const [, library] of file.matchAll(/node_modules\/((?:@[^/]+\/)?[^/]+)/g)) libraries.add(library!)
    // Another version of Temml can have them in another place. Then they would come back, and nobody would know.
    if (used.some((file) => file.includes('/temml/')))
      for (const each of [...refused, ...Object.keys(shorter)])
        if (!used.some((file) => file.endsWith(`/temml/src/${each}.js`)))
          throw new Error(`Temml has no src/${each}.js to change. Look for its new place.`)
    // Each part that comes with import() has an entryPoint too.
    return basename(
      Object.entries(metafile.outputs).find(
        ([, output]) => output.entryPoint && resolve(output.entryPoint) === from,
      )![0],
    )
  }
  const names: Record<string, string> = {}
  for (const kind of kinds) {
    const from = join(renderers, `${kind}.ts`)
    if (!existsSync(from)) continue
    names[kind] = await hashed(from, `${kind}-part-[hash]`)
  }
  // draw.ts and safe.ts, for the browser. content.js loads this file with the first renderer. A server has the same code in index.js.
  const drawFile = await hashed(join(source, 'draw.ts'), 'draw-part-[hash]')
  // The maths font has a hash in its name too. Its licence says that it goes with each copy.
  const fonts = join(root, 'fonts')
  const hash = createHash('sha256')
    .update(readFileSync(join(fonts, 'stix-two-math.woff2')))
    .digest('hex')
    .slice(0, 8)
    .toUpperCase()
  const font = `stix-two-math-${hash}.woff2`
  mkdirSync(join(fresh, 'content'), { recursive: true })
  copyFileSync(join(fonts, 'stix-two-math.woff2'), join(fresh, 'content', font))
  copyFileSync(join(fonts, 'OFL.txt'), join(fresh, 'content/stix-two-math-OFL.txt'))
  // The licences of the libraries say that their notices go with each copy.
  writeFileSync(join(fresh, 'content/THIRD_PARTY_NOTICES.txt'), notices(libraries))
  const define = { DRAW: JSON.stringify(drawFile), RENDERERS: JSON.stringify(names), FONT: JSON.stringify(font) }
  buildSync({
    ...browser,
    define,
    entryPoints: [join(source, 'content.ts')],
    outfile: join(fresh, 'content/content.js'),
  })
  buildSync({
    ...browser,
    entryPoints: [join(source, 'index.ts')],
    outfile: join(server, 'index.js'),
    define: { ...define, CONTENT: JSON.stringify(wayToContent) },
    minify: false,
    platform: 'node',
    target: 'node20.11',
  })
  writeFileSync(join(fresh, 'content/content.css'), pageStyles(font))
  execFileSync(join(root, '../node_modules/.bin/tsc'), ['-p', join(root, 'tsconfig.build.json'), '--outDir', server], {
    stdio: 'inherit',
  })

  const built = files(fresh)
  // content.css, content.js and index.js come last, because they name the others.
  const isLast = (file: string) => Number(/(content\.(css|js)|index\.js)$/.test(file))
  for (const file of built.sort((a, b) => isLast(a) - isLast(b))) {
    mkdirSync(dirname(join(dist, file)), { recursive: true })
    renameSync(join(fresh, file), join(dist, file))
  }
  // The package has other files in dist/, from the build of the core. The types in content/ are of that build too.
  const ours = values.package
    ? ['content', serverFolder]
        .flatMap((folder) => files(join(dist, folder)).map((file) => join(folder, file)))
        .filter((file) => !/^content[\\/].*\.d\.ts$/.test(file))
    : files(dist)
  for (const file of ours) if (!built.includes(file)) rmSync(join(dist, file), { force: true })
} catch (error) {
  const { status, errors } = error as { status?: number | null; errors?: unknown }
  if (status == null && !errors) console.error(error)
  process.exitCode = 1
} finally {
  rmSync(fresh, { recursive: true, force: true })
}
