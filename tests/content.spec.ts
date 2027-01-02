// Maths, molecules and diagrams in the package: the files for a page, and the functions for a server.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, globSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { answerFor } from './open.ts'
import { listen, visit } from './pages.ts'

const root = join(import.meta.dirname, '..')
/** Firefox says this of each \bar: Temml writes no `accent` on its <mover>. */
const ofAccent = /Inferring the accent property from the core operator is deprecated/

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

test.describe('the files of the package', () => {
  test.beforeEach(({ browserName }) => test.skip(browserName !== 'chromium', 'no page here'))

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
    const types = 'content/drawings/base.d.ts'
    for (const file of [...old, types, 'ubc.js']) {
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
    // The build of the core makes the types of the three elements, and they stay.
    expect(existsSync(join(dist, types))).toBe(true)
    expect(existsSync(join(dist, 'content/content.js'))).toBe(true)
    expect(existsSync(join(dist, 'content-server/index.js'))).toBe(true)
  })

  test('the build refuses a folder where it must not remove files, and changes nothing', ({ browserName: _ }, info) => {
    // Each run is in a folder of its own. So a build that does not refuse can remove no file of ours.
    const cases = [
      { name: 'app', args: ['--package', '.'], says: /--package needs a folder with the name dist/ },
      { name: 'dist', args: ['--package', ''], says: /--package needs a folder with the name dist/ },
      { name: 'out', args: ['--out', ''], says: /--out needs a folder/ },
      { name: 'none', args: [], says: /needs --package or --out/ },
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
})

type Answer = { status?: number; body?: string; contentType?: string }
type Settings = {
  /** What is in the head, after theme.css. */
  head?: string
  /** Another answer for a path, or a wait before the ordinary one. */
  answer?: (path: string) => Answer | Promise<Answer | void> | undefined
  /** When the page counts as open. */
  until?: 'load' | 'domcontentloaded'
}
const stylesheet = '<link rel="stylesheet" href="/ui/content/content.css">'
const core = '<script type="module" src="/ui/ubc.js"></script>'
const three =
  '<ubc-formula>x^2</ubc-formula> <ubc-molecule name="Ethanol">CCO</ubc-molecule> <ubc-diagram name="One step">flowchart TD\n A --&gt; B</ubc-diagram>'
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))

/** Opens a page of an app that serves dist/ at /ui, under the strict policy. Gives what it asked for, what the console said, and each ubc-drawn. */
async function show(page: Page, body: string, { head = stylesheet + core, answer, until = 'load' }: Settings = {}) {
  const asked: string[] = []
  const said: string[] = []
  page.on('console', (message) => said.push(message.text()))
  page.on('pageerror', (error) => said.push(String(error)))
  await page.addInitScript(() => {
    const drawn: string[] = []
    Object.assign(window, { drawn })
    document.addEventListener('ubc-drawn', (event) =>
      drawn.push(`${(event.target as Element).localName} ${(event as CustomEvent<{ ok: boolean }>).detail.ok}`),
    )
  })
  await page.route('http://ubc.test/**', async (route) => {
    const { pathname, search } = new URL(route.request().url())
    if (pathname === '/favicon.ico') return route.fulfill({ status: 204 })
    if (pathname === '/')
      return route.fulfill({
        contentType: 'text/html; charset=utf-8',
        headers: { 'content-security-policy': "default-src 'self'" },
        body: `<!doctype html><html lang="en"><head><title>Week 3</title><link rel="stylesheet" href="/ui/theme.css">${head}</head><body><main>${body}</main></body></html>`,
      })
    asked.push(pathname + search)
    const other = await answer?.(pathname)
    return route.fulfill(other ?? (await answerFor(pathname)))
  })
  await page.goto('http://ubc.test/', { waitUntil: until })
  return { asked, said, drawn: () => page.evaluate(() => (window as unknown as { drawn: string[] }).drawn.toSorted()) }
}
const allDrawn = ['ubc-diagram true', 'ubc-formula true', 'ubc-molecule true']
/** Our own warnings. A browser also writes a line for each file that did not load. */
const warnings = (said: string[]) => said.filter((each) => each.startsWith('<ubc-'))
const ofContent = (asked: string[]) => asked.filter((path) => path.includes('/content/'))
const scripts = (asked: string[]) => asked.filter((path) => path.includes('/content/content.js'))
const links = (page: Page) =>
  page
    .locator('link')
    .evaluateAll((all) => all.map((link) => link.getAttribute('href')).filter((href) => /content|own/.test(href!)))
