import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { expect, test, type Page } from '@playwright/test'
import { themes } from '../examples/themes/build.ts'
import { build, order } from '../scripts/docs.ts'
import { elementsOf, namedValues, type ElementDoc, type Manifest } from '../scripts/manifest.ts'
import { axe, listen, settle, sideways, visit } from './pages.ts'
import { spacing } from './look.ts'

const root = join(import.meta.dirname, '..')
const read = (file: string) => readFileSync(join(root, file), 'utf8')
const find = (pattern: string) => globSync(pattern, { cwd: root }).sort()

const pages = find('docs/*.html')
// examples/look holds the three pictures that Rich chose from. They are not examples of the elements.
const examples = find('examples/**/*.html').filter((path) => !path.startsWith('examples/look/'))
const forAgents = ['SKILL.md', 'GUIDE.md']
const words = [...forAgents, 'README.md']

const plain = (html: string) => html.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')
const manifest = () => JSON.parse(read('custom-elements.json')) as Manifest
const elements = (): ElementDoc[] => elementsOf(manifest())
/** The elements in ubc.js. SKILL.md and GUIDE.md are about these. The chat elements have a guide of their own. */
const core = (): ElementDoc[] => elementsOf({ ...manifest(), modules: manifest().modules.filter(({ path }) => path === 'dist/ubc.js') })
/** The sections of GUIDE.md, by the name of their element. */
const sections = () => new Map(read('GUIDE.md').split(/^## /m).slice(1).map((text) => [text.slice(0, text.indexOf('\n')), text] as const))
const tidy = (text: string) => text.split('\n').map((line) => line.trim()).filter(Boolean).join('\n')

test.describe('the files', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'they are the same for each browser')

  test('custom-elements.json and docs/ are what `npm run docs` makes now', async () => {
    const built = await build()
    const old = [...built].filter(([path, text]) => !existsSync(join(root, path)) || read(path) !== text).map(([path]) => path)
    expect(old, 'run `npm run docs`').toEqual([])
    const all = find('docs/**/*').filter((path) => /\.\w+$/.test(path))
    expect(all.filter((path) => !built.has(path)), 'nothing makes these').toEqual([])
  })

  test('each attribute, property, method and event of the source is in the reference, and nothing else is', () => {
    const all = elements()
    expect(all.map(({ tagName }) => tagName).sort()).toEqual(find('src/elements/*.ts').map((path) => `ubc-${path.split('/').at(-1)!.replace('.ts', '')}`))
    for (const { tagName, attributes, members, events } of all) {
      const file = `elements/${tagName.replace('ubc-', '')}`
      const source = read(`src/${file}.ts`)
      const observed = /static observedAttributes = \[(.*?)\]/.exec(source)![1]!.match(/[\w-]+/g)
      expect(attributes.map(({ name }) => name), `${tagName}: @attr and observedAttributes`).toEqual(observed)
      // tsc made this file, so it is a second opinion on what is public.
      const declared = [...read(`dist/${file}.d.ts`).split('export declare class')[1]!.matchAll(/^ {4}(?:static )?(?:get |set )?(\w+)(?:\(|:)/gm)].map((match) => match[1]!)
      const forTheBrowser = ['tag', 'styles', 'observedAttributes', 'switches', 'constructor', 'connectedCallback', 'disconnectedCallback']
      expect(members.map(({ name }) => name).sort(), `${tagName}: members`).toEqual([...new Set(declared)].filter((name) => !forTheBrowser.includes(name)).sort())
      // Each attribute and its property point to each other.
      expect(members.filter((member) => member.attribute).map(({ name, attribute }) => [attribute, name]), `${tagName}: settings`).toEqual(attributes.map(({ name, fieldName }) => [name, fieldName]))
      expect(events.map(({ name }) => name).sort(), `${tagName}: events`).toEqual([...new Set([...source.matchAll(/\.send(?:<.*?>)?\('(ubc-\w+)'/g)].map((match) => match[1]!))].sort())
    }
  })

  test('the reference has each element in the module of the script that defines it, and spells out the types that it names', () => {
    const tags = Object.fromEntries(manifest().modules.map(({ path, declarations }) => [path, declarations.map(({ tagName }) => tagName)]))
    expect(tags['dist/prose.js']).toEqual(['ubc-prose'])
    expect(tags['dist/ubc.js']).toHaveLength(8)
    for (const [path, all] of Object.entries(tags)) for (const tag of all) expect(read(path)).toContain(`"${tag}"`)
    expect(elements().find(({ tagName }) => tagName === 'ubc-prose')!.members.find(({ name }) => name === 'sources')!.type!.text).toBe(
      '{ id: string; title: string; by?: string; href?: string; known?: boolean; places?: { page?: string; quote?: string; checked?: boolean }[] }[]')
  })

  test('each public thing has a description, and is in the page of its element', () => {
    for (const each of elements()) {
      const page = plain(read(`docs/${each.tagName}.html`))
      expect(each.description, each.tagName).toMatch(/\w/)
      for (const kind of ['attributes', 'members', 'events', 'slots', 'cssParts', 'cssProperties'] as const)
        for (const { name, description } of each[kind]) {
          expect(description, `${each.tagName} ${kind} "${name}"`).toMatch(/\w/)
          expect(page, `${each.tagName} ${kind}`).toContain(name ? name : 'No name')
        }
    }
  })

  test('each named value has a description, is in look.html, and belongs to an element or to the page', () => {
    const page = read('docs/look.html')
    for (const { name, description } of namedValues()) {
      expect(description, name).toMatch(/\w/)
      expect(page).toContain(`<code>${name}</code>`)
    }
    const listed = new Set(namedValues().map(({ name }) => name))
    for (const { tagName, cssProperties } of elements()) for (const { name } of cssProperties) expect(listed.has(name), `${tagName} ${name}`).toBe(true)
    for (const { name, layer } of namedValues())
      if (layer === 'element') expect(elements().filter(({ cssProperties }) => cssProperties.some((each) => each.name === name)).length, name).toBeGreaterThan(0)
  })

  test('the colours in the reference are the ones that the page has', async ({ page }) => {
    const colours = namedValues().filter(({ name, layer }) => layer === 'base' && name.startsWith('--ubc-color-'))
    expect(colours).toHaveLength(13)
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      await visit(page, 'examples/theme/own.html')
      await page.evaluate(() => { for (const sheet of document.styleSheets) if (sheet.href!.endsWith('own.css')) sheet.disabled = true })
      const found = await page.evaluate((all) => {
        const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
        const probe = document.body.appendChild(document.createElement('i'))
        const paint = (color: string) => {
          probe.style.color = color
          canvas.fillStyle = getComputedStyle(probe).color
          canvas.fillRect(0, 0, 1, 1)
          return String(canvas.getImageData(0, 0, 1, 1).data)
        }
        return all.map(({ name, default: value }) => [name, paint(value), paint(`var(${name})`)] as const)
      }, colours)
      for (const [name, written, real] of found) expect(real, `${name}, ${colorScheme}`).toBe(written)
    }
  })

  test('each example is in the docs, and each piece of code is in a file of examples/', () => {
    const all = pages.map(read).join('')
    // The page that shows the themes has all of their pages. It and each theme have a link.
    for (const path of examples) if (!path.startsWith('examples/themes/')) expect(all).toContain(`src="${path}"`)
    for (const path of ['examples/themes/index.html', ...themes.map((name) => `examples/themes/${name}.css`)]) expect(read('docs/themes.html')).toContain(`href="${path}"`)
    const files = find('examples/**/*.{html,js,css}').map((path) => tidy(read(path)))
    const code = [
      ...pages.flatMap((path) => [...read(path).matchAll(/<pre><code.*?>([\s\S]*?)<\/code><\/pre>/g)].map((match) => ({ path, text: plain(match[1]!) }))),
      ...words.flatMap((path) => [...read(path).matchAll(/```(\w+)\n([\s\S]*?)```/g)].filter((match) => match[1] !== 'sh').map((match) => ({ path, text: match[2]! }))),
    ]
    expect(code.length).toBeGreaterThan(20)
    // Code with an empty line is two parts of a file.
    for (const { path, text } of code) for (const part of text.split('\n\n'))
      expect(files.some((file) => file.includes(tidy(part))), `${path}:\n${part}`).toBe(true)
  })

  test('the page about accessibility claims no conformance, says what was not tested, and has a link from the start page and the README', () => {
    const page = plain(read('docs/accessibility.html').split('<article>')[1]!.replace(/<[^>]+>/g, ''))
    expect(page).toContain('We do not claim that the elements conform to WCAG.')
    for (const what of ['real screen reader', 'real phone', 'real Safari', 'Windows contrast theme']) expect(page.split('What we did not test')[1]!.split('What we know')[0]).toContain(what)
    for (const what of ['language of the page', '<title>', 'required', 'Pause', 'before they send']) expect(page.split('What your app must do')[1]).toContain(what)
    for (const path of ['docs/index.html', 'README.md']) expect(read(path)).toMatch(/accessibility\.html/)
    // Nothing that we write says that it conforms, or that a person tested it with a screen reader.
    for (const path of [...pages, ...words]) expect(plain(read(path)), path).not.toMatch(/(?<!not claim that the elements )\bconforms?\b|WCAG[- ]compliant|works with[^.]*screen reader/i)
  })

  test('no link is broken', () => {
    expect(pages.length).toBeGreaterThan(10)
    for (const path of pages) {
      const html = read(path)
      expect(html).not.toMatch(/\sstyle=|<style|<script(?![^>]*\ssrc=)|\son\w+=/)
      for (const [, address] of html.replace(/<code[\s\S]*?<\/code>/g, '').matchAll(/\s(?:href|src)="([^"]*)"/g)) {
        if (/^https?:/.test(address!)) continue
        const { pathname, hash } = new URL(address!, `http://x/${path}`)
        expect(existsSync(join(root, pathname)), `${path} → ${address}`).toBe(true)
        if (hash) expect(read(pathname.slice(1)), `${path} → ${address}`).toContain(`id="${hash.slice(1)}"`)
      }
    }
  })

  test('each file that a page in docs/examples/ loads is in the package', () => {
    const all = find('docs/examples/**/*.html')
    expect(all.length).toBeGreaterThan(80)
    for (const path of all) {
      const html = read(path)
      expect(html, path).not.toContain('"/ui/')
      const loaded = [...html.matchAll(/<(?:link|script|iframe|img)\b[^>]*?\s(?:href|src)="([^"]*)"/g), ...(path.endsWith('themes/index.html') ? html.matchAll(/<a\b[^>]*?\shref="([^"]*)"/g) : [])]
      expect(loaded.length, path).toBeGreaterThan(0)
      for (const [, address] of loaded) expect(existsSync(join(root, new URL(address!, `http://x/${path}`).pathname)), `${path} → ${address}`).toBe(true)
    }
  })

  test('the package holds SKILL.md, GUIDE.md and what README.md points to, and nothing that is for us', () => {
    const [{ files }] = JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: root, encoding: 'utf8' })) as [{ files: { path: string }[] }]
    const inside = files.map(({ path }) => path)
    expect([...new Set(inside.map((path) => path.split('/')[0]))].sort()).toEqual(['GUIDE.md', 'LICENSE', 'README.md', 'SKILL.md', 'custom-elements.json', 'dist', 'docs', 'package.json'])
    for (const file of ['README.md', 'docs/themes.html']) {
      const paths = [...read(file).matchAll(/(?:node_modules\/ubc-web-components\/|\]\()([\w./-]+)/g)].map((match) => match[1]!)
      expect(paths.length).toBeGreaterThan(0)
      for (const path of paths) expect(inside.some((each) => each === path || each.startsWith(path)), `${file} → ${path}`).toBe(true)
    }
    // An agent that has only the text of SKILL.md learns the name of the other guide there, one time.
    expect(read('SKILL.md').split('GUIDE.md')).toHaveLength(2)
    for (const file of forAgents) expect(read('README.md')).toContain(`](${file})`)
  })

  test('each page installs the package from the release that has the version of package.json', () => {
    const { name, version, homepage } = JSON.parse(read('package.json')) as Record<string, string>
    expect(JSON.parse(read('package-lock.json')).packages['']).toMatchObject({ version })
    const release = `${homepage}/releases/download/v${version}/${name}-${version}.tgz`
    const installs = (path: string) => [...plain(read(path)).matchAll(/npm install[^`<\n]*/g)].map(([each]) => each).filter((each) => each.includes(name!))
    expect(installs('docs/index.html')).toEqual([`npm install ${release}`])
    expect(installs('docs/app.html')).toEqual([`npm install express ${release}`])
    // README.md also says which command does not work yet.
    expect(installs('README.md')).toEqual([`npm install ${name}`, `npm install ${release}`])
    for (const path of [...pages, ...words]) for (const [address] of read(path).matchAll(/https:[^\s`"<)]*\.tgz/g)) expect(address, path).toBe(release)
  })

  test('SKILL.md is short, and says when to use it', () => {
    const text = read('SKILL.md')
    expect(text.length).toBeLessThanOrEqual(4000)
    expect(text).toMatch(/^---\nname: [a-z-]+\ndescription: "?Use when /)
    for (const { tagName } of core()) expect(text).toContain(tagName)
    // One page is complete. The others have the same head, so only what comes after it is there.
    const head = (html: string) => html.split('</script>\n')[0]!.replace(/<title>.*/, '')
    const phone = read('examples/whole/phone.html')
    expect(text).toContain(phone)
    expect(phone.indexOf('Answer both questions.'), 'it says what is required, first').toBeGreaterThan(0)
    expect(phone.indexOf('Answer both questions.')).toBeLessThan(phone.indexOf('<ubc-choice'))
    for (const name of ['laptop', 'projector']) {
      const html = read(`examples/whole/${name}.html`)
      expect(head(html)).toBe(head(phone))
      expect(text).toContain(html.slice(html.indexOf('</script>\n') + 10))
    }
  })

  test('GUIDE.md has one short section for each element, in the order of the docs', () => {
    const text = read('GUIDE.md')
    expect(text.length).toBeLessThanOrEqual(8000)
    expect([...sections().keys()]).toEqual(order.map((name) => `ubc-${name}`).filter((name) => core().some(({ tagName }) => tagName === name)))
    expect([...sections().keys()].sort()).toEqual(core().map(({ tagName }) => tagName).sort())
    for (const [name, section] of sections()) {
      expect(section.length, name).toBeLessThanOrEqual(1650)
      expect(section, `${name} has an example`).toContain('```')
    }
  })

  test('each section of GUIDE.md names all that its element has, and nothing that does not exist', () => {
    /** What an app does not need, and why. */
    const leftOut: Record<string, string> = { 'ubc-refit': 'The elements send it to ubc-stage. An app does not listen for it.' }
    /** Names of HTML and of JavaScript, and not of an element. */
    const ofTheWeb = `code class input label legend slot table textarea th thead fieldset disabled checked value scope location autocomplete maxlength form method required
      data-mark data-sort right partly wrong id event customElements whenDefined then detail null true false Date`.split(/\s+/)
    /** The data of another element, in a section that shows it. */
    const ofAnother: Record<string, string[]> = { 'ubc-stage': ['rows', 'label', 'count'] }
    const wordsOf = (code: string) => code.match(/(?<![\w-])[A-Za-z][\w-]*/g) ?? []
    for (const { tagName, attributes, members, events, slots } of core()) {
      const section = sections().get(tagName)!
      const spans = [...section.replace(/```[\s\S]*?```/g, '').matchAll(/`([^`]+)`/g)].map((match) => match[1]!)
      // The slot with no name has no name to look for. The examples show it.
      const own = [...attributes, ...members.filter(({ attribute }) => !attribute), ...events, ...slots].map(({ name }) => name).filter(Boolean)
      const named = new Set(spans.flatMap(wordsOf))
      expect(own.filter((name) => !named.has(name) && !(name in leftOut)), `${tagName}: the section does not name these`).toEqual([])

      const types = [...attributes, ...members, ...events].flatMap(({ type }) => wordsOf(type?.text ?? ''))
      const known = new Set([...own, ...types, ...ofTheWeb, ...ofAnother[tagName] ?? [], tagName.replace('ubc-', ''), 'writing', ...elements().map((each) => each.tagName)])
      // The words in quotes are values, so only the names are left.
      const names = spans.flatMap((span) => wordsOf(span.replace(/"[^"]*"|'[^']*'/g, '')))
      expect(names.filter((name) => !known.has(name)), `${tagName}: these do not exist`).toEqual([])
      for (const [, name, value] of spans.join(' ').matchAll(/([\w-]+)="([^"]*)"/g)) {
        const type = attributes.find((each) => each.name === name)?.type?.text ?? ''
        if (type.includes('"')) expect(type, `${tagName} ${name}`).toContain(`"${value}"`)
        if (name === 'slot') expect(slots.map((each) => each.name), tagName).toContain(value)
      }
    }
    const real = [...namedValues(), ...elements(), ...elements().flatMap(({ events }) => events)].map((each) => ('tagName' in each ? each.tagName : each.name))
    for (const file of forAgents)
      for (const [name] of read(file).matchAll(/(?<![\w-])(?:--)?ubc-[\w-]+/g)) expect([...real, 'ubc-web-components'], file).toContain(name)
  })

  test('SKILL.md and GUIDE.md are enough alone, and name no other kind of app and no time between updates', () => {
    for (const file of forAgents) {
      const text = read(file)
      expect(text, file).not.toMatch(/quiz|feedback|week-\d|sign[- ]?ups?\b|grade[- ]?book|node_modules|docs\/|check-theme|playwright/i)
      expect(text, file).not.toMatch(/\b(?:every|each)\s+(?:[\w.]+\s+)?(?:s|ms|seconds?|milliseconds?|minutes?)\b|setInterval/i)
      expect(text, `${file}: a link, or a page of the docs`).not.toMatch(/\]\(|https?:|(?:app|themes|look|accessibility|index|ubc-\w+)\.html|see (?:above|below)/i)
      expect(text, `${file}: WCAG 2.2.2`).toContain('Pause button')
    }
  })

  test('dist/ has the scripts of a page, each small, alone and with no comments, and one file for a server', () => {
    const files = find('dist/**/*').filter((path) => /\.\w+$/.test(path))
    // The test of the build puts removed-element.js there for a moment.
    expect(files.filter((path) => !path.endsWith('.d.ts') && path !== 'dist/removed-element.js'))
      .toEqual(['dist/node.js', 'dist/prose.js', 'dist/scripts/check-theme.js', 'dist/theme.css', 'dist/ubc.js'])
    for (const [name, most] of [['ubc', 40_000], ['prose', 11_500]] as const) {
      const script = read(`dist/${name}.js`)
      expect(gzipSync(script).length, name).toBeLessThan(most)
      expect(script, name).not.toMatch(/\/\*\*|\bimport\b[^(]/)
    }
    expect(read('dist/node.js')).not.toMatch(/^import\b/m)
    expect(read('dist/elements/chart.d.ts')).toContain('Bars that compare')
  })

  test('a TypeScript app imports the types from the name of the package', () => {
    const options = ['--noEmit', '--ignoreConfig', '--strict', '--target', 'es2022', '--module', 'nodenext', '--lib', 'es2022', '--types', '']
    const { status, stdout } = spawnSync(join(root, 'node_modules/.bin/tsc'), [...options, 'tests/types/app.ts'], { cwd: root, encoding: 'utf8' })
    expect(stdout).toBe('')
    expect(status).toBe(0)
  })

  test('each sentence is short: 20 words in a step, and 25 in other words', () => {
    // Code and an address count as one word.
    const asWords = (html: string) => plain(html.replace(/<code>[\s\S]*?<\/code>/g, 'CODE').replace(/<[^>]+>/g, ' '))
    const long: string[] = []
    const check = (path: string, text: string, most: number) => {
      for (const sentence of text.replace(/\s+/g, ' ').split(/(?<=[.?!]["”)]?)\s/)) if (sentence.trim().split(' ').filter((word) => /[\p{L}\p{N}]/u.test(word)).length > most) long.push(`${path}: ${sentence}`)
    }
    for (const path of pages) {
      const html = read(path).split('<article>')[1]!.split('</article>')[0]!.replace(/<(pre|iframe)[\s\S]*?<\/\1>/g, '')
      for (const [, list] of html.matchAll(/<ol.*?>([\s\S]*?)<\/ol>/g)) for (const [, step] of list!.matchAll(/<li>([\s\S]*?)<\/li>/g)) check(path, asWords(step!), 20)
      for (const [, , part] of html.matchAll(/<(p|li|td|dd|h\d)\b[^>]*>([\s\S]*?)<\/\1>/g)) check(path, asWords(part!), 25)
    }
    for (const path of words)
      for (const line of read(path).replace(/^---[\s\S]*?---|```[\s\S]*?```/g, '').split(/\n\n|\n(?=[-|\d#])/))
        for (const cell of line.split('|')) check(path, cell.replace(/`[^`]+`/g, 'CODE').replace(/\]\([^)]*\)/g, ']'), /^\s*\d+\. /.test(line) ? 20 : 25)
    expect(long).toEqual([])
  })
})

