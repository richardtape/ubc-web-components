// Builds dist/. It builds in a folder of its own, then moves each file into place, then removes the old files.
// So dist/ holds only this build, and a test or a server that reads dist/ at the same time always finds each file.
import { execFileSync } from 'node:child_process'
import { copyFileSync, globSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { build, buildSync, type Plugin } from 'esbuild'
import { extras } from '../src/extras.ts'

const root = join(import.meta.dirname, '..')
const dist = join(root, 'dist')
const files = (folder: string) => globSync('**/*', { cwd: folder, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name).slice(folder.length + 1))

/** Takes the comments and the line ends out of the styles of the elements, which esbuild leaves in: it sees only a string.
 * It changes nothing else. A space stays where a line ended, because a space can have a meaning in CSS. */
const smallStyles: Plugin = {
  name: 'small styles',
  setup(build) {
    build.onLoad({ filter: /\/src\/.*\.ts$/ }, ({ path }) => ({
      loader: 'ts',
      contents: readFileSync(path, 'utf8').replace(/(?<=(?:[sS]tyles|quietButton) = `)[^`]*(?=`)/g, (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, ' ')),
    }))
  },
}

// This folder is on the same disk as dist/, so a move is one step.
const fresh = mkdtempSync(join(root, 'node_modules', '.build-'))
try {
  // The types keep the documentation comments. They are for an editor, and no page loads them.
  for (const config of [['-p', 'tsconfig.build.json'], ['-p', 'tsconfig.src.json']])
    execFileSync(join(root, 'node_modules/.bin/tsc'), [...config, '--outDir', fresh], { cwd: root, stdio: 'inherit' })
  // Each script of a page holds everything that it needs, so an old copy in a browser never asks for a file that is gone.
  // Each extra has one too: extras.ts has the list. The oldest browsers here are the ones that the README promises, or older.
  for (const [from, to] of [['index', 'ubc'], ...[...new Set(Object.values(extras))].map((file) => [file, file])])
    await build({
      plugins: [smallStyles],
      entryPoints: [join(root, `src/${from}.ts`)], outfile: join(fresh, `${to}.js`), bundle: true, minify: true, format: 'esm', charset: 'utf8',
      target: ['chrome140', 'edge140', 'firefox140', 'safari18'], logLevel: 'error',
    })
  // The server gets one file that a person can read.
  buildSync({
    entryPoints: [join(root, 'src/node.ts')], outfile: join(fresh, 'node.js'), bundle: true, format: 'esm', charset: 'utf8',
    platform: 'node', target: 'node20.11', logLevel: 'error',
  })
  copyFileSync(join(root, 'src/theme.css'), join(fresh, 'theme.css'))

  const built = files(fresh)
  for (const file of built) {
    mkdirSync(dirname(join(dist, file)), { recursive: true })
    renameSync(join(fresh, file), join(dist, file))
  }
  for (const file of files(dist)) if (!built.includes(file)) rmSync(join(dist, file), { force: true })
} catch (error) {
  // tsc and esbuild already printed their own errors. A command that is not there has the status null, and printed nothing.
  const { status, errors } = error as { status?: number | null; errors?: unknown }
  if (status == null && !errors) console.error(error)
  process.exitCode = 1
} finally {
  rmSync(fresh, { recursive: true, force: true })
}