/** Whether the rules of content.css are in the page. */
const hasRules = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--_ubc-content').trim() === '1')

test('a page without the tags asks for no file of content/', async ({ page }) => {
  const { asked, said } = await show(page, '<h1>Week 3</h1><p>ubc-formula</p>', { head: core })
  await expect(page.locator('h1')).toBeVisible()
  await wait(300)
  expect(asked).toContain('/ui/ubc.js')
  expect(ofContent(asked)).toEqual([])
  expect(said).toEqual([])
})

test('a formula, a molecule and a diagram are drawn, with only the stylesheet and ubc.js', async ({ page }) => {
  const { said, drawn } = await show(page, three)
  await expect.poll(drawn).toEqual(allDrawn)
  await wait(300)
  expect(said).toEqual([])
  expect(await links(page)).toEqual(['/ui/content/content.css'])
})

test('a source that a script sets before the element is ready is drawn', async ({ page }) => {
  let go = () => {}
  const held = new Promise<void>((done) => (go = done))
  const { said, drawn } = await show(page, '<div id="answer"></div>', {
    answer: (path) => (path.endsWith('/content.js') ? held : undefined),
  })
  await page.evaluate(() => {
    for (const [tag, source] of [
      ['ubc-formula', 'x^2'],
      ['ubc-molecule', 'CCO'],
      ['ubc-diagram', 'flowchart TD\n A --> B'],
    ] as const) {
      const element = document.createElement(tag)
      if (tag !== 'ubc-formula') element.setAttribute('name', 'One')
      Object.assign(element, { source })
      document.querySelector('#answer')!.append(element)
    }
  })
  expect(await page.evaluate(() => !!customElements.get('ubc-formula'))).toBe(false)
  go()
  await expect.poll(drawn).toEqual(allDrawn)
  expect(said).toEqual([])
})

for (const [where, body, arrive] of [
  [
    'ubc-prose',
    '<ubc-prose></ubc-prose>',
    () => void Object.assign(document.querySelector('ubc-prose')!, { text: 'It is $x^2$ here.' }),
  ],
  [
    'ubc-chat',
    '<ubc-chat name="Ask" by="Tutor"></ubc-chat>',
    () =>
      void Object.assign(document.querySelector('ubc-chat')!, {
        turns: [{ id: 'm1', from: 'model', by: 'Tutor', text: 'It is $x^2$ here.', state: 'done' }],
      }),
  ],
] as const)
  test(`maths in an answer that arrives in ${where} is drawn`, async ({ page }) => {
    const { asked, said, drawn } = await show(page, body)
    await expect(page.locator(`${where}:defined`)).toHaveCount(1)
    expect(scripts(asked)).toEqual([])
    await page.evaluate(arrive)
    await expect.poll(drawn).toEqual(['ubc-formula true'])
    await expect(page.locator('math')).toHaveCount(1)
    expect(scripts(asked)).toHaveLength(1)
    expect(said).toEqual([])
  })

for (const query of ['', '?v=2'])
  test(`the old line for content.js does no harm beside ubc.js${query}`, async ({ page }) => {
    const { asked, said, drawn } = await show(page, three, {
      head: `${stylesheet}<script type="module" src="/ui/ubc.js${query}"></script><script type="module" src="/ui/content/content.js"></script>`,
    })
    await expect.poll(drawn).toEqual(allDrawn)
    await expect
      .poll(() => [...new Set(scripts(asked))].sort())
      .toEqual(query ? ['/ui/content/content.js', '/ui/content/content.js?v=2'] : ['/ui/content/content.js'])
    await wait(300) // the second copy runs, and draws nothing again
    expect(await drawn()).toEqual(allDrawn)
    for (const drawing of ['math', 'ubc-molecule svg', 'ubc-diagram svg'])
      await expect(page.locator(drawing)).toHaveCount(1)
    expect(said).toEqual([])
  })

test('without the stylesheet, the script adds it once and says what to write', async ({ page }) => {
  const { asked, said, drawn } = await show(page, three, { head: core })
  await expect.poll(drawn).toEqual(allDrawn)
  await expect.poll(() => hasRules(page)).toBe(true)
  await expect(page.locator('link[href$="content/content.css"]')).toHaveCount(1)
  await page.evaluate(() => document.querySelector('main')!.append(document.createElement('ubc-formula')))
  await wait(300)
  await expect(page.locator('link[href$="content/content.css"]')).toHaveCount(1)
  expect(asked.filter((path) => path.endsWith('.css'))).toEqual(['/ui/theme.css', '/ui/content/content.css'])
  expect(asked.filter((path) => path.endsWith('.woff2'))).toHaveLength(1)
  expect(said).toEqual([expect.stringContaining(stylesheet)])
})

