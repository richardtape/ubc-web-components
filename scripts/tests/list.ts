// Asks Playwright which tests the core has, and writes the list of the ones to run in the form that Playwright reads.
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import type { Test } from './facts.ts'

const root = join(import.meta.dirname, '../..')
type Suite = {
  title: string
  file?: string
  suites?: Suite[]
  specs?: { title: string; file: string; tags?: string[] }[]
}

/** Runs Playwright from the root. `inherit` shows what it prints. */
export function playwright(args: string[], inherit = false) {
  const node = ['--disable-warning=ExperimentalWarning', join(root, 'node_modules/@playwright/test/cli.js')]
  return spawnSync(process.execPath, [...node, 'test', ...args], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    stdio: inherit ? 'inherit' : ['ignore', 'pipe', 'inherit'],
  })
}

/** Each test of the core, as Playwright lists it with these arguments. It opens no browser. It needs dist/, because some specs import it. */
export function listTests(args: string[] = []): Test[] {
  const { stdout, status } = playwright(['--list', '--project=chromium', '--reporter=json', ...args])
  const start = stdout.indexOf('{')
  if (status !== 0 || start < 0)
    throw new Error('Playwright could not list the tests. Run it to see why: npx playwright test --list')
  const tests: Test[] = []
  const read = (suite: Suite, file: string, groups: string[]) => {
    for (const spec of suite.specs ?? []) {
      const isOnePage = (spec.tags ?? []).some((tag) => tag.replace('@', '') === 'one-page')
      const helper = `tests/${spec.file}`
      tests.push({
        file,
        title: [...groups, spec.title],
        ...(isOnePage && { isOnePage }),
        ...(helper !== file && { helper }),
      })
    }
    for (const inner of suite.suites ?? []) read(inner, file, [...groups, inner.title])
  }
  for (const suite of (JSON.parse(stdout.slice(start)) as { suites: Suite[] }).suites)
    read(suite, `tests/${suite.file}`, [])
  return tests
}

/** The lines of a file for `--test-list`: one for each test, with the file of its code, from the folder of the tests.
 * Playwright finds a test by that file, which is a helper for the tests that `checkExamples` makes. It loads a spec only when a line
 * names it. So each spec also has a line of its own, with an empty title that no test has. */
export function linesFor(chosen: Test[]): string[] {
  const name = (file: string) => file.slice('tests/'.length)
  const lines = chosen.flatMap(({ file, title, helper }) => [
    `${name(file)} ›`,
    [name(helper ?? file), ...title].join(' › '),
  ])
  return [...new Set(lines)]
}
