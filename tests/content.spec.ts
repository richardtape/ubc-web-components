// Maths, molecules and diagrams in the package: the files for a page, and the functions for a server.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, globSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { expect, test } from '@playwright/test'

const root = join(import.meta.dirname, '..')

test.beforeEach(({ browserName }) => test.skip(browserName !== 'chromium', 'no page here'))

/** Runs this module in a folder of its own, where the package is installed under its name. Gives what it prints. */
function run(source: string): string {
  // The word "content" is not in this path, because a test counts the addresses that have it.
  const app = mkdtempSync(join(tmpdir(), 'ubc-package-'))
  try {
    mkdirSync(join(app, 'node_modules'))
    symlinkSync(root, join(app, 'node_modules/ubc-web-components'), 'junction')
    writeFileSync(join(app, 'app.mjs'), source)
    return execFileSync(process.execPath, ['app.mjs'], { cwd: app, encoding: 'utf8' }).trim()
  } finally {
    rmSync(app, { recursive: true, force: true })
  }
}

test('the package has maths, molecules and diagrams, for a page and for a server, with their licences', () => {
  for (const file of ['content.js', 'content.css', 'THIRD_PARTY_NOTICES.txt', 'stix-two-math-OFL.txt'])
    expect(existsSync(join(root, 'dist/content', file)), file).toBe(true)
  const out = run(`import * as content from 'ubc-web-components/content'
    const all = [await content.formula('x^2'), await content.molecule('CCO', { name: 'Ethanol' }), await content.diagram('flowchart TD\\n  A --> B', { name: 'One step' })]
    const drawn = all.every((html) => /<math|<svg/.test(html))
    console.log(\`\${Object.keys(content).sort().join()} \${drawn}\`)`)
  expect(out).toBe('diagram,draw,drawIn,formula,molecule true')
})

test('a server that does not import them loads none of their files', () => {
  // module.registerHooks lists each file that Node loads.
  expect(
    run(`import { registerHooks } from 'node:module'
    const seen = []
    registerHooks({ load: (url, context, next) => { seen.push(url); return next(url, context) } })
    await import('ubc-web-components')
    console.log(String(seen.filter((url) => /content/.test(url)).length))`),
  ).toBe('0')
})

test('a second build leaves no old file in the two folders, and removes nothing else', ({ browserName: _ }, info) => {
  const dist = info.outputPath('dist')
  const old = ['content/formula-OLD00000.js', 'content-server/old.d.ts']
  for (const file of [...old, 'ubc.js']) {
    mkdirSync(dirname(join(dist, file)), { recursive: true })
    writeFileSync(join(dist, file), '')
  }
  const build = () => execFileSync(process.execPath, ['content/scripts/build.ts', '--package', dist], { cwd: root })
  const files = () => globSync('**/*.*', { cwd: dist }).sort()
  build()
  const first = files()
  build()
  expect(files()).toEqual(first)
  expect(first.filter((file) => old.includes(file.replaceAll('\\', '/')))).toEqual([])
  expect(existsSync(join(dist, 'ubc.js'))).toBe(true)
  expect(existsSync(join(dist, 'content/content.js'))).toBe(true)
  expect(existsSync(join(dist, 'content-server/index.js'))).toBe(true)
})

test('the build refuses a folder where it must not remove files, and changes nothing', ({ browserName: _ }, info) => {
  // Each run is in a folder of its own. So a build that does not refuse can remove no file of ours.
  const cases = [
    { name: 'app', args: ['--package', '.'], says: /--package needs a folder with the name dist/ },
    { name: 'dist', args: ['--package', ''], says: /--package needs a folder with the name dist/ },
    { name: 'out', args: ['--out', ''], says: /--out needs a folder/ },
  ]
  for (const { name, args, says } of cases) {
    const folder = info.outputPath(name)
    const own = ['content/scripts/build.ts', 'notes.txt']
    for (const file of own) {
      mkdirSync(dirname(join(folder, file)), { recursive: true })
      writeFileSync(join(folder, file), '')
    }
    const script = join(root, 'content/scripts/build.ts')
    const { status, stderr } = spawnSync(process.execPath, [script, ...args], { cwd: folder, encoding: 'utf8' })
    expect(status, name).toBe(1)
    expect(stderr, name).toMatch(says)
    const files = globSync('**/*.*', { cwd: folder }).map((file) => file.replaceAll('\\', '/'))
    expect(files.sort(), name).toEqual(own)
  }
})