test('a stylesheet with a version counts', async ({ page }) => {
  const { said, drawn } = await show(page, three, {
    head: `<link rel="stylesheet" href="/ui/content/content.css?v=2">${core}`,
  })
  await expect.poll(drawn).toEqual(allDrawn)
  await wait(300)
  expect(said).toEqual([])
  expect(await links(page)).toEqual(['/ui/content/content.css?v=2'])
})

/** A stylesheet of the app that has our rules, under a name of its own. */
const ownStyles = (): Answer => ({
  contentType: 'text/css',
  body: readFileSync(join(root, 'dist/content/content.css'), 'utf8').replace('url("', 'url("/ui/content/'),
})

test('the rules in a stylesheet of the app count', async ({ page }) => {
  const { said, drawn } = await show(page, three, {
    head: '<link rel="stylesheet" href="/own.css">' + core,
    answer: (path) => (path === '/own.css' ? ownStyles() : undefined),
  })
  await expect.poll(drawn).toEqual(allDrawn)
  await wait(300)
  expect(said).toEqual([])
  expect(await links(page)).toEqual(['/own.css'])
})

test('ubc.js first, and then a stylesheet of the app that comes one second late: no warning', async ({ page }) => {
  const { said, drawn } = await show(page, three, {
    head: core + '<link rel="stylesheet" href="/own.css">',
    answer: (path) => (path === '/own.css' ? wait(1000).then(ownStyles) : undefined),
  })
  await expect.poll(drawn).toEqual(allDrawn)
  await wait(300)
  expect(said).toEqual([])
  expect(await links(page)).toEqual(['/own.css'])
})

for (const href of ['/ui/content/content.css', '/own.css'])
  for (const from of ['the page', 'a script after load'])
    test(`${href} of ${from} comes after the script: no warning, and no second link`, async ({ page }) => {
      let go = () => {}
      const held = new Promise<void>((done) => (go = done))
      const isInPage = from === 'the page'
      const { said, drawn } = await show(page, isInPage ? three : '', {
        // An async script does not wait for a stylesheet. So it is there first in each browser.
        head: isInPage ? core.replace('src', 'async src') + `<link rel="stylesheet" href="${href}">` : core,
        answer: (path) =>
          path === href ? held.then(() => (href === '/own.css' ? ownStyles() : undefined)) : undefined,
        until: isInPage ? 'domcontentloaded' : 'load',
      })
      if (!isInPage)
        await page.evaluate(
          ([html, href]) => {
            document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href }))
            document.querySelector('main')!.innerHTML = html
          },
          [three, href] as const,
        )
      await expect(page.locator('ubc-formula:defined')).toHaveCount(1)
      await wait(1000)
      expect(await hasRules(page)).toBe(false)
      expect(said).toEqual([])
      go()
      await expect.poll(drawn).toEqual(allDrawn)
      await expect.poll(() => hasRules(page)).toBe(true)
      await wait(300)
      expect(said).toEqual([])
      expect(await links(page)).toEqual([href])
    })

test('without the stylesheet, the rules and the warning do not wait for a slow picture', async ({ page }) => {
  let go = () => {}
  const held = new Promise<void>((done) => (go = done))
  const { said, drawn } = await show(page, three + '<img src="/slow.png" alt="A hill">', {
    head: core,
    answer: (path) => (path === '/slow.png' ? held.then(() => ({ status: 404 })) : undefined),
    until: 'domcontentloaded',
  })
  await expect.poll(drawn).toEqual(allDrawn)
  await expect.poll(() => hasRules(page)).toBe(true)
  expect(warnings(said)).toEqual([expect.stringContaining(stylesheet)])
  expect(await page.evaluate(() => document.readyState), 'the picture is still on its way').toBe('interactive')
  go()
})

test('a stylesheet with a wrong address: the script adds the right one and says so', async ({ page }) => {
  const { said, drawn } = await show(page, three, {
    head: '<link rel="stylesheet" href="/wrong/content/content.css">' + core,
  })
  await expect.poll(drawn).toEqual(allDrawn)
  await expect.poll(() => hasRules(page)).toBe(true)
  expect(await links(page)).toEqual(['/wrong/content/content.css', 'http://ubc.test/ui/content/content.css'])
  expect(warnings(said)).toEqual([
    expect.stringMatching(
      /http:\/\/ubc\.test\/wrong\/content\/content\.css did not load.*href="\/ui\/content\/content\.css"/,
    ),
  ])
})

