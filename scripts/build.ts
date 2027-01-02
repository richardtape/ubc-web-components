// Builds dist/. It builds in a folder of its own, then moves each file into place, then removes the old files.
// So dist/ holds only this build, and a test or a server that reads dist/ at the same time always finds each file.
// Maths, molecules and diagrams have a build of their own, content/scripts/build.ts. This one runs it at the end.
import { execFileSync } from 'node:child_process'
import { globSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { build, buildSync, type Plugin } from 'esbuild'
import { contentScript, extras } from '../src/extras.ts'
import { smallStyles, smallTheme, themeHead } from './styles.ts'
import { themeSource, themeValues } from './theme.ts'

const root = join(import.meta.dirname, '..')
const dist = join(root, 'dist')
const files = (folder: string) =>
  globSync('**/*', { cwd: folder, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(folder.length + 1))

const small: Plugin = {
  name: 'small styles',
  setup(build) {
    build.onLoad({ filter: /\/src\/.*\.ts$/ }, ({ path }) => ({
      loader: 'ts',
      contents: smallStyles(readFileSync(path, 'utf8'), path),
    }))
  },
}

// This folder is on the same disk as dist/, so a move is one step.
const fresh = mkdtempSync(join(root, 'node_modules', '.build-'))
try {
  // The types keep the documentation comments. They are for an editor, and no page loads them.
  for (const config of [
    ['-p', 'tsconfig.build.json'],
    ['-p', 'tsconfig.src.json'],
  ])
    execFileSync(join(root, 'node_modules/.bin/tsc'), [...config, '--outDir', fresh], { cwd: root, stdio: 'inherit' })
  // Each script of a page holds everything that it needs, so an old copy in a browser never asks for a file that is gone.
  // Each extra has one too: extras.ts has the list. The oldest browsers here are the ones that the README promises, or older.
  // speak-pieces is a part of ubc-speak that a browser loads as a file of its own, for the thread of the sound.
  // content/ builds its own script, at the end.
  const ofPage = [...new Set(Object.values(extras))].filter((file) => file !== contentScript)
  for (const [from, to] of [['index', 'ubc'], ...[...ofPage, 'speak-pieces'].map((file) => [file, file])])
    await build({
      plugins: [small],
      entryPoints: [join(root, `src/${from}.ts`)],
      outfile: join(fresh, `${to}.js`),
      bundle: true,
      minify: true,
      format: 'esm',
      charset: 'utf8',
      target: ['chrome140', 'edge140', 'firefox140', 'safari18'],
      logLevel: 'error',
    })
  // The server gets one file that a person can read.
  buildSync({
    entryPoints: [join(root, 'src/node.ts')],
    outfile: join(fresh, 'node.js'),
    bundle: true,
    format: 'esm',
    charset: 'utf8',
    platform: 'node',
    target: 'node20.11',
    logLevel: 'error',
  })
  writeFileSync(join(fresh, 'theme.css'), themeHead + smallTheme(themeSource()))
  writeFileSync(join(fresh, 'theme-values.txt'), themeValues())

  const built = files(fresh)
  for (const file of built) {
    mkdirSync(dirname(join(dist, file)), { recursive: true })
    renameSync(join(fresh, file), join(dist, file))
  }
  // content/ and content-server/ are of the other build, and it removes its own old files. Only the types in content/ are of this one:
  // those of the three elements name them.
  const ofContent = /^(?:content-server[\\/]|content[\\/](?!.*\.d\.ts$))/
  for (const file of files(dist))
    if (!built.includes(file) && !ofContent.test(file)) rmSync(join(dist, file), { force: true })
  execFileSync(process.execPath, ['content/scripts/build.ts', '--package', dist], { cwd: root, stdio: 'inherit' })
} catch (error) {
  // tsc and esbuild already printed their own errors. A command that is not there has the status null, and printed nothing.
  const { status, errors } = error as { status?: number | null; errors?: unknown }
  if (status == null && !errors) console.error(error)
  process.exitCode = 1
} finally {
  rmSync(fresh, { recursive: true, force: true })
}
