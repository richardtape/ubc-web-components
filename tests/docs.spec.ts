import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { expect, test, type Page } from '@playwright/test'
import { themes } from '../examples/themes/build.ts'
import { build, oldPages, order } from '../scripts/docs.ts'
import { ownValuesOf } from '../scripts/docs/guides.ts'
import { buildHeadings } from '../scripts/docs/parts.ts'
import { contentScript, extras } from '../src/extras.ts'
import { elementsOf, nameOf, namedValues, type ElementDoc, type Manifest } from '../scripts/manifest.ts'
import { listTests } from '../scripts/tests/list.ts'
import { themeSource } from '../scripts/theme.ts'
import { checkedIn, checkedPages } from './checked.ts'
import { faultsOfGuide, faultsOfSkill, fileOf, notNamed, notThere, patterns, titled, written } from './guides.ts'
import { axe, listen, onePage, settle, sideways, visit } from './pages.ts'
import { spacing } from './look.ts'
import { extrasReady } from './open.ts'

const root = join(import.meta.dirname, '..')
const read = (file: string) => readFileSync(join(root, file), 'utf8')
const find = (pattern: string) => globSync(pattern, { cwd: root }).sort()

/** The pages with content. A page at an old address only leads to one of them, and tests/workbench.spec.ts tests it. */
const pages = find('docs/*.html').filter((path) => !(path.slice('docs/'.length) in oldPages))
// examples/look holds the three pictures that Rich chose from. They are not examples of the elements.
const examples = find('examples/**/*.html').filter((path) => !path.startsWith('examples/look/'))
const forAgents = ['SKILL.md', ...find('guide/**/*.md')]
const words = [...forAgents, 'README.md']

const plain = (html: string) =>
  html
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
const elements = (): ElementDoc[] => elementsOf(JSON.parse(read('custom-elements.json')) as Manifest)
/** The page that has the reference of an element: its own page, or the third of its three pages. */
const referenceOf = (tag: string) =>
  existsSync(join(root, `docs/${tag}-reference.html`)) ? `docs/${tag}-reference.html` : `docs/${tag}.html`
const coreElements = () => elements().filter(({ tagName }) => !(tagName in extras))
/** What a person wrote in the files of guide/, by the tag of their element or the name of their pattern. */
const sections = () => titled(find('guide/*.md').map(read).map(written))
/** The address of a Markdown copy or of long code in a guide, perhaps with a part of it. */
const copyAddress = /`docs\/(?:[\w-]+\.md(?:#[\w-]+)?|code\/[\w/-]+\.\w+\.txt)`/g
const tidy = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n')

/** The most bytes of a script, compressed. An extra may have 8,000, with its own copy of the base, about 2 KB. One that needs more is here, with the reason. */
const limits: Record<string, number> = {
  ubc: 36_000, // the core, which every page loads. It was 50,000 until charts, cards and messages left it, on 2026-12-31
  timer: 13_200, // three looks, each on a page and on a stage, what keeps the page still under it, and what keeps a slow page or answer from giving time back. Its parts are in src/timer/, one job in each file, and that takes 1.5 kB more. Only pages with a timer load it
  upload: 19_800, // four layouts that Rich chose, in parts that each have one job: on 2026-12-26 Rich chose clear code over bytes. It had 17,498 in one file. Only a page with an upload loads it
  menu: 13_600, // three layouts that Rich chose, what stops a second press from deleting, and a strip that makes room in the table of an app. Its parts are in src/menu/, one job in each file, and that takes 0.7 kB more. Only pages with a menu load it
  'ubc-notes': 17_700, // three layouts that Rich chose. A person can add a note by mouse, finger and keyboard. And what finds the words of a note again after an edit, or says that they are gone. Its parts are in src/notes/, one job in each file, and that takes 1.4 kB more. Only pages with notes load it
  pick: 17_650, // three layouts that Rich chose, one of them a combobox of its own, a search that ignores accents or asks the server of the app, and what is chosen, also after Back. Its parts are in src/pick/, one job in each file, and that takes 1.2 kB more. Only pages with a pick load it
  speak: 12_350, // a recorder that lets the microphone go in each case, one row of tools for each layout of ubc-writing, words that a person can take out or try again, and words and sound that come while the person speaks. Its parts are in src/speak/, one job in each file, and that takes 1.1 kB more. Only pages with dictation load it. On 2026-12-31: what keeps the sound when the app closes the box
  chat: 17_700, // four layouts, the reader of a reply that arrives, and its own copy of the base. Its parts are in src/chat/, one job in each file, and that takes 1.4 kB more. Only pages with a conversation load it. On 2026-12-30: what keeps the place of a reader while older messages grow, and what waits for the script of the words
  question: 27_100, // four kinds of question in three looks that Rich chose, each with its own drawing for a phone, a laptop and a projector. Its parts are in src/question/, one job in each file, and that takes 1 kB more. Only pages with a question load it. On 2026-12-30: what keeps the lines that a page disabled
  plot: 19_150, // four kinds of plot in three layouts that Rich chose, with dates, a bar for each whole number, the numbers as a table, a move to new data, and what stops a wrong table from drawing a wrong plot. Its parts are in src/plot/, one job in each file, and that takes 1 kB more. Only pages with a plot load it
  flashcards: 14_150, // a card that turns, an answer beside its question, piles that count, with a flight and an end where a person goes through some cards again, a row that a person swipes, which knows a swipe from a move of our own, choices and cards that the app decides, and what keeps the focus and hides the answer when the app draws its list again. Its parts are in src/flashcards/, one job in each file. The design aims at 9,000. Only pages with cards load it. On 2026-12-31: what keeps its styles in WebKit, so a press stays quick with 200 cards
  record: 14_050, // three layouts that Rich chose, the microphone, a player that needs no `blob:` in the policy, and what keeps a recording from being lost. Its parts are in src/record/, one job in each file, and that takes 1.1 kB more. Only pages with a spoken answer load it. On 2026-12-31: what keeps the takes while another layout shows
  prose: 19_250, // it reads Markdown that nobody trusts, and each wall takes some bytes. ubc-cite is in it. Its reader is in src/markdown/, one job in each file, and that takes 350 bytes more. Only pages with the text of an AI load it. On 2027-01-01: what reads an address in maths that touches a link
}

