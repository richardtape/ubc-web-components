// Builds the package. `dist/index.js` is for a server. `dist/content/` is the folder that the app serves.
// `--out <folder>` and `--renderers <folder>` are for the tests, which build it with renderers of their own.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, globSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { buildSync, type BuildOptions } from 'esbuild'
import { pageStyles } from '../src/page-styles.ts'
import { kinds } from '../src/safe.ts'

const root = join(import.meta.dirname, '..')
const { values } = parseArgs({ options: { out: { type: 'string' }, renderers: { type: 'string' } } })
const dist = resolve(values.out ?? join(root, 'dist'))
const renderers = resolve(values.renderers ?? join(root, 'src'))
const files = (folder: string) => globSync('**/*', { cwd: folder, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name).slice(folder.length + 1))

// It builds in a folder of its own on the same disk, as the build of the core does. So a reader of dist/ always finds each file.
mkdirSync(dirname(dist), { recursive: true })
const fresh = mkdtempSync(join(dirname(dist), '.build-'))
const browser: BuildOptions = {
  bundle: true, minify: true, format: 'esm', charset: 'utf8', legalComments: 'none', logLevel: 'error',
  target: ['chrome140', 'edge140', 'firefox140', 'safari18'],
}
try {
  // One file for each kind. The name has a hash of what is in it, so an old copy in a browser never meets a new content.js.
  // The server loads the same files. A big renderer can load parts of itself with import(), and each part is a file too.
  const names: Record<string, string> = {}
  for (const kind of kinds) {
    const from = join(renderers, `${kind}.ts`)
    if (!existsSync(from)) continue
    const { metafile } = buildSync({
      ...browser, entryPoints: [from], outdir: join(fresh, 'content'), entryNames: '[name]-[hash]', chunkNames: `${kind}-part-[hash]`, splitting: true, metafile: true,
    })
    names[kind] = basename(Object.entries(metafile.outputs).find(([, output]) => output.entryPoint)![0])
  }
  // The maths font has a hash in its name too. Its licence says that it goes with each copy.
  const fonts = join(root, 'fonts')
  const hash = createHash('sha256').update(readFileSync(join(fonts, 'stix-two-math.woff2'))).digest('hex').slice(0, 8).toUpperCase()
  const font = `stix-two-math-${hash}.woff2`
  mkdirSync(join(fresh, 'content'), { recursive: true })
  copyFileSync(join(fonts, 'stix-two-math.woff2'), join(fresh, 'content', font))
  copyFileSync(join(fonts, 'OFL.txt'), join(fresh, 'content/stix-two-math-OFL.txt'))
  const define = { RENDERERS: JSON.stringify(names), FONT: JSON.stringify(font) }
  buildSync({ ...browser, define, entryPoints: [join(root, 'src/elements.ts')], outfile: join(fresh, 'content/content.js') })
  buildSync({ ...browser, define, entryPoints: [join(root, 'src/index.ts')], outfile: join(fresh, 'index.js'), minify: false, platform: 'node', target: 'node20.11' })
  writeFileSync(join(fresh, 'content/content.css'), pageStyles(font))
  execFileSync(join(root, '../node_modules/.bin/tsc'), ['-p', join(root, 'tsconfig.build.json'), '--outDir', fresh], { stdio: 'inherit' })

  const built = files(fresh)
  // content.css and content.js come last, because they name the others.
  const isLast = (file: string) => Number(/content\.(css|js)$/.test(file))
  for (const file of built.sort((a, b) => isLast(a) - isLast(b))) {
    mkdirSync(dirname(join(dist, file)), { recursive: true })
    renameSync(join(fresh, file), join(dist, file))
  }
  for (const file of files(dist)) if (!built.includes(file)) rmSync(join(dist, file), { force: true })
} catch (error) {
  const { status, errors } = error as { status?: number | null; errors?: unknown }
  if (status == null && !errors) console.error(error)
  process.exitCode = 1
} finally {
  rmSync(fresh, { recursive: true, force: true })
}
