// A copy of this repository, for a test that adds an element to it.
import { cpSync, mkdirSync, readdirSync, realpathSync, symlinkSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')

/** Copies what a build needs into this folder, which a test gets from `outputPath`. The packages are a link to ours. */
export function copyTo(folder: string): void {
  mkdirSync(folder, { recursive: true })
  for (const name of readdirSync(root))
    if (
      /^(?:accessibility|content|docs|examples|guide|pages|scripts|src|tests)$|\.(?:json|ts|md)$|^LICENSE$/.test(name)
    )
      cpSync(join(root, name), join(folder, name), { recursive: true })
  symlinkSync(realpathSync(join(root, 'node_modules')), join(folder, 'node_modules'))
}
