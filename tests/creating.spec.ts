// CREATING.md, STANDARDS.md and AGENTS.md: what they name is there, and who follows CREATING.md gets an extra that works.
import { spawnSync } from 'node:child_process'
import { existsSync, globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { expect, test } from '@playwright/test'
import { extras } from '../src/extras.ts'
import { copyTo } from './copy.ts'
import { policy } from './open.ts'
import { listen } from './pages.ts'

const root = join(import.meta.dirname, '..')
const read = (file: string) => readFileSync(join(root, file), 'utf8')

/** Each piece of code that CREATING.md puts in a file. The line before the code starts with the path. */
const blocks = () =>
  [...read('CREATING.md').matchAll(/^`([\w./-]+)`[^\n]*:\n+```\w+\n([\s\S]*?)```$/gm)].map(([, path, code]) => ({
    path: path!,
    code: code!,
  }))

/** One dot, in each kind of picture that an example can have. */
const pictures = {
  svg: Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><circle cx="4.5" cy="4.5" r="4"/></svg>',
  ).toString('base64'),
  png: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  jpg: '/9j/4AAQSkZJRgABAQAASABIAAD/4QBMRXhpZgAATU0AKgAAAAgAAYdpAAQAAAABAAAAGgAAAAAAA6ABAAMAAAABAAEAAKACAAQAAAABAAAAAaADAAQAAAABAAAAAQAAAAD/7QA4UGhvdG9zaG9wIDMuMAA4QklNBAQAAAAAAAA4QklNBCUAAAAAABDUHYzZjwCyBOmACZjs+EJ+/8AAEQgAAQABAwEiAAIRAQMRAf/EAB8AAAEFAQEBAQEBAAAAAAAAAAABAgMEBQYHCAkKC//EALUQAAIBAwMCBAMFBQQEAAABfQECAwAEEQUSITFBBhNRYQcicRQygZGhCCNCscEVUtHwJDNicoIJChYXGBkaJSYnKCkqNDU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6g4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2drh4uPk5ebn6Onq8fLz9PX29/j5+v/EAB8BAAMBAQEBAQEBAQEAAAAAAAABAgMEBQYHCAkKC//EALURAAIBAgQEAwQHBQQEAAECdwABAgMRBAUhMQYSQVEHYXETIjKBCBRCkaGxwQkjM1LwFWJy0QoWJDThJfEXGBkaJicoKSo1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoKDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uLj5OXm5+jp6vLz9PX29/j5+v/bAEMAGxsbGxsbLxsbL0IvLy9CWUJCQkJZcFlZWVlZcIhwcHBwcHCIiIiIiIiIiKOjo6Ojo76+vr6+1dXV1dXV1dXV1f/bAEMBISMjNjI2XTIyXd+XfJff39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f3//dAAQAAf/aAAwDAQACEQMRAD8A1qKKK5TiP//Z',
  webp: 'UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA',
}