test('the parts and the slots of each element are the ones in the reference', async ({ page }) => {
  await visit(page, 'examples/prose/smallest.html') // it loads every script
  for (const { tagName, slots, cssParts } of elements()) {
    const found = await page.evaluate((tag) => {
      const element = document.createElement(tag) as HTMLElement & { rows?: unknown }
      if (tag === 'ubc-chart') element.rows = [{ label: 'One', count: 1 }] // it makes the parts of a row only for a row
      if (tag === 'ubc-cards') Object.assign(element, { items: [{ id: '1', text: 'One' }] })
      document.body.append(element)
      return new Promise<{ slots: string[]; parts: string[] }>((done) => setTimeout(() => {
        const all = [...element.shadowRoot!.querySelectorAll<HTMLElement>('*')]
        done({ slots: all.filter((each) => each.localName === 'slot').map((each) => (each as HTMLSlotElement).name), parts: all.flatMap((each) => [...each.part]) })
        element.remove()
      }, 100))
    }, tagName)
    expect([...new Set(found.slots)].sort(), `${tagName}: slots`).toEqual(slots.map(({ name }) => name).sort())
    expect([...new Set(found.parts)].sort(), `${tagName}: parts`).toEqual(cssParts.map(({ name }) => name).sort())
  }
})

test.describe('each example', () => {
  for (const path of examples)
    test(`${path} writes nothing in the console, and axe finds nothing in light and in dark`, async ({ page }) => {
      const said = listen(page)
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme })
        await visit(page, path)
        expect(await axe(page), colorScheme).toEqual([])
      }
      expect(said).toEqual([])
    })
})

