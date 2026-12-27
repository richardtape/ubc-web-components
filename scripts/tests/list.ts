// Asks Playwright which tests the core has, and writes the list of the ones to run in the form that Playwright reads.
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import type { Test } from './facts.ts'

const root = join(import.meta.dirname, '../..')
type Suite = { title: string; file?: string; suites?: Suite[]; specs?: { title: string; tags?: string[] }[] }

/** Runs Playwright from the root. `inherit` shows what it prints. */
export function playwright(args: string[], inherit = false) {
  return spawnSync(process.execPath, [join(root, 'node_modules/@playwright/test/cli.js'), 'test', ...args], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    stdio: inherit ? 'inherit' : ['ignore', 'pipe', 'inherit'],
  })
}

/** Each test of the core, as Playwright lists it with these arguments. It opens no browser, and needs no build. */
export function listTests(args: string[] = []): Test[] {
  const { stdout, status } = playwright(['--list', '--project=chromium', '--reporter=json', ...args])
  const start = stdout.indexOf('{')
  if (status !== 0 || start < 0)
    throw new Error('Playwright could not list the tests. Run it to see why: npx playwright test --list')
  const tests: Test[] = []
  const read = (suite: Suite, file: string, groups: string[]) => {
    for (const spec of suite.specs ?? []) {
      const isOnePage = (spec.tags ?? []).some((tag) => tag.replace('@', '') === 'one-page')
      tests.push({ file, title: [...groups, spec.title], ...(isOnePage && { isOnePage }) })
    }
    for (const inner of suite.suites ?? []) read(inner, file, [...groups, inner.title])
  }
  for (const suite of (JSON.parse(stdout.slice(start)) as { suites: Suite[] }).suites)
    read(suite, `tests/${suite.file}`, [])
  return tests
}

/** The lines of a file for `--test-list`. A spec that runs whole is one line. Playwright names a file from the folder of the tests. */
export function linesFor(chosen: Test[], all: Test[]): string[] {
  const count = (tests: Test[], file: string) => tests.filter((test) => test.file === file).length
  const lines = chosen.map(({ file, title }) => {
    const name = file.slice('tests/'.length)
    return count(chosen, file) === count(all, file) ? name : [name, ...title].join(' › ')
  })
  return [...new Set(lines)]
}
