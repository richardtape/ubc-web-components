// `npm run accessibility` lists the state of each accessibility check, and what must be checked again.
// `npm run accessibility -- add …` adds a result to accessibility/results.json. An expert can report in any way: a person or an agent puts it in.
//
//   npm run accessibility -- add --element ubc-upload --check keyboard --result passed --who "accessibility tester" --browser "Firefox 146"
//   npm run accessibility -- add --element ubc-upload --check screen-reader --result problem --words "Remove does not say its file." \
//     --who "accessibility tester" --browser "Firefox 146" --screen-reader "NVDA 2026.1"
//   npm run accessibility -- add --all --check automated --result passed --who program --browser "Chromium, Firefox, WebKit"
//
// `--version` is the version that was checked, and the default is the one in package.json. `--date` is today by default.
// The fingerprint is that of the code in the tag of that version, such as v0.5.0. With no such tag yet, it is that of the files here.
// Add an automated result only after the whole suite passed for that version: `npm test`, and also the tests of content/, `npx playwright test -c content`.
import { execFileSync } from 'node:child_process'
import { globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { parseArgs } from 'node:util'
import {
  checks,
  faultsOf,
  fingerprintOf,
  readAt,
  readResults,
  resultsFile,
  sharedFingerprint,
  stateOf,
  type Check,
  type Result,
} from './docs/results.ts'

const root = join(import.meta.dirname, '..')
const { version: current } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string }
/** Each element by its tag: src/elements/upload.ts has `@element ubc-upload` in its comment. */
const tags = globSync('src/elements/*.ts', { cwd: root })
  .map((path) => / \* @element ([a-z]+-[a-z]+)$/m.exec(readFileSync(join(root, path), 'utf8'))![1]!)
  .sort()

const words = { passed: 'passed in', changed: 'CHANGED SINCE', problem: 'PROBLEM in', none: 'not yet' }

/** The state of each check, and then only what a person must check again. */
function list(): void {
  const results = readResults()
  const again: string[] = []
  for (const tag of tags) {
    const now = fingerprintOf(tag)
    const cells = checks.map(({ id }) => {
      const found = stateOf(results, tag, id, now)
      if (found.state === 'changed' || found.state === 'problem')
        again.push(`${tag}, ${id}: ${words[found.state].toLowerCase()} ${found.result.version}`)
      return `${id}: ${words[found.state]}${found.state === 'none' ? '' : ` ${found.result.version}`}`
    })
    console.log(`${tag.padEnd(14)} ${cells.join(' | ')}`)
  }
  const shown = tags.flatMap((tag) => checks.map(({ id }) => stateOf(results, tag, id, '')))
  const old = new Set(
    shown.flatMap((each) =>
      each.state !== 'none' && each.result.shared !== sharedFingerprint() ? [each.result.version] : [],
    ),
  )
  if (old.size) console.log(`\nThe code that all elements share changed since ${[...old].sort().join(', ')}.`)
  console.log(again.length ? `\nCheck again:\n${again.join('\n')}` : '\nNo check is old, and none has a known problem.')
}

function add(args: string[]): void {
  const { values } = parseArgs({
    args,
    options: {
      element: { type: 'string' },
      all: { type: 'boolean' },
      check: { type: 'string' },
      result: { type: 'string' },
      who: { type: 'string' },
      browser: { type: 'string', default: '' },
      'screen-reader': { type: 'string', default: '' },
      words: { type: 'string', default: '' },
      version: { type: 'string', default: current },
      // The day here, and not the day in UTC: a person writes the day of the check.
      date: { type: 'string', default: new Date().toLocaleDateString('sv') },
    },
  })
  const elements = values.all ? tags : [values.element ?? '']
  const tag = `v${values.version}`
  const isReleased = execFileSync('git', ['tag', '--list', tag], { cwd: root, encoding: 'utf8' }).trim() === tag
  if (!isReleased && values.version !== current)
    throw new Error(`There is no tag ${tag}, and package.json has ${current}. A result needs the code of its version.`)
  const read = isReleased ? readAt(tag) : undefined
  const made = elements.map(
    (element): Result => ({
      element,
      check: values.check as Check,
      version: values.version,
      date: values.date,
      who: values.who ?? '',
      browser: values.browser,
      screenReader: values['screen-reader'],
      result: values.result as Result['result'],
      words: values.words,
      // A wrong tag has no code. `faultsOf` says so in better words below.
      fingerprint: tags.includes(element) ? fingerprintOf(element, read) : '',
      shared: sharedFingerprint(read),
    }),
  )
  const faults = faultsOf(made, tags)
  if (faults.length) throw new Error(`Nothing is written.\n${faults.join('\n')}`)
  const all = [...readResults(), ...made]
  mkdirSync(dirname(join(root, resultsFile)), { recursive: true })
  writeFileSync(join(root, resultsFile), `${JSON.stringify({ results: all }, null, 2)}\n`)
  console.log(
    `Added ${made.length} to ${resultsFile}, with the code of ${isReleased ? `the tag ${tag}` : 'the files here, because that version has no tag yet'}. Now run \`npm run docs\`.`,
  )
}

const [command, ...rest] = process.argv.slice(2)
if (command === 'add') add(rest)
else if (command === undefined) list()
else throw new Error(`There is no "${command}". Write nothing to list the checks, or "add" with a result.`)
