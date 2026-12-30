// The sizes of files, as the rule `max-lines` of ESLint counts them, and the check of the list in limits.js.
import { existsSync, globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Linter } from 'eslint'
import tseslint from 'typescript-eslint'

export const fileLimit = 500
export const lineCount = { skipBlankLines: true, skipComments: true }

/** The lines of code in a file. ESLint counts them, so this number and the rule always agree. */
function sizeOf(root, path) {
  const config = {
    files: ['**/*.ts'],
    languageOptions: { parser: tseslint.parser },
    rules: { 'max-lines': ['error', { ...lineCount, max: 0 }] },
  }
  const code = readFileSync(join(root, path), 'utf8')
  const [fault] = new Linter().verify(code, [config], { filename: path, allowInlineConfig: false })
  if (!fault) return 0
  const count = fault.ruleId === 'max-lines' && /\((\d+)\)/.exec(fault.message)
  if (!count) throw new Error(`${path}: ESLint did not count the lines. It said: ${fault.message}`)
  return Number(count[1])
}

/** The faults in the list of limits, as sentences. */
export function faultsIn(limits, root) {
  return Object.entries(limits).flatMap(([path, { lines, reason }]) => {
    if (!/^(content\/)?src\/.+\.ts$/.test(path)) return `${path} has no limit on its size. Take the entry out.`
    if (!existsSync(join(root, path))) return `${path} does not exist. Take the entry out.`
    const size = sizeOf(root, path)
    if (size <= fileLimit) return `${path} has ${size} lines now, and ${fileLimit} is the limit. Take the entry out.`
    if (size < lines) return `${path} has ${size} lines now, not ${lines}. Lower the entry to ${size}.`
    return reason?.trim() ? [] : `${path} has no reason. Write why the file is large.`
  })
}

/** The entries that the files need now, as code for limits.js. A reason that is there stays. */
export function entriesFor(limits, root) {
  const paths = globSync(['src/**/*.ts', 'content/src/**/*.ts'], { cwd: root }).map((path) =>
    path.replaceAll('\\', '/'),
  )
  const entries = paths.sort().flatMap((path) => {
    const lines = sizeOf(root, path)
    if (lines <= fileLimit) return []
    return `  '${path}': { lines: ${lines}, reason: ${JSON.stringify(limits[path]?.reason ?? '')} },\n`
  })
  return `export const limits = {\n${entries.join('')}}`
}