test.describe('each example with a script of its own, on a slow network', () => {
  const own = /<script type="module" src="([\w-]+\.js)"/g
  for (const path of examples.filter((path) => read(path).search(own) >= 0))
    test(`${path} writes nothing in the console when its script and its data are 400 ms late`, async ({ page }) => {
      const said = listen(page)
      let late = 0
      await visit(page, 'examples/app/smallest.html') // it makes the routes, and the one below comes before them
      await page.route(/\/examples\/.*\.(js|json)$/, async (route) => {
        late++
        await new Promise((done) => setTimeout(done, 400))
        await route.fallback()
      })
      await page.goto(`http://ubc.test/${path}`)
      await page.waitForTimeout(1300) // the element that waits longest for its other data waits 1 s
      expect(late).toBeGreaterThan(0)
      expect(said).toEqual([])
    })
})

for (const name of ['projector', 'laptop'])
  test(`whole/${name}.html stays quiet when the connection breaks in the middle of the results`, async ({ page }) => {
    const said = listen(page)
    let isBroken = false
    await page.exposeFunction('broke', () => { isBroken = true })
    await page.addInitScript(() => {
      Response.prototype.json = async () => { (window as unknown as { broke(): void }).broke(); throw new DOMException('The operation was aborted.', 'AbortError') }
    })
    await visit(page, `examples/whole/${name}.html`)
    await expect.poll(() => isBroken).toBe(true)
    await settle(page)
    if (name === 'laptop') await expect(page.getByText('No results. Load the page again.')).toBeVisible()
    expect(said).toEqual([])
  })

