// Starts Biome and ESLint, which have a folder of tools of their own. See `use` below for the commands.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const use = `Use: node tools/lint/run.js <command>
  format    write the format
  lint      check the format and the rules
  limits    print the entries that limits.js needs
  suppress  write the known faults of the limits into eslint-suppressions.json, after a file is split or moved
  prune     take the mended faults out of eslint-suppressions.json
  compare <commit>  check that there are no more known faults than in that commit`

const here = import.meta.dirname
const root = join(here, '../..')
const known = 'tools/lint/eslint-suppressions.json'
const mayWait = ['max-lines-per-function', 'complexity', 'no-nested-ternary']
// The sources of the second package, content/, are in src/content/.
const code = ['src', 'scripts', 'tests', 'playwright.config.ts'].flatMap((path) =>
  path === 'src' ? [path] : [path, `content/${path}`],
)

/** Runs a tool from the root. Gives its exit code and all that it printed. */
function run(tool, args) {
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, [join(here, 'node_modules', tool), ...args], { cwd: root })
    let output = ''
    for (const stream of [child.stdout, child.stderr]) {
      stream.setEncoding('utf8').on('data', (text) => {
        output += text
      })
    }
    child.on('error', fail).on('close', (status) => done({ failed: status !== 0, output }))
  })
}

const biome = (...args) => run('@biomejs/biome/bin/biome', ['format', '--config-path=tools/lint/biome.json', ...args])
const eslint = (...args) => run('eslint/bin/eslint.js', ['--config=tools/lint/eslint.config.js', ...args, ...code])

/** The faults in the file of known faults that ESLint does not look for. */
function faultsInKnown() {
  if (!existsSync(join(root, known))) return []
  return Object.entries(JSON.parse(readFileSync(join(root, known), 'utf8'))).flatMap(([path, rules]) => {
    if (!existsSync(join(root, path))) return `${path} does not exist. Run: node tools/lint/run.js prune`
    const refused = Object.keys(rules).filter((rule) => !mayWait.includes(rule))
    return refused.map((rule) => `${path}: ${rule} must pass, so it cannot be a known fault. Mend the code.`)
  })
}

/** How many known faults there are of each rule, in the text of the file of known faults. */
function countKnown(text) {
  const counts = Object.fromEntries(mayWait.map((rule) => [rule, 0]))
  for (const rules of Object.values(JSON.parse(text)))
    for (const [rule, { count }] of Object.entries(rules)) counts[rule] += count
  return counts
}

/** Compares the totals, and not each file, because a split moves faults to new files. */
function compare(commit) {
  const git = (...args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' })
  if (!commit || git('cat-file', '-e', `${commit}^{commit}`).status !== 0)
    return { failed: true, output: `There is no commit "${commit ?? ''}" to compare with.` }
  const before = git('show', `${commit}:${known}`)
  if (before.status !== 0) return { failed: false, output: `${commit} has no list of known faults.` }
  const [old, now] = [countKnown(before.stdout), countKnown(readFileSync(join(root, known), 'utf8'))]
  const more = mayWait.filter((rule) => now[rule] > old[rule])
  const lines = more.map((rule) => `${rule}: ${now[rule]} known faults, and ${old[rule]} before. Mend the new ones.`)
  return { failed: more.length > 0, output: lines.join('\n') }
}

function report(name, { failed, output }) {
  console.log(`${name}: ${failed ? 'faults' : 'passed'}`)
  if (output.trim()) console.log(`${output.trim()}\n`)
  if (failed) process.exitCode = 1
}

const inKnown = () => (existsSync(join(root, known)) ? [`--suppressions-location=${known}`] : [])

const commands = {
  format: async () => report('Format', await biome('--write')),
  async lint() {
    const { limits } = await import('./limits.js')
    const { faultsIn } = await import('./sizes.js')
    const rules = eslint(...inKnown()).then((result) => {
      const old = /suppressions left that do not occur/.test(result.output)
      const hint = 'Faults are mended. Well done. Take them out of the list: node tools/lint/run.js prune'
      return old ? { ...result, output: `${result.output}\n${hint}` } : result
    })
    const format = biome()
    const lists = [...faultsIn(limits, root), ...faultsInKnown()]
    report('Lists of limits and known faults', { failed: lists.length > 0, output: lists.join('\n') })
    report('Format', await format)
    report('Rules', await rules)
  },
  async limits() {
    const { limits } = await import('./limits.js')
    const { entriesFor } = await import('./sizes.js')
    console.log(entriesFor(limits, root))
  },
  async suppress() {
    const rules = mayWait.map((rule) => `--suppress-rule=${rule}`)
    report('Rules', await eslint(...rules, `--suppressions-location=${known}`))
  },
  prune: async () => report('Rules', await eslint('--prune-suppressions', ...inKnown())),
  compare: () => report('Number of known faults', compare(process.argv[3])),
}

const { devDependencies } = JSON.parse(readFileSync(join(here, 'package.json'), 'utf8'))
const command = commands[process.argv[2] ?? '']

if (!command) {
  console.error(use)
  process.exitCode = 1
} else if (
  !Object.keys(devDependencies).every((name) => existsSync(join(here, 'node_modules', name, 'package.json')))
) {
  console.error('The lint tools are not installed. Run: npm ci --prefix tools/lint')
  process.exitCode = 1
} else {
  await command()
}