test.describe('the files', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'they are the same for each browser')

  test('custom-elements.json and docs/ are what `npm run docs` makes now', async () => {
    const built = await build()
    const old = [...built]
      .filter(
        ([path, text]) => !existsSync(join(root, path)) || !readFileSync(join(root, path)).equals(Buffer.from(text)),
      )
      .map(([path]) => path)
    expect(old, 'run `npm run docs`').toEqual([])
    const all = find('docs/**/*').filter((path) => /\.\w+$/.test(path))
    expect(
      all.filter((path) => !built.has(path)),
      'nothing makes these',
    ).toEqual([])
  })

  test('each attribute, property, method and event of the source is in the reference, and nothing else is', () => {
    const all = elements()
    expect(
      all.map(({ tagName }) => nameOf(tagName)).sort(),
      'src/elements/<name>.ts has the element <prefix>-<name>',
    ).toEqual(find('src/elements/*.ts').map((path) => path.split('/').at(-1)!.replace('.ts', '')))
    const core = read('src/index.ts'),
      types = read('src/types.ts')
    for (const { tagName, attributes, members, events } of all) {
      const file = `elements/${nameOf(tagName)}`
      const source = read(`src/${file}.ts`)
      expect(
        core.includes(`./${file}.ts'`),
        `${tagName}: src/index.ts defines the core, and src/extras.ts lists each extra. An element is in one of the two`,
      ).toBe(!(tagName in extras))
      expect(types, `${tagName}: add it to src/types.ts, as the others are`).toContain(`'${tagName}': `)
      const observed = /static observedAttributes = \[([^\]]*)\]/.exec(source)?.[1]!.match(/[\w-]+/g) ?? []
      expect(
        attributes.map(({ name }) => name),
        `${tagName}: @attr and observedAttributes`,
      ).toEqual(observed)
      // Maths, molecules and diagrams have a property and two events from a class that they share.
      const shared = source.includes('extends UbcDrawing ') ? 'content/drawings/base' : ''
      const classes = [file, shared].filter(Boolean)
      // tsc made this file, so it is a second opinion on what is public.
      const declared = [
        ...classes
          .map((each) => read(`dist/${each}.d.ts`).split(/export declare (?:abstract )?class/)[1]!)
          .join('')
          .matchAll(/^ {4}(?:static )?(?:get |set )?(\w+)(?:\(|:)/gm),
      ].map((match) => match[1]!)
      const forTheBrowser = [
        'tag',
        'styles',
        'observedAttributes',
        'switches',
        'constructor',
        'connectedCallback',
        'disconnectedCallback',
        'attributeChangedCallback',
        'formAssociated',
        'formDisabledCallback',
        'formStateRestoreCallback',
      ]
      expect(members.map(({ name }) => name).sort(), `${tagName}: members`).toEqual(
        [...new Set(declared)].filter((name) => !forTheBrowser.includes(name)).sort(),
      )
      // Each attribute and its property point to each other.
      expect(
        members.filter((member) => member.attribute).map(({ name, attribute }) => [attribute, name]),
        `${tagName}: settings`,
      ).toEqual(attributes.map(({ name, fieldName }) => [name, fieldName]))
      expect(events.map(({ name }) => name).sort(), `${tagName}: events`).toEqual(
        [
          ...new Set(
            [
              ...classes
                .map((each) => read(`src/${each}.ts`))
                .join('')
                .matchAll(/\.send(?:<.*?>)?\('([a-z]+-[\w-]+)'/g),
            ].map((match) => match[1]!),
          ),
        ].sort(),
      )
      // An element of anyone can tell the stage that its room changed.
      for (const { name } of events)
        if (name !== 'ubc-refit')
          expect(name.split('-')[0], `${name}: an event has the prefix of its element`).toBe(tagName.split('-')[0])
    }
  })

  test('the reference has each element in the module of the script that defines it, and spells out the types that it names', () => {
    const { modules } = JSON.parse(read('custom-elements.json')) as Manifest
    const tags = Object.fromEntries(
      modules.map(({ path, declarations }) => [path, declarations.map(({ tagName }) => tagName)]),
    )
    expect(tags['dist/chat.js']).toEqual(['ubc-chat', 'ubc-turn'])
    expect(tags['dist/prose.js']).toEqual(['ubc-cite', 'ubc-prose', 'ubc-sources'])
    expect(tags['dist/ubc.js']).toHaveLength(5)
    for (const [path, all] of Object.entries(tags)) for (const tag of all) expect(read(path)).toContain(`"${tag}"`)
    expect(
      elements()
        .find(({ tagName }) => tagName === 'ubc-prose')!
        .members.find(({ name }) => name === 'sources')!.type!.text,
    ).toBe(
      '{ id: string; title: string; by?: string; href?: string; known?: boolean; places?: { page?: string; quote?: string; checked?: boolean }[] }[]',
    )
  })

  test('each public thing has a description, and is in the reference of its element', () => {
    for (const each of elements()) {
      const page = plain(read(referenceOf(each.tagName)))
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
    for (const { tagName, cssProperties } of elements())
      for (const { name } of cssProperties) expect(listed.has(name), `${tagName} ${name}`).toBe(true)
    for (const { name, layer } of namedValues())
      if (layer === 'element')
        expect(
          elements().filter(({ cssProperties }) => cssProperties.some((each) => each.name === name)).length,
          name,
        ).toBeGreaterThan(0)
  })

  test('the colours in the reference are the ones that the page has', async ({ page }) => {
    const colours = namedValues().filter(({ name, layer }) => layer === 'base' && name.startsWith('--ubc-color-'))
    expect(colours).toHaveLength(13)
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      await visit(page, 'examples/theme/own.html')
      await page.evaluate(() => {
        for (const sheet of document.styleSheets) if (sheet.href!.endsWith('own.css')) sheet.disabled = true
      })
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
    for (const path of ['examples/themes/index.html', ...themes.map((name) => `examples/themes/${name}.css`)])
      expect(read('docs/themes.html')).toContain(`href="${path}"`)
    const files = [...find('examples/**/*.{html,js,css}'), ...find('content/examples/**/*.{html,js,css}')].map((path) =>
      tidy(read(path)),
    )
    const code = [
      ...pages.flatMap((path) =>
        [...read(path).matchAll(/<pre><code.*?>([\s\S]*?)<\/code><\/pre>/g)].map((match) => ({
          path,
          text: plain(match[1]!),
        })),
      ),
      ...words.flatMap((path) =>
        [...read(path).matchAll(/```(\w+)\n([\s\S]*?)```/g)]
          .filter((match) => match[1] !== 'sh')
          .map((match) => ({ path, text: match[2]! })),
      ),
    ]
    expect(code.length).toBeGreaterThan(20)
    // Code with an empty line is two parts of a file. In guide/, a line with only … is between them.
    for (const { path, text } of code)
      for (const part of text.split(/\n(?:…)?\n/))
        expect(
          files.some((file) => file.includes(tidy(part))),
          `${path}:\n${part}`,
        ).toBe(true)
  })

  test('the page about accessibility claims no conformance, says what was not tested, and has a link from the start page and the README', () => {
    const page = plain(
      read('docs/accessibility.html')
        .split('<article>')[1]!
        .replace(/<[^>]+>/g, ''),
    )
    expect(page).toContain('We do not claim that the elements conform to WCAG.')
    for (const what of ['real screen reader', 'real phone', 'real Safari', 'Windows contrast theme'])
      expect(page.split('What we did not test')[1]!.split('What we know')[0]).toContain(what)
    // What an app must do itself is a guide of its own, and the page of the checks leads to it.
    expect(read('docs/accessibility.html')).toContain('<a href="accessibility-app.html">Accessibility in your app</a>')
    const guide = plain(
      read('docs/accessibility-app.html')
        .split('<article>')[1]!
        .replace(/<[^>]+>/g, ''),
    )
    for (const what of ['language of the page', '<title>', 'required', 'Pause', 'before they send'])
      expect(guide.split('The elements cannot do these things for you')[1]).toContain(what)
    for (const path of ['docs/index.html', 'README.md']) expect(read(path)).toMatch(/accessibility\.html/)
    // Nothing that we write says that it conforms, or that a person tested it with a screen reader.
    for (const path of [...pages, ...words])
      expect(plain(read(path)), path).not.toMatch(
        /(?<!not claim that the elements )\bconforms?\b|WCAG[- ]compliant|works with[^.]*screen reader/i,
      )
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
      const loaded = [
        ...html.matchAll(/<(?:link|script|iframe|img)\b[^>]*?\s(?:href|src)="([^"]*)"/g),
        ...(path.endsWith('themes/index.html') ? html.matchAll(/<a\b[^>]*?\shref="([^"]*)"/g) : []),
      ]
      expect(loaded.length, path).toBeGreaterThan(0)
      for (const [, address] of loaded)
        expect(existsSync(join(root, new URL(address!, `http://x/${path}`).pathname)), `${path} → ${address}`).toBe(
          true,
        )
    }
  })

  test('docs/ has the drawn examples of maths, molecules and diagrams, and the styles and the scripts only in dist/', () => {
    const [{ files }] = JSON.parse(
      execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: root, encoding: 'utf8' }),
    ) as [{ files: { path: string }[] }]
    const inside = files.map(({ path }) => path)
    expect(find('docs/content/*')).toEqual([])
    const kinds = ['formula', 'molecule', 'diagram']
    // The pages of a kind are there after `node content/scripts/examples.ts` and then `npm run docs`.
    for (const kind of kinds) expect(find(`docs/examples/${kind}/*`).length, kind).toBeGreaterThan(4)
    const copies = kinds.flatMap((kind) => find(`docs/examples/${kind}/*`))
    for (const path of ['dist/content/content.css', 'dist/content/content.js', ...copies])
      expect(inside, path).toContain(path)
    expect(copies.filter((path) => path.endsWith('.js'))).toEqual([])
    for (const path of copies.filter((each) => each.endsWith('.html'))) {
      expect(read(path), path).toContain('href="../../../dist/content/content.css"')
      expect(read(path), path).not.toMatch(/<ubc-(?:formula|molecule|diagram)\b[^>]*>[^<]/)
    }
  })

  test('no example and no page has a line for content.js, and each server.js serves one folder', () => {
    const servers = ['formula', 'molecule', 'diagram'].map((kind) => `content/examples/${kind}/server.js`)
    for (const path of servers) {
      expect(read(path), path).toContain("from 'ubc-web-components/content'")
      expect(read(path).match(/express\.static\(.*?\)/g), path).toEqual(['express.static(assetsDir)'])
    }
    const all = [
      ...find('{content/examples,docs}/**/*.{html,js,md,txt}'),
      ...find('pages/**/*.{html,md}'),
      ...words,
      'docs/llms.txt',
    ]
    expect(all).toEqual(expect.arrayContaining(servers))
    expect(all.filter((path) => /<script[^>]*\/content\.js/.test(plain(read(path))))).toEqual([])
  })

  test('only the changelog and the plans name the old package of maths, molecules and diagrams', () => {
    // tests/creating.spec.ts runs these tests in a copy with no .git, so git has no list of the files there. In the repository, a fault of git fails the test.
    test.skip(!existsSync(join(root, '.git')), 'this is a copy of the project, and not the repository')
    const old = 'ubc-web-components-content'
    const files = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean)
    expect(files).toContain('README.md')
    // The page “Changes” is the changelog.
    const may = /^(?:CHANGELOG\.md|docs\/changes\.(?:html|md)|tests\/docs\.spec\.ts|plans\/.*)$/
    const named = files.filter((path) => !may.test(path) && existsSync(join(root, path)) && read(path).includes(old))
    expect(named).toEqual([])
  })

  test('the README names the libraries of maths, molecules and diagrams, and the file with their licences', () => {
    for (const name of ['Temml', 'OpenChemLib', 'Mermaid', 'dist/content/THIRD_PARTY_NOTICES.txt'])
      expect(read('README.md')).toContain(name)
    expect(existsSync(join(root, 'dist/content/THIRD_PARTY_NOTICES.txt'))).toBe(true)
  })

  test('the start page links to every other page of docs/ in its own text, so nothing new is only in the menu', () => {
    const text = read('docs/index.html').split('<article>')[1]!
    const others = pages.map((path) => path.replace('docs/', '')).filter((path) => path !== 'index.html')
    // The overview of an element links to its two other pages, in its own text too.
    const isPart = (path: string) => /-(?:build|reference)\.html$/.test(path)
    expect(others.filter((path) => !isPart(path) && !text.includes(`href="${path}`))).toEqual([])
    for (const path of others.filter(isPart)) {
      const overview = read(`docs/${path.replace(/-(?:build|reference)(?=\.html$)/, '')}`).split('<article>')[1]!
      expect(overview, path).toContain(`href="${path}"`)
    }
  })

  test('the package holds SKILL.md, guide/ and what README.md points to, and nothing that is for us', () => {
    const [{ files }] = JSON.parse(
      execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: root, encoding: 'utf8' }),
    ) as [{ files: { path: string }[] }]
    const inside = files.map(({ path }) => path)
    expect([...new Set(inside.map((path) => path.split('/')[0]))].sort()).toEqual([
      'LICENSE',
      'README.md',
      'SKILL.md',
      'custom-elements.json',
      'dist',
      'docs',
      'guide',
      'package.json',
    ])
    for (const file of ['README.md', 'docs/themes.html']) {
      const paths = [...read(file).matchAll(/(?:node_modules\/ubc-web-components\/|\]\()([\w./-]+)/g)].map(
        (match) => match[1]!,
      )
      expect(paths.length).toBeGreaterThan(0)
      for (const path of paths)
        expect(
          inside.some((each) => each === path || each.startsWith(path)),
          `${file} → ${path}`,
        ).toBe(true)
    }
    // An agent that has only the text of SKILL.md learns there where the other files are, and each one that it names is in the package.
    const named = forAgents.flatMap((file) => read(file).match(/(?:guide|docs)\/[\w/-]+(?:\.\w+)+/g) ?? [])
    expect(named.length).toBeGreaterThan(25)
    expect(named.filter((path) => !inside.includes(path))).toEqual([])
    expect(faultsOfSkill(read('SKILL.md'), extras)).toEqual([])
    for (const path of ['SKILL.md', 'guide/']) expect(read('README.md')).toContain(`](${path})`)
  })

  test('each page installs the package by its name, and the lock file has its version', () => {
    const { name, version } = JSON.parse(read('package.json')) as Record<string, string>
    expect(JSON.parse(read('package-lock.json')).packages['']).toMatchObject({ version })
    const installs = (path: string) =>
      [...plain(read(path)).matchAll(/npm install[^`<\n]*/g)]
        .map(([each]) => each)
        .filter((each) => each.includes(name!))
    expect(installs('docs/index.html')).toEqual([`npm install ${name}`])
    expect(installs('docs/app.html')).toEqual([`npm install express ${name}`])
    expect(installs('README.md')).toEqual([`npm install ${name}`])
    for (const path of [...pages, ...words]) expect(read(path), path).not.toMatch(/\.tgz/)
  })

  test('README.md is short, and leads a person to the docs and an agent to SKILL.md', () => {
    const text = read('README.md')
    expect(text.length).toBeLessThanOrEqual(4000)
    expect(text).not.toMatch(/^\|/m)
    for (const path of ['docs/index.html', 'SKILL.md', 'guide/']) expect(text).toContain(`](${path})`)
    expect(text.split('\n').slice(0, 10).join('\n')).toContain('](SKILL.md)')
  })

  test('SKILL.md is short, and says when to use it', () => {
    const text = read('SKILL.md')
    expect(text).toMatch(/^---\nname: [a-z-]+\ndescription: "?Use when /)
    for (const { tagName } of coreElements()) expect(text).toContain(tagName)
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

  test('guide/ has one short file for each element and each pattern, and no other', () => {
    const titles = [...elements().map(({ tagName }) => tagName), ...patterns]
    expect([...sections().keys()].sort()).toEqual([...titles].sort())
    expect(find('guide/*.*')).toEqual(titles.map((title) => `guide/${fileOf(title)}`).sort())
    expect(order.map((name) => `ubc-${name}`).sort()).toEqual(
      coreElements()
        .map(({ tagName }) => tagName)
        .sort(),
    )
    for (const { tagName } of coreElements()) {
      const section = sections().get(tagName)!
      // ubc-choice also has the times to book: three layouts, a limit, and times that go. ubc-stage has a whole page that gets its answers.
      expect(section.length, tagName).toBeLessThanOrEqual({ 'ubc-choice': 2400, 'ubc-stage': 2200 }[tagName] ?? 1650)
      expect(section, `${tagName} has an example`).toContain('```')
    }
  })

  test('SKILL.md says once what to load and how scripts come, and each guide says where more is', () => {
    const skill = read('SKILL.md')
    expect(skill.length).toBeLessThanOrEqual(5700)
    for (const part of [
      'theme.css',
      'ubc.js',
      'Serve the whole folder',
      'customElements.whenDefined',
      'shadow root',
      'custom-elements.json',
    ])
      expect(skill).toContain(part)
    for (const element of elements()) {
      const { tagName } = element
      const more = read(`guide/${tagName}.md`).split('\n## More\n')[1]!
      expect(more, tagName).toContain(`docs/${tagName}-build.md`)
      for (const { id } of buildHeadings) expect(more, tagName).toContain(`#${id}`)
      expect(more, tagName).not.toContain('Serve the whole folder')
      const script = extras[tagName]
      expect(more.includes(`/ui/${script}.js`), tagName).toBe(Boolean(script))
      expect(more.includes('SKILL.md'), tagName).toBe(Boolean(script))
      const hasMethod = element.members.some(({ kind }) => kind === 'method')
      expect(more.includes('whenDefined'), tagName).toBe(Boolean(script) && hasMethod)
    }
  })

  test('the guides of maths, molecules and diagrams say what a page and a server need', () => {
    const line = '<link rel="stylesheet" href="/ui/content/content.css">'
    for (const tag of ['ubc-formula', 'ubc-molecule', 'ubc-diagram']) {
      expect(read(`guide/${tag}.md`), tag).toContain(line)
      expect(read('SKILL.md'), tag).toContain(`\`${tag}\``)
    }
    expect(read('SKILL.md')).toContain(line)
    const server = existsSync(join(root, 'guide/content-server.md')) ? read('guide/content-server.md') : ''
    for (const name of ['drawIn', 'formula', 'molecule', 'diagram']) expect(server).toContain(`\`${name}(`)
    expect(server).toContain("from 'ubc-web-components/content'")
    expect(server).toContain('`await`')
  })

  test('the guides of a chat and of AI text say that maths is drawn, and how to write it', () => {
    const guide = (name: string) => read(`guide/${name}.md`)
    for (const name of ['ubc-chat', 'ubc-prose', 'chat-server'])
      expect(guide(name), name).toContain('/ui/content/content.css')
    // Agents from outside read dist/node.js to find these.
    for (const form of ['`$…$`', '`\\(…\\)`', '`$$…$$`', '`\\[…\\]`', '`mermaid`', '`smiles`'])
      expect(guide('ubc-prose')).toContain(form)
    const server = guide('chat-server')
    for (const part of ['guide/ubc-prose.md', 'await drawIn(turnsToHtml(', 'ubc-web-components/content', 'URL-encoded'])
      expect(server).toContain(part)
    expect(guide('ubc-molecule')).toContain('`#choices`')
    expect(read('docs/ubc-molecule-build.md')).toContain('{#choices}')
    for (const page of ['ubc-chat', 'ubc-chat-build', 'ubc-prose', 'ubc-prose-build', 'chat'])
      expect(read(`docs/${page}.html`), page).toContain('/ui/content/content.css')
    for (const form of ['$x^2$', '\\(x^2\\)', '$$x^2$$', '\\[x^2\\]'])
      expect(read('docs/ubc-prose-build.html')).toContain(`<code>${form}</code>`)
  })

  test('guide/look/ has one short file for each element, with each of its values and parts', () => {
    expect(find('guide/look/*')).toEqual(
      elements()
        .map(({ tagName }) => `guide/look/${tagName}.md`)
        .sort(),
    )
    const real = new Set(namedValues().map(({ name }) => name))
    for (const element of elements()) {
      const { tagName, cssParts } = element
      const text = read(`guide/look/${tagName}.md`)
      expect(text.length, tagName).toBeLessThanOrEqual(3500)
      for (const { name } of ownValuesOf(element, namedValues(), elements()))
        expect(text, tagName).toContain(`| \`${name}\` |`)
      for (const { name } of element.cssProperties)
        if (name.startsWith(`--${tagName}-`)) expect(text, tagName).toContain(`| \`${name}\` |`)
      // Each element uses the base values, and guide/look.md has them. A given value is not for an app to set.
      for (const { name } of element.cssProperties)
        if (!['base', 'given'].includes(namedValues().find((value) => value.name === name)!.layer))
          expect(text, tagName).toContain(`\`${name}\``)
      for (const { name } of cssParts) expect(text, tagName).toContain(`\`${name}\``)
      for (const [name] of text.matchAll(/--ubc-[\w-]+/g)) expect(real, `${tagName}: ${name}`).toContain(name)
      expect(read(`guide/${tagName}.md`).split('\n## More\n')[1]).toContain(`guide/look/${tagName}.md`)
    }
    // A recipe is real code of an example.
    expect(read('guide/look/ubc-chart.md')).toContain('--ubc-chart-bar-room: ')
  })

  test('guide/look.md has the look of the whole page in few words', () => {
    const text = existsSync(join(root, 'guide/look.md')) ? read('guide/look.md') : ''
    expect(text.length).toBeLessThanOrEqual(6000)
    for (const { name, layer } of namedValues()) if (layer === 'base') expect(text).toContain(`\`${name}\``)
    for (const part of ['color-scheme', 'npx ubc-check-theme', 'h1, h2, h3', 'font-family', 'guide/look/'])
      expect(text).toContain(part)
    expect(read('SKILL.md')).toContain('`guide/look.md`')
  })

  test('the guides say what stopped an agent from outside', () => {
    const guide = (name: string) => read(`guide/${name}.md`)
    expect(guide('ubc-menu'), 'a menu in the row of a table').toMatch(/<td>[\s\S]*<ubc-menu/)
    expect(guide('ubc-chat')).toMatch(/"study"[^.]*sources[^.]*beside/)
    expect(guide('ubc-prose')).toMatch(/`known`[^.]*`links`/)
    expect(guide('ubc-timer')).toContain('data-ubc-more')
    expect(guide('ubc-timer')).toContain('"essential"')
    expect(guide('ubc-question')).toMatch(/<select[^>]*>[^.]*unit|unit[^.]*<select>/i)
    // The second round: what sent the agents of the trials to the long files.
    for (const part of ['reply?.source(source)', 'askModel(', 'places: [{ page, quote, checked', 'turns.splice'])
      expect(guide('chat-server'), 'a reply that streams, with its sources').toContain(part)
    expect(guide('ubc-chat')).toContain('56rem')
    // An agent gave `values` to a line, because the only script here was for a histogram.
    expect(guide('ubc-plot')).toContain("{ name: 'Present', points: [['Week 1', 42], ['Week 2', 40]] }")
    expect(guide('ubc-plot')).toMatch(/Histogram, box: `values`/)
    expect(guide('ubc-question')).toContain('<select name="speed-unit" aria-label="Unit">')
    expect(guide('ubc-chat')).toContain("chat.addEventListener('ubc-send'")
    expect(guide('ubc-chart')).toContain("pause.addEventListener('click'")
    expect(guide('ubc-table')).toContain('empty `<td>`')
    expect(guide('ubc-timer')).toMatch(/`form\.noValidate = true`[^.]*`form\.requestSubmit\(\)`/)
    expect(guide('upload-server')).toContain('docs/code/upload/multipart.js.txt')
    expect(guide('question-server')).toMatch(/number[^.]*unit[^.]*mark of its own/)
    expect(guide('look')).toContain('--ubc-header-background: var(--ubc-color-brand)')
    // The review: what an agent copies must be safe as it stands.
    for (const part of ['if (mine.answer === id)', 'mine.answer = id', 'text.length > 4000', 'only their own'])
      expect(guide('chat-server')).toContain(part)
    expect(guide('chat-server'), 'its code has no gap').not.toContain('…')
    for (const part of ['formnovalidate data-ubc-more>', '<button hidden></button>', 'writes them into the page again'])
      expect(guide('ubc-timer')).toContain(part)
    expect(guide('ubc-timer')).toMatch(/Never `form\.submit\(\)`/)
    for (const part of ['Sec-Fetch-Site', "readNumber(typed ?? '')", 'In an exam', 'time is up'])
      expect(guide('question-server')).toContain(part)
    expect(guide('ubc-plot')).toMatch(/Only a line can have words as x/)
    expect(guide('ubc-plot')).toContain('with `kind="histogram"`')
    expect(guide('ubc-table')).toContain('Give a column of buttons an empty `<td>`')
    for (const name of ['--ubc-surface-radius', '--ubc-page-width']) expect(guide('look')).toContain(name)
    for (const file of find('guide/look/*')) expect(read(file), `${file}: a recipe is whole`).not.toContain('…')
    expect(read('SKILL.md')).toContain('Do not read `custom-elements.json` or `dist/`.')
    const server = existsSync(join(root, 'guide/question-server.md')) ? guide('question-server') : ''
    for (const part of ['data-mark', 'data-answer', 'readNumber', 'docs/question-server.md'])
      expect(server).toContain(part)
    expect(server).toMatch(/never[^.]*right answer/i)
    expect(server.length).toBeLessThanOrEqual(1900)
  })

  test('the file of each core element names all that its element has, and nothing that does not exist', () => {
    /** What an app does not need, and why. */
    const leftOut: Record<string, string> = {
      'ubc-refit': 'The elements send it to ubc-stage. An app does not listen for it.',
      take: 'ubc-chat calls it. Its page says it, for an app with a chat of its own.',
    }
    /** The data of another element, or ordinary HTML, in a section that shows it. */
    const ofAnother: Record<string, string[]> = {
      'ubc-stage': ['guide', 'join', 'join-code', 'md', 'results', 'text', 'event-stream'],
      'ubc-choice': ['details'],
      'ubc-table': ['td'],
      'ubc-writing': ['type', 'button', 'ul', 'li', 'span', 'map', 'png', 'aria-label'],
    }
    /** Our own attributes for ordinary HTML, such as a part of the content that is a band. theme.css has them. */
    const ourData = themeSource().match(/data-ubc-[a-z-]+/g)!
    const tags = elements().map(({ tagName }) => tagName)
    for (const element of coreElements()) {
      const { tagName } = element
      const section = sections().get(tagName)!
      expect(
        notNamed(section, element).filter((name) => !(name in leftOut)),
        `${tagName}: the section does not name these`,
      ).toEqual([])
      expect(
        notThere(section, element, [...tags, ...ourData, ...(ofAnother[tagName] ?? []), 'writing']),
        `${tagName}: these do not exist`,
      ).toEqual([])
    }
    const real = [...namedValues(), ...elements(), ...elements().flatMap(({ events }) => events)].map((each) =>
      'tagName' in each ? each.tagName : each.name,
    )
    for (const file of forAgents)
      for (const [name] of read(file)
        .replace(copyAddress, '')
        .matchAll(/(?<![\w-])(?:--)?ubc-[\w-]+/g))
        expect([...real, 'ubc-web-components', 'ubc-check-theme'], file).toContain(name)
  })

  test('guide/ has one right file for each extra and each pattern', () => {
    const core = coreElements().map(({ tagName }) => tagName)
    const others = new Map([...sections()].filter(([title]) => !core.includes(title)))
    expect(
      faultsOfGuide(
        others,
        elements(),
        extras,
        [...namedValues().map(({ name }) => name), 'ubc-web-components', 'ubc-check-theme'],
        patterns,
      ),
    ).toEqual([])
    // A class that a pattern names is in theme.css.
    const theme = themeSource()
    const classes = patterns.flatMap((name) =>
      [
        ...sections()
          .get(name)!
          .matchAll(/class="([^"]+)"|`\.([\w-]+)`/g),
      ].flatMap((match) => (match[1] ?? match[2]!).split(' ')),
    )
    expect(classes.length).toBeGreaterThan(3)
    expect(classes.filter((name) => !new RegExp(`${name}(?![\\w-])`).test(theme))).toEqual([])
  })

  test('SKILL.md and each file of guide/ name only pages that are there, no other kind of app and no time between updates', () => {
    for (const file of forAgents) {
      // A page of docs/ is there only as the address of a Markdown copy, with the parts of it to choose from.
      const text = read(file).replace(copyAddress, '').replace('every second row', '')
      expect(text, file).not.toMatch(/docs\//)
      for (const [, page, part] of read(file).matchAll(/`(docs\/[\w-]+\.md)#([\w-]+)`/g))
        expect(read(page!), `${file}: ${page}#${part}`).toContain(`{#${part}}`)
      expect(text, file).not.toMatch(/quiz|feedback|week-\d|sign[- ]?ups?\b|grade[- ]?book|node_modules/i)
      // The check of the colours is only where an agent changes them.
      if (file !== 'guide/look.md') expect(text, file).not.toMatch(/check-theme|playwright/i)
      expect(text, file).not.toMatch(
        /\b(?:every|each)\s+(?:[\w.]+\s+)?(?:s|ms|seconds?|milliseconds?|minutes?)\b|setInterval/i,
      )
      expect(text, `${file}: a link, or a page of the docs`).not.toMatch(
        /\]\(|https?:|(?:app|themes|look|accessibility|index|ubc-\w+)\.html|see (?:above|below)/i,
      )
    }
    // What can change by itself on a page.
    for (const file of ['SKILL.md', 'guide/ubc-stage.md', 'guide/ubc-chart.md', 'guide/ubc-cards.md'])
      expect(read(file), `${file}: WCAG 2.2.2`).toContain('Pause button')
  })

  test('dist/ has the core and each extra, small, alone and with no comments, and one file for a server', () => {
    const all = find('dist/**/*').filter((path) => /\.\w+$/.test(path))
    // content/ and content-server/ have a build of their own, and no limit of size here.
    const files = all.filter((path) => !/^dist\/content(-server)?\//.test(path))
    const namesIn = (folder: string) =>
      all
        .filter((path) => path.startsWith(folder))
        .filter((path) => !path.endsWith('.d.ts'))
        .map((path) => path.slice(folder.length).replace(/-[0-9A-Z]{8}(?=\.)/, ''))
    expect([...new Set(namesIn('dist/content/'))].sort()).toEqual(
      [
        'THIRD_PARTY_NOTICES.txt',
        'content.css',
        'content.js',
        'diagram-part.js',
        'diagram.js',
        'draw.js',
        'formula.js',
        'molecule.js',
        'stix-two-math-OFL.txt',
        'stix-two-math.woff2',
      ].sort(),
    )
    expect(namesIn('dist/content-server/')).toEqual(['index.js'])
    const others = [...new Set(Object.values(extras))].filter((name) => name !== contentScript)
    // The test of the build puts removed-element.js there for a moment.
    expect(files.filter((path) => !path.endsWith('.d.ts') && path !== 'dist/removed-element.js')).toEqual(
      [
        'dist/theme.css',
        'dist/theme-values.txt',
        ...['ubc', 'node', 'scripts/check-theme', 'speak-pieces', ...others].map((name) => `dist/${name}.js`),
      ].sort(),
    )
    for (const name of ['ubc', 'speak-pieces', ...others]) {
      // speak-pieces is a part of ubc-speak, for the thread of the sound
      const script = read(`dist/${name}.js`)
      expect(gzipSync(script).length, name).toBeLessThan(limits[name] ?? 8_000)
      expect(script, name).not.toMatch(/\/\*\*|\bimport\b(?![(.])/) // import() loads an extra, and import.meta is its folder
      expect(script, `${name}: the styles of the elements have no line ends`).not.toMatch(/[{};] *\n +[\w:.&#*]/)
    }
    expect(read('dist/elements/chart.d.ts')).toContain('Bars that compare')
    expect(read('dist/node.js')).not.toMatch(/^import\b/m)
  })

  for (const [what, file] of [
    ['app', 'app.ts'],
    ['server that only draws', 'server.ts'],
  ] as const)
    test(`a TypeScript ${what} imports the types from the name of the package`, () => {
      const options = [
        '--noEmit',
        '--ignoreConfig',
        '--strict',
        '--target',
        'es2022',
        '--module',
        'nodenext',
        '--lib',
        'es2022',
        '--types',
        '',
      ]
      const { status, stdout } = spawnSync(join(root, 'node_modules/.bin/tsc'), [...options, `tests/types/${file}`], {
        cwd: root,
        encoding: 'utf8',
      })
      expect(stdout).toBe('')
      expect(status).toBe(0)
    })

  test('each sentence is short: 20 words in a step or a rule, and 25 in other words', () => {
    // Code and an address count as one word.
    const asWords = (html: string) => plain(html.replace(/<code>[\s\S]*?<\/code>/g, 'CODE').replace(/<[^>]+>/g, ' '))
    const long: string[] = []
    const check = (path: string, text: string, most: number) => {
      for (const sentence of text.replace(/\s+/g, ' ').split(/(?<=[.?!]["”)]?)\s/))
        if (
          sentence
            .trim()
            .split(' ')
            .filter((word) => /[\p{L}\p{N}]/u.test(word)).length > most
        )
          long.push(`${path}: ${sentence}`)
    }
    for (const path of pages) {
      const html = read(path)
        .split('<article>')[1]!
        .split('</article>')[0]!
        .replace(/<(pre|iframe)[\s\S]*?<\/\1>/g, '')
      for (const [, list] of html.matchAll(/<ol.*?>([\s\S]*?)<\/ol>/g))
        for (const [, step] of list!.matchAll(/<li>([\s\S]*?)<\/li>/g)) check(path, asWords(step!), 20)
      for (const [, , part] of html.matchAll(/<(p|li|td|dd|h\d)\b[^>]*>([\s\S]*?)<\/\1>/g))
        check(path, asWords(part!), 25)
    }
    for (const path of [
      ...words,
      'CREATING.md',
      'STANDARDS.md',
      'AGENTS.md',
      'CHANGELOG.md',
      'CONTRIBUTING.md',
      'ARCHITECTURE.md',
      'SECURITY.md',
    ])
      for (const line of read(path)
        .replace(/^---[\s\S]*?---|```[\s\S]*?```/g, '')
        .split(/\n\n|\n(?=[-|\d#])/))
        for (const cell of line.split('|'))
          check(
            path,
            cell.replace(/`[^`]+`/g, 'CODE').replace(/\]\([^)]*\)/g, ']'),
            path === 'STANDARDS.md' || /^\s*\d+\. /.test(line) ? 20 : 25,
          )
    expect(long).toEqual([])
  })
})

test('the parts and the slots of each element are the ones in the reference', async ({ page }) => {
  await visit(page, 'examples/app/smallest.html')
  for (const { tagName, slots, cssParts } of elements()) {
    const found = await page.evaluate(async (tag) => {
      const element = document.createElement(tag) as HTMLElement & { rows?: unknown }
      if (tag === 'ubc-chart') element.rows = [{ label: 'One', count: 1 }] // it makes the parts of a row only for a row
      // It makes the line of a file only for a file, and says how many are stored only in the layout "line".
      if (tag === 'ubc-upload') {
        Object.assign(element, { layout: 'line' })
        element.append(document.createElement('ul'))
        element.firstElementChild!.append(Object.assign(document.createElement('li'), { textContent: 'One.pdf' }))
        element.querySelector('li')!.dataset.file = '1'
      }
      if (tag === 'ubc-cards') Object.assign(element, { items: [{ id: '1', text: 'One' }] })
      if (tag === 'ubc-upload') {
        // "line" has the most parts, and a file has its own
        element.setAttribute('layout', 'line')
        element.innerHTML = '<ul><li data-file="1">One.pdf</li></ul>'
      }
      document.body.append(element)
      // The core now loads the script of an extra.
      const late = new Promise<never>((_, fail) =>
        setTimeout(
          () => fail(new Error(`Nothing defines <${tag}>. The script that src/extras.ts gives for it calls define().`)),
          10_000,
        ),
      )
      await Promise.race([customElements.whenDefined(tag), late])
      return new Promise<{ slots: string[]; parts: string[] }>((done) =>
        setTimeout(() => {
          const all = [...element.shadowRoot!.querySelectorAll<HTMLElement>('*')]
          done({
            slots: all.filter((each) => each.localName === 'slot').map((each) => (each as HTMLSlotElement).name),
            parts: all.flatMap((each) => [...each.part]),
          })
          element.remove()
        }, 100),
      )
    }, tagName)
    expect([...new Set(found.slots)].sort(), `${tagName}: slots`).toEqual(slots.map(({ name }) => name).sort())
    expect([...new Set(found.parts)].sort(), `${tagName}: parts`).toEqual(cssParts.map(({ name }) => name).sort())
  }
})

// A spec gives most examples to `checkExamples` of tests/pages.ts. That checks all of this and more, so only the other examples are here.
const inSpecs = checkedPages()
const others = 'each example that no spec gives to checkExamples'
test.describe(others, () => {
  test('each example is in a spec with checkExamples or in this group, and never in both', ({ browserName }) => {
    test.skip(browserName !== 'chromium', 'it reads files, and opens no page')
    const all = listTests()
    const here = all
      .filter(({ file, title, isOnePage }) => file === 'tests/docs.spec.ts' && title[0] === others && isOnePage)
      .map(({ title }) => title[1]!.split(' ')[0]!)
    expect(inSpecs.length).toBeGreaterThan(0)
    // A spec that calls `checkExamples` in a way that `checkedPages` does not see would have its pages here too.
    expect(inSpecs).toEqual(checkedIn(all))
    expect([...inSpecs, ...here].sort()).toEqual(examples)
  })

  for (const path of examples.filter((path) => !inSpecs.includes(path)))
    test(
      `${path} writes nothing in the console, and axe finds nothing in light and in dark`,
      onePage,
      async ({ page }) => {
        const said = listen(page)
        for (const colorScheme of ['light', 'dark'] as const) {
          await page.emulateMedia({ colorScheme })
          await visit(page, path)
          expect(await axe(page), colorScheme).toEqual([])
        }
        expect(said).toEqual([])
      },
    )
})

test.describe('each example with a script of its own, on a slow network', () => {
  const own = /<script type="module" src="([\w-]+\.js)"/g
  // No mark `onePage` here: each of these tests opens examples/app/smallest.html first, and hears its console too.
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
    await page.exposeFunction('broke', () => {
      isBroken = true
    })
    await page.addInitScript(() => {
      Response.prototype.json = async () => {
        ;(window as unknown as { broke(): void }).broke()
        throw new DOMException('The operation was aborted.', 'AbortError')
      }
    })
    await visit(page, `examples/whole/${name}.html`)
    await expect.poll(() => isBroken).toBe(true)
    await settle(page)
    if (name === 'laptop') await expect(page.getByText('No results. Load the page again.')).toBeVisible()
    expect(said).toEqual([])
  })

/** Firefox says this of maths with a bar or another accent. Temml leaves the attribute out, because it takes away a space in other browsers. */
const ofAccent = /Inferring the accent property from the core operator is deprecated/

/** Shows every example of the page, because a browser loads one only when it is near. */
const showAll = async (page: Page) => {
  await page.evaluate(() => {
    for (const frame of document.querySelectorAll('iframe')) frame.loading = 'eager'
  })
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.querySelectorAll('iframe')].every(
          (frame) =>
            frame.contentDocument?.readyState === 'complete' && frame.contentWindow!.location.href !== 'about:blank',
        ),
      ),
    )
    .toBe(true)
  // WebKit gives no frame to an example that is off the screen, so an extra in it draws when a person comes there.
  for (const frame of page.mainFrame().childFrames()) {
    if (!(await extrasReady(frame))) continue
    await (await frame.frameElement()).scrollIntoViewIfNeeded()
    await settle(frame)
  }
  await page.evaluate(() => scrollTo(0, 0))
  await settle(page)
}

test.describe('each page of the docs', () => {
  for (const path of pages) {
    test(
      `${path} writes nothing in the console, and axe finds nothing, wide and at 320 px, in light and in dark`,
      onePage,
      async ({ page }) => {
        test.slow()
        const said = listen(page)
        for (const colorScheme of ['light', 'dark'] as const) {
          await page.emulateMedia({ colorScheme })
          for (const width of [1440, 320]) {
            await visit(page, path, width)
            await page.locator('details').evaluateAll((all) => {
              for (const each of all) (each as HTMLDetailsElement).open = true
            })
            await showAll(page)
            expect(await axe(page), `${colorScheme} ${width}`).toEqual([])
            expect(await sideways(page), `${colorScheme} ${width}`).toBe(0)
          }
        }
        expect(said.filter((each) => !(path.includes('ubc-formula') && ofAccent.test(each)))).toEqual([])
      },
    )

    test(`${path} has room for the text spacing of WCAG 1.4.12 at 320 px`, onePage, async ({ page }) => {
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
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (text: string) => {
            Object.assign(window, { copied: text })
          },
        },
      })
    })
    await visit(page, 'docs/ubc-chart-build.html') // the whole page to copy is in “Build with it”
    await page.getByRole('button', { name: 'Copy smallest.html' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Copied' })).toBeVisible()
    expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toBe(
      read('examples/chart/smallest.html'),
    )
  })

  test('when the browser does not copy, the code is selected', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) } })
    })
    await visit(page, 'docs/ubc-chart-build.html') // the whole page to copy is in “Build with it”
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

  test('Delete in a table of the page of ubc-menu takes the row away, with no server', async ({ page }) => {
    await visit(page, 'docs/examples/menu/table.html')
    await page.getByRole('button', { name: 'Actions for Ice core data' }).click()
    await page.getByRole('button', { name: 'Delete', exact: true }).click()
    await expect(page.locator('.ubc-menu-ask [data-waits]')).toHaveCount(0)
    await page.locator('.ubc-menu-ask').getByRole('button', { name: 'Delete' }).click()
    await expect(page.getByText('“Ice core data” is deleted.')).toBeVisible()
    await expect(page.getByRole('row', { name: /Ice core data/ })).toHaveCount(0)
  })
})