test.describe('the words', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'they are the same for each browser')

  test('CREATING.md, STANDARDS.md and AGENTS.md are short, and CLAUDE.md is one line that gives AGENTS.md', () => {
    expect(read('CREATING.md').length).toBeLessThanOrEqual(15_200) // 14,000 until the example got its eight headings, and 15,000 until the styles had a file for each element
    expect(read('STANDARDS.md').length).toBeLessThanOrEqual(8_000)
    expect(read('AGENTS.md').trimEnd().split('\n').length).toBeLessThanOrEqual(40)
    expect(read('CLAUDE.md')).toMatch(/^[^\n]*AGENTS\.md[^\n]*\n$/)
    expect(read('AGENTS.md')).toContain('CREATING.md')
    expect(read('AGENTS.md')).toContain('SKILL.md')
    for (const file of ['AGENTS.md', 'CREATING.md']) expect(read(file), file).toContain('STANDARDS.md')
  })

  test('they are for a stranger: nothing about our own machines and ways of work', () => {
    for (const file of [
      'CREATING.md',
      'STANDARDS.md',
      'AGENTS.md',
      'CLAUDE.md',
      'EXTRAS.md',
      'CHANGELOG.md',
      'CONTRIBUTING.md',
      'ARCHITECTURE.md',
      'SECURITY.md',
    ])
      expect(read(file), file).not.toMatch(
        /\.superpowers|\/Users\/|\/private\/|\bRich\b|coordinator|worktree|turn\.sh|\bsessions?\b|Manifest\b|localhost:\d/,
      )
  })

  test('each file, command, test and name that they give is there', () => {
    const made = blocks().map(({ path }) => path)
    const example = blocks()
      .map(({ code }) => code)
      .join('\n')
    const code =
      globSync(['src/**/*.ts', 'tests/*.ts', 'scripts/*.ts'], { cwd: root })
        .filter((path) => path !== 'tests/creating.spec.ts')
        .map(read)
        .join('\n') + example
    const { scripts } = JSON.parse(read('package.json')) as { scripts: Record<string, string> }
    // What `npm run docs` makes for the example, and what a reader makes.
    const later = ['docs/arts-raffle.html', 'docs/examples/raffle/smallest.html', 'dist/raffle.js', ...made]
    /** A path that has <name> in it is there for at least one element. */
    const isThere = (path: string) =>
      later.includes(path) ||
      /^(?:dist|node_modules)\b/.test(path) ||
      existsSync(join(root, path)) ||
      globSync(path.replace(/<[^>]+>/g, '*'), { cwd: root }).length > 0
    const faults: string[] = []
    for (const file of ['CREATING.md', 'STANDARDS.md', 'AGENTS.md']) {
      const text = read(file)
      const prose = text.replace(/```[\s\S]*?```/g, '')
      const spans = [...prose.matchAll(/`([^`\n]+)`/g)].map((match) => match[1]!)
      const shell = [...text.matchAll(/```sh\n([\s\S]*?)```/g)].flatMap((match) => match[1]!.trim().split('\n'))
      for (const command of [...spans, ...shell]) {
        const [, script] = /^npm run ([\w-]+)/.exec(command) ?? []
        if (script && !scripts[script]) faults.push(`${file}: package.json has no script "${script}"`)
        const [, folder] = /^npm .*--prefix ([\w./-]+)/.exec(command) ?? []
        if (folder && !isThere(folder)) faults.push(`${file}: there is no folder "${folder}" for "${command}"`)
        const [, tool] = /^npx ([\w-]+)/.exec(command) ?? []
        if (tool && !existsSync(join(root, 'node_modules/.bin', tool)))
          faults.push(`${file}: there is no command "${command}"`)
      }
      for (const path of [...spans, ...shell.flatMap((line) => line.split(' '))])
        if (
          /^[\w<>*-]+(?:\/[\w<>.*-]+)+\/?$|^[\w-]+\.(?:md|json|ts|css|html)$/.test(path) &&
          !/^https?:/.test(path) &&
          !isThere(path)
        )
          faults.push(`${file}: there is no file ${path}`)
      // `name` in `file`, and the test "title" in `file`.
      for (const [, name, path] of prose.matchAll(/`(\w+)`\s+in\s+`((?:src|tests|scripts)\/[\w./-]+)`/g))
        if (!isThere(path!) || !new RegExp(`\\b${name}\\b`).test(existsSync(join(root, path!)) ? read(path!) : example))
          faults.push(`${file}: ${path} has no ${name}`)
      for (const [, title, path] of prose.matchAll(/the test “([^”]+)”\s+in\s+`([^`]+)`/g))
        if (!read(path!).includes(`'${title}'`)) faults.push(`${file}: ${path} has no test “${title}”`)
      for (const span of spans)
        for (const [name] of span.matchAll(/\b[a-z]+[A-Z]\w*\b/g))
          if (!new RegExp(`\\b${name}\\b`).test(code) && !/^(?:textContent|innerHTML)$/.test(name))
            faults.push(`${file}: nothing has the name ${name}`)
    }
    expect(faults).toEqual([])
  })
})