for (const [name, head] of [
  ['that the page names', stylesheet + core],
  ['that the script adds', core],
] as const)
  test(`a stylesheet ${name} and that is not on the server: the console says what to serve`, async ({ page }) => {
    const { said, drawn } = await show(page, three, {
      head,
      answer: (path) => (path.endsWith('/content.css') ? { status: 404 } : undefined),
    })
    await expect.poll(drawn).toEqual(allDrawn)
    await expect
      .poll(() => warnings(said).at(-1))
      .toMatch(/content\/content\.css, and it did not load, or it is an old one\. Serve the whole folder/)
    await wait(300)
    expect(warnings(said)).toHaveLength(name === 'that the page names' ? 1 : 2)
    await expect(page.locator('link[href$="content/content.css"]')).toHaveCount(1)
  })

test('a stylesheet that the policy stops: no event comes, and the script still adds the right one', async ({
  page,
}) => {
  await page.clock.install()
  const { said, drawn } = await show(page, three, {
    head: '<link rel="stylesheet" href="https://other.test/content/content.css">' + core,
  })
  await expect.poll(drawn).toEqual(allDrawn)
  await page.clock.fastForward(11_000)
  await expect.poll(() => hasRules(page)).toBe(true)
  expect(warnings(said)).toEqual([expect.stringContaining(stylesheet)])
})

/** What a server draws, by the place of the element: in a text, and in the choices of a question. */
const drawnIn: Record<string, string> = {
  'a text': `<p>The mean is <ubc-formula>\\bar{x} = 6.8</ubc-formula> hours.</p>
    <ubc-formula block number="2.1">E = mc^2</ubc-formula><p>Between.</p>
    <ubc-molecule name="Ethanol">CCO</ubc-molecule><p>Between.</p>
    <ubc-diagram name="One step" caption="name">flowchart TD\n A --&gt; B</ubc-diagram><p>Between.</p>
    <ubc-molecule name="${'Methylchloroisothiazolinone'.repeat(3)}">CCO</ubc-molecule>
    <ubc-diagram name="${'Methylchloroisothiazolinone'.repeat(3)}" caption="name">flowchart TD\n A --&gt; B</ubc-diagram><p>After.</p>`,
  'a choice': `<form><ubc-choice><fieldset><legend>Which one is it?</legend>
    <label><input type="radio" name="q" value="a"> <ubc-formula describe="x squared">x^2</ubc-formula></label>
    <label><input type="radio" name="q" value="b"> <ubc-molecule name="Molecule B" describe="Two bonds" brief>CCO</ubc-molecule></label>
    <label><input type="radio" name="q" value="c"> <ubc-diagram name="Diagram C" describe="Two boxes" brief>flowchart LR\n A --&gt; B</ubc-diagram></label>
    </fieldset></ubc-choice><p>After.</p></form>`,
  'the choices with only molecules': `<form><ubc-choice><fieldset><legend>Which of these is a ketone?</legend>
    <label><input type="radio" name="q" value="a"> <b>A</b> <ubc-molecule name="Molecule A" describe="Three bonds" brief>CCC=O</ubc-molecule></label>
    <label><input type="radio" name="q" value="b"> <b>B</b> <ubc-molecule name="Molecule B" describe="Four bonds" brief>CC(C)=O</ubc-molecule></label>
    </fieldset></ubc-choice><p>After.</p></form>`,
}
/** The place and the size of each thing in the page, without the parts of a drawing. */
const places = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('main :not(svg *, math *)')].map((each) => {
      const { x, y, width, height } = each.getBoundingClientRect()
      const name = each instanceof SVGElement ? each.localName : `${each.localName}.${each.className}`
      return `${name} ${[x, y, width, height].map((size) => size.toFixed(1)).join(' ')}`
    }),
  )