/** Shows every example of the page, because a browser loads one only when it is near. */
const showAll = async (page: Page) => {
  await page.evaluate(() => { for (const frame of document.querySelectorAll('iframe')) frame.loading = 'eager' })
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('iframe')].every((frame) =>
    frame.contentDocument?.readyState === 'complete' && frame.contentWindow!.location.href !== 'about:blank'))).toBe(true)
  await settle(page)
}

test.describe('each page of the docs', () => {
  for (const path of pages) {
    test(`${path} writes nothing in the console, and axe finds nothing, wide and at 320 px, in light and in dark`, async ({ page }) => {
      test.slow()
      const said = listen(page)
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme })
        for (const width of [1440, 320]) {
          await visit(page, path, width)
          await page.locator('details').evaluateAll((all) => { for (const each of all) (each as HTMLDetailsElement).open = true })
          await showAll(page)
          expect(await axe(page), `${colorScheme} ${width}`).toEqual([])
          expect(await sideways(page), `${colorScheme} ${width}`).toBe(0)
        }
      }
      expect(said).toEqual([])
    })

    test(`${path} has room for the text spacing of WCAG 1.4.12 at 320 px`, async ({ page }) => {
      await visit(page, path, 320)
      await page.evaluate((css) => {
        const sheet = new CSSStyleSheet()
        sheet.replaceSync(css)
        document.adoptedStyleSheets = [sheet]
      }, spacing)
      await settle(page)
      expect(await sideways(page)).toBe(0)
      await expect(page.getByRole('main')).toHaveCount(1)
    })
  }

  test('Copy copies the complete page, and says so', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text: string) => { Object.assign(window, { copied: text }) } } })
    })
    await visit(page, 'docs/ubc-chart.html')
    await page.getByRole('button', { name: 'Copy smallest.html' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Copied' })).toBeVisible()
    expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toBe(read('examples/chart/smallest.html'))
  })

  test('when the browser does not copy, the code is selected', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) } })
    })
    await visit(page, 'docs/ubc-chart.html')
    await page.getByRole('button', { name: 'Copy smallest.html' }).click()
    await expect(page.getByText('The code is selected.')).toBeVisible()
    expect(await page.evaluate(() => String(getSelection()))).toContain('<ubc-chart>')
  })

  test('a form in an example goes to its next page, inside the example', async ({ page }) => {
    await visit(page, 'docs/ubc-choice.html')
    const example = page.frameLocator('iframe').first()
    await example.getByText('Methane').click()
    await example.getByRole('button', { name: 'Send answer' }).click()
    await expect(example.getByRole('heading', { name: 'We have your answer' })).toBeVisible()
    expect(page.url()).toContain('/docs/ubc-choice.html')
  })
})