test('who writes the files of CREATING.md gets an extra that passes, stands alone, and works beside the released core', async ({
  page,
  browserName,
}, info) => {
  test.setTimeout(300_000)
  const copy = info.outputPath('copy')
  copyTo(copy)

  const change = (path: string, edit: (text: string) => string) =>
    writeFileSync(join(copy, path), edit(readFileSync(join(copy, path), 'utf8')))
  const all = blocks()
  expect(all.map(({ path }) => path).sort()).toEqual([
    'examples/raffle/smallest.html',
    'pages/EXTRAS.md',
    'pages/arts-raffle.html',
    'scripts/theme.ts',
    'src/elements/raffle.ts',
    'src/extras.ts',
    'src/raffle.ts',
    'src/theme/raffle.css',
    'tests/raffle.spec.ts',
  ])
  for (const { path, code } of all) {
    if (path === 'src/extras.ts')
      change(path, (text) =>
        text.replace(
          /(export const extras: Record<string, string> = \{)([\s\S]*?\})/,
          (_, start: string, rest: string) => `${start}\n${code}${rest}`,
        ),
      )
    else if (path === 'scripts/theme.ts')
      change(path, (text) =>
        text.replace(/(export const themeFiles[^=]*= \[[\s\S]*?)(?=^\])/m, (list) => `${list}${code}`),
      )
    else if (existsSync(join(copy, path))) change(path, (text) => `${text.trimEnd()}\n\n${code}`)
    else {
      mkdirSync(dirname(join(copy, path)), { recursive: true })
      writeFileSync(join(copy, path), code)
    }
  }
  change('src/types.ts', (text) =>
    text
      .replace(
        '\nexport {',
        "import type { ArtsRaffle } from './elements/raffle.ts'\n\nexport type { ArtsRaffle }\nexport {",
      )
      .replace('HTMLElementTagNameMap {\n', "HTMLElementTagNameMap {\n    'arts-raffle': ArtsRaffle\n"),
  )
  // A named value of its own, with the same prefix.
  change('src/elements/raffle.ts', (text) => text.replace('font-size: 2em', 'font-size: var(--arts-raffle-size, 2em)'))
  change('src/theme/values.txt', (text) =>
    text.replace(
      'Layer 3: one element\n',
      'Layer 3: one element\n  --arts-raffle-size | 2em | The size of the picked line.\n',
    ),
  )
  // More pages, as step 4 says: one with pictures, and one for a projector.
  const example = readFileSync(join(copy, 'examples/raffle/smallest.html'), 'utf8')
  const kinds = ['svg', 'png', 'jpg', 'webp']
  for (const [kind, bytes] of Object.entries(pictures))
    writeFileSync(join(copy, `examples/raffle/dot.${kind}`), Buffer.from(bytes, 'base64'))
  writeFileSync(
    join(copy, 'examples/raffle/pictures.html'),
    example.replace('</h1>', `</h1>${kinds.map((kind) => `<img src="dot.${kind}" alt="A ${kind} dot">`).join('')}`),
  )
  writeFileSync(
    join(copy, 'examples/raffle/projector.html'),
    example
      .replace('<ubc-app name="Group work">', '<ubc-stage>')
      .replace('</ubc-app>', '</ubc-stage>')
      .replace('<h1>', '<h1 slot="title">'),
  )
  // Each example has its place on the page of the element, as step 4 says. The build stops for one that has none.
  change('pages/arts-raffle.html', (text) =>
    text.replace(
      '<p>This element has one layout.</p>',
      '<p>This element has one layout.</p>\n<!-- live raffle/pictures.html wide | With pictures -->\n<!-- live raffle/projector.html stage | On a projector -->',
    ),
  )
  // It says that its room changed. That event is the one that has our prefix in the element of another.
  change('src/elements/raffle.ts', (text) =>
    text
      .replace(
        ' * @slot',
        ' * @fires {CustomEvent<null>} ubc-refit - It needs more or less room. A stage uses it.\n * @slot',
      )
      .replace("    this.send('arts-raffled'", "    this.send('ubc-refit', null)\n    this.send('arts-raffled'"),
  )
  change('tests/raffle.spec.ts', (text) =>
    `${text}
test('the pictures of an example are there, and a projector has large words', async ({ page }) => {
  await visit(page, 'examples/raffle/pictures.html')
  expect(await page.locator('img').evaluateAll((all) => all.map((each) => (each as HTMLImageElement).naturalWidth > 0))).toEqual([true, true, true, true])
  await visit(page, 'examples/raffle/projector.html', 1280, 720)
  await page.getByRole('button', { name: 'Next group' }).click()
  await settle(page)
  expect(await page.getByRole('status').evaluate((element) => parseFloat(getComputedStyle(element).fontSize))).toBeGreaterThan(48)
  expect(await sideways(page)).toBe(0)
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(720)
})
`.replace('settle, tooSmall', 'settle, sideways, tooSmall'),
  )

  const run = (command: string, ...args: string[]) => {
    const { status, stdout, stderr } = spawnSync(command, args, { cwd: copy, encoding: 'utf8' })
    expect(status, `${command} ${args.join(' ')}\n${stdout}\n${stderr}`).toBe(0)
    return stdout
  }
  run('npm', 'run', 'docs')
  for (const kind of kinds)
    expect(
      readFileSync(join(copy, `docs/examples/raffle/dot.${kind}`)).equals(
        readFileSync(join(copy, `examples/raffle/dot.${kind}`)),
      ),
      kind,
    ).toBe(true)
  if (browserName === 'chromium') run('npx', 'tsc')
  // The tests that a new extra changes. The other tests of these files open the pages of the other elements.
  const only =
    browserName === 'chromium' ? 'raffle|the files|the parts and the slots|each extra has|the named values' : 'raffle'
  const files = ['raffle', 'extras', 'docs', 'theme'].map((name) => `tests/${name}.spec.ts`)
  const out = run(
    'npx',
    'playwright',
    'test',
    ...files,
    `--project=${browserName}`,
    '--workers=1',
    '-g',
    only,
    `--output=${info.outputPath('results')}`,
  )
  expect(out).toMatch(/each line has one turn/)
  expect(out).not.toMatch(/\d+ failed/)
  // The page of the example becomes three pages. The reference has its named value.
  for (const part of ['', '-build', '-reference'])
    expect(existsSync(join(copy, `docs/arts-raffle${part}.html`)), part).toBe(true)
  expect(readFileSync(join(copy, 'docs/arts-raffle-reference.html'), 'utf8')).toMatch(
    /--arts-raffle-size[\s\S]*The size of the picked line/,
  )

  // An app with our released core and theme, which do not know the extra. It loads the script itself.
  const said = listen(page)
  const asked: string[] = []
  const html = all
    .find(({ path }) => path.endsWith('.html') && path.startsWith('examples/'))!
    .code.replace('</head>', '<script type="module" src="/arts/raffle.js"></script></head>')
  await page.route('http://ubc.test/**', (route) => {
    const { pathname } = new URL(route.request().url())
    asked.push(pathname)
    const headers = { 'content-security-policy': policy }
    if (pathname === '/') return route.fulfill({ body: html, headers: { ...headers, 'content-type': 'text/html' } })
    const file = pathname.startsWith('/arts/')
      ? join(copy, 'dist', pathname.slice(6))
      : join(root, 'dist', pathname.slice(4))
    return route.fulfill({
      body: readFileSync(file),
      headers: { ...headers, 'content-type': pathname.endsWith('.css') ? 'text/css' : 'text/javascript' },
    })
  })
  expect('arts-raffle' in extras).toBe(false)
  await page.goto('http://ubc.test/')
  await page.getByRole('button', { name: 'Next group' }).click()
  await expect(page.getByRole('status')).toHaveText(/^(?:Clouds|Oceans|Forests)$/)
  expect(asked.sort()).toEqual(['/', '/arts/raffle.js', '/ui/theme.css', '/ui/ubc.js'])
  expect(said).toEqual([])
})