for (const [where, body] of Object.entries(drawnIn))
  for (const width of [1280, 390])
    test(`a drawing of the server in ${where} does not move when the script comes late, at ${width} px`, async ({
      page,
      browserName,
    }) => {
      const { drawIn } = (await import(
        new URL('../dist/content-server/index.js', import.meta.url).href
      )) as typeof import('../src/content/index.ts')
      let go = () => {}
      const held = new Promise<void>((done) => (go = done))
      await page.setViewportSize({ width, height: 900 })
      await page.addInitScript(() => {
        const moves: number[] = []
        Object.assign(window, { moves })
        if (PerformanceObserver.supportedEntryTypes.includes('layout-shift'))
          new PerformanceObserver((list) => {
            for (const each of list.getEntries()) moves.push((each as PerformanceEntry & { value: number }).value)
          }).observe({ type: 'layout-shift', buffered: true })
      })
      await show(page, await drawIn(body), {
        answer: (path) => (path.endsWith('/content.js') ? held : undefined),
        until: 'domcontentloaded', // in Firefox and WebKit, "load" waits for the script
      })
      await expect(page.locator('ubc-choice:not(:defined)')).toHaveCount(0)
      // In WebKit, document.fonts.ready waits for the whole page, and so for the script.
      await wait(500)
      await expect
        .poll(() => page.evaluate(() => [...document.fonts].some(({ status }) => status === 'loading')))
        .toBe(false)
      const before = await places(page)
      expect(await page.evaluate(() => !!customElements.get('ubc-molecule'))).toBe(false)
      await page.evaluate(() => void ((window as unknown as { moves: number[] }).moves.length = 0))
      go()
      await expect(page.locator(':is(ubc-formula, ubc-molecule, ubc-diagram):defined').first()).toBeVisible()
      await wait(300)
      expect(await places(page)).toEqual(before)
      if (browserName === 'chromium')
        expect(await page.evaluate(() => (window as unknown as { moves: number[] }).moves)).toEqual([])
    })

test('a source that nobody drew has its box before the script, also with a tag in it', async ({ page }) => {
  const sources = ['CCO', 'CCO<br>', 'CC&gt;O']
  await show(page, sources.map((source) => `<ubc-molecule name="One">${source}</ubc-molecule>`).join(''), {
    head: '', // only theme.css, so its rules are alone
  })
  const boxes = await page.locator('ubc-molecule').evaluateAll((all) =>
    all.map((each) => {
      const { borderTopWidth, marginTop, paddingTop } = getComputedStyle(each)
      return `${borderTopWidth} ${marginTop} ${paddingTop}`
    }),
  )
  expect(boxes[0]).toMatch(/^1px [1-9]\d*px [1-9]\d*px$/)
  expect(boxes).toEqual(boxes.map(() => boxes[0]))
})

test('without the folder content/, the source stays and the console says what to serve', async ({ page }) => {
  const { said } = await show(page, '<p>It is <ubc-formula>x^2 + y^2</ubc-formula></p>', {
    answer: (path) => (path.startsWith('/ui/content/') ? { status: 404 } : undefined),
  })
  await expect
    .poll(() => warnings(said))
    .toEqual([
      expect.stringMatching(
        /^<ubc-formula> needs content\/content\.js, and it did not load or run\. Serve the whole folder/,
      ),
    ])
  await expect(page.getByText('x^2 + y^2')).toBeVisible()
})

// A page of docs/ has what a server drew. The docs load the script of the three elements too, and it must leave that drawing alone.
const drawnPages = globSync('docs/examples/{formula,molecule,diagram}/*.html', { cwd: root })
  .filter((path) => /<math|<svg/.test(readFileSync(join(root, path), 'utf8')))
  .map((path) => path.replaceAll('\\', '/'))
  .sort()
for (const path of drawnPages)
  test(`the script draws nothing again in ${path}`, async ({ page }) => {
    const drawings = 'ubc-formula math, ubc-molecule svg, ubc-diagram svg'
    await visit(page, path, 1280, 900, false)
    const before = await page.locator(drawings).count()
    expect(before).toBeGreaterThan(0)
    const said = listen(page)
    await visit(page, path, 1280, 900)
    // Playwright looks into the shadow roots too, where a second drawing would be.
    await expect(page.locator(drawings)).toHaveCount(before)
    const names = ['ubc-formula', 'ubc-molecule', 'ubc-diagram']
    const drawn = await page
      .locator(names.join())
      .evaluateAll((all) =>
        all.map((each) => [!!each.shadowRoot, each.shadowRoot?.querySelectorAll('math, svg').length]),
      )
    expect(drawn).toEqual(drawn.map(() => [true, 0]))
    await expect(page.locator('link[href*="content.css"]')).toHaveCount(1)
    expect(said.filter((each) => !ofAccent.test(each))).toEqual([])
  })
