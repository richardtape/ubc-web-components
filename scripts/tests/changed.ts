// `npm run test:changed`: runs the tests that the changes since `next` can touch, in Chromium, and says what it left out.
//   --since=<commit>   compare with this commit, and not with `next`
//   --all-browsers     run the same choice in Firefox and WebKit too
//   --list             say what would run, and run nothing
// What comes after `--` goes to Playwright, such as `--workers=3`.
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { choose, type Choice } from './choose.ts'
import { readFacts, type Test } from './facts.ts'
import { linesFor, listTests, playwright } from './list.ts'

const root = join(import.meta.dirname, '../..')
const own = process.argv.slice(2)
const rest = own.includes('--') ? own.splice(own.indexOf('--')).slice(1) : []
const since = own.find((arg) => arg.startsWith('--since='))?.slice('--since='.length) ?? 'next'
const isAllBrowsers = own.includes('--all-browsers')
const browser = isAllBrowsers ? [] : ['--project=chromium']
const number = (count: number) => count.toLocaleString('en-CA')
const isSecond = ({ file }: Test) => file.startsWith('content/')

const git = (...args: string[]) => {
  const { stdout, status } = spawnSync('git', args, { cwd: root, encoding: 'utf8' })
  return status === 0 ? stdout.trim() : undefined
}

/** The files that differ from the commit where this work left `since`: committed, not committed, and new. */
function changedFiles(): { from: string; files: string[] } {
  const from = git('merge-base', 'HEAD', since)
  if (!from)
    throw new Error(`There is no commit "${since}" to compare with. Name one: npm run test:changed -- --since=<commit>`)
  const lines = (text = '') => text.split('\n').filter(Boolean)
  const files = [
    ...lines(git('diff', '--name-only', '--no-renames', from)),
    ...lines(git('ls-files', '--others', '--exclude-standard')),
  ]
  return { from, files: [...new Set(files)].sort() }
}

/** Says what changed, what runs and what does not, so nobody takes this run for a full one. */
function say({ reasons, elements, everything }: Choice, chosen: Test[], all: Test[]): void {
  const width = Math.min(60, Math.max(...reasons.map(({ file }) => file.length)))
  for (const { file, why } of reasons.slice(0, 40)) console.log(`  ${file.padEnd(width)}  ${why}`)
  if (reasons.length > 40) console.log(`  and ${number(reasons.length - 40)} more`)
  const browsers = isAllBrowsers ? 'three browsers' : 'Chromium'
  const count = (tests: Test[], second: boolean) => tests.filter((test) => isSecond(test) === second).length
  const files = new Set(chosen.filter((test) => !isSecond(test)).map(({ file }) => file)).size
  console.log(
    `Runs ${number(count(chosen, false))} of ${number(count(all, false))} tests in ${browsers}, in ${files} spec files.`,
  )
  // The second package cannot list its tests before it is built, so it runs by the file.
  const [second, ofSecond] = [count(chosen, true), count(all, true)]
  if (second) console.log(`Runs ${second} of the ${ofSecond} spec files of the second package, content/.`)
  if (everything) console.log(`Everything runs, because of ${everything}.`)
  else if (elements.length) console.log(`The changed elements: ${elements.join(', ')}.`)
  const left = count(all, false) - count(chosen, false)
  const parts = [
    ...(left ? [`${number(left)} tests that this change cannot touch`] : []),
    ...(second < ofSecond ? [`${ofSecond - second} spec files of content/`] : []),
    ...(isAllBrowsers ? [] : ['Firefox and WebKit']),
  ]
  if (parts.length) console.log(`Not run: ${parts.join(', ')}. A pull request runs all of Chromium.`)
}

/** Runs the chosen tests of the core. Gives the exit code of Playwright. */
function runCore(chosen: Test[], all: Test[]): number {
  if (!chosen.length) return 0
  const args = [...browser]
  if (chosen.length < all.length) {
    const file = join(mkdtempSync(join(tmpdir(), 'ubc-test-changed-')), 'tests.txt')
    writeFileSync(file, `${linesFor(chosen).join('\n')}\n`)
    args.push(`--test-list=${file}`)
    // A line that Playwright does not find would leave a test out, without a word.
    const found = listTests([`--test-list=${file}`]).length
    if (found < chosen.length)
      throw new Error(`Playwright finds ${found} of the ${chosen.length} chosen tests. Run all tests: npm test`)
  }
  return playwright([...args, ...rest], true).status ?? 1
}

/** Runs the chosen spec files of the second package. */
function runSecond(chosen: Test[], all: Test[]): number {
  if (!chosen.length) return 0
  const files = chosen.length < all.length ? chosen.map(({ file }) => file.slice('content/tests/'.length)) : []
  return playwright(['-c', 'content', ...browser, ...files, ...rest], true).status ?? 1
}

const { from, files } = changedFiles()
// Some specs import dist/ as they load, so Playwright cannot list the tests of a new copy before a build.
if (spawnSync(process.execPath, [join(root, 'scripts/build.ts')], { cwd: root, stdio: 'inherit' }).status !== 0)
  throw new Error('The build failed, so no test can run.')
const facts = readFacts()
// One test stands for each spec file of the second package.
const second = Object.keys(facts.specs)
  .filter((file) => file.startsWith('content/'))
  .map((file): Test => ({ file, title: [] }))
const all = [...listTests(), ...second]
const choice = choose(files, facts, all)
console.log(`Changed since ${since} (${from.slice(0, 7)}): ${number(files.length)} files`)
if (files.length) say(choice, choice.tests, all)
if (own.includes('--list')) {
  const count: Record<string, number> = {}
  for (const { file } of choice.tests) count[file] = (count[file] ?? 0) + 1
  for (const [file, tests] of Object.entries(count))
    console.log(`${isSecond({ file, title: [] }) ? '   all' : String(tests).padStart(6)}  ${file}`)
} else {
  const isCore = (test: Test) => !isSecond(test)
  const core = runCore(choice.tests.filter(isCore), all.filter(isCore))
  process.exitCode = Math.max(core, runSecond(choice.tests.filter(isSecond), second))
}
