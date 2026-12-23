// Builds dist/. It builds in a folder of its own, then moves each file into place, then removes the old files.
// So dist/ holds only this build, and a test or a server that reads dist/ at the same time always finds each file.
import { execFileSync } from 'node:child_process'
import { copyFileSync, globSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'

const root = join(import.meta.dirname, '..')
const dist = join(root, 'dist')
const files = (folder: string) => globSync('**/*', { cwd: folder, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name).slice(folder.length + 1))

// This folder is on the same disk as dist/, so a move is one step.
const fresh = mkdtempSync(join(root, 'node_modules', '.build-'))
try {
  // The scripts have no comments, because each person downloads them. The comments are in the .d.ts files and in custom-elements.json.
  // tsc takes the comments out of both or of none, so it makes them one after the other.
  const src = ['-p', 'tsconfig.src.json']
  for (const config of [['-p', 'tsconfig.build.json'], [...src, '--declaration', 'false', '--removeComments'], [...src, '--emitDeclarationOnly']])
    execFileSync(join(root, 'node_modules/.bin/tsc'), [...config, '--outDir', fresh], { cwd: root, stdio: 'inherit' })
  renameSync(join(fresh, 'index.js'), join(fresh, 'ubc.js'))
  copyFileSync(join(root, 'src/theme.css'), join(fresh, 'theme.css'))

  const built = files(fresh)
  for (const file of built) {
    mkdirSync(dirname(join(dist, file)), { recursive: true })
    renameSync(join(fresh, file), join(dist, file))
  }
  for (const file of files(dist)) if (!built.includes(file)) rmSync(join(dist, file), { force: true })
} catch (error) {
  // tsc already printed its own errors.
  if ((error as { status?: number }).status === undefined) console.error(error)
  process.exitCode = 1
} finally {
  rmSync(fresh, { recursive: true, force: true })
}
