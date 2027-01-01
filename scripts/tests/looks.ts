// Compares the look of all examples before and after a change of the styles. Use it when rules move and no person may see a difference.
//
//   node scripts/tests/looks.ts save <folder with a build> <out.json>    opens each example in Chromium, with that folder as /ui
//   node scripts/tests/looks.ts compare <before.json> <after.json>       prints each difference, and ends with 1 when there is one
//   node scripts/tests/looks.ts save <folder> <out.json> upload menu     only the examples whose path has one of these words
//
// It reads the computed style of each element, and of its ::before and ::after, also in shadow roots. It sees a page that stands still:
// no hover, no focus and no forced colours. Keep a copy of dist/ from before the change, and save that one first.
import { globSync, readFileSync } from 'node:fs'
import { open as openFile, readFile } from 'node:fs/promises'
import { availableParallelism } from 'node:os'
import { join, resolve } from 'node:path'
import { chromium, type Browser, type Page } from '@playwright/test'
import { answerFor, extrasReady } from '../../tests/open.ts'
import { pass, stopClock } from '../../tests/pages.ts'

/** The look of a page: each element by its path, and each property of it with its value. */
export type Look = Record<string, Record<string, string>>
/** A look as the browser sends it. `pairs` are a property and its value, and each element has the numbers of its pairs. To keep it
 * small, each other element has only the pairs that differ from those of the first one. */
type Small = { pairs: [string, string][]; elements: [path: string, pairs: number[]][] }

/** Runs in the page. */
function readPage(): Small {
  const pairs: [string, string][] = []
  const numbers = new Map<string, number>()
  const numberOf = (name: string, value: string) => {
    const key = `${name}:${value}`
    let number = numbers.get(key)
    if (number === undefined) numbers.set(key, (number = pairs.push([name, value]) - 1))
    return number
  }
  const first = getComputedStyle(document.documentElement)
  // A logical property, such as inline-size, says the same as width. And the two origins follow the size.
  const names = [...first].filter((name) => !/(^|-)(inline|block)(-|$)|^(perspective|transform)-origin$/.test(name))
  const start = names.map((name) => first.getPropertyValue(name))
  const elements: Small['elements'] = [['html', names.map((name, at) => numberOf(name, start[at]!))]]
  const add = (path: string, style: CSSStyleDeclaration) => {
    const own: number[] = []
    names.forEach((name, at) => {
      const value = style.getPropertyValue(name)
      if (value !== start[at]) own.push(numberOf(name, value))
    })
    elements.push([path, own])
  }
  const walk = (parent: Element | ShadowRoot, path: string) => {
    const counts = new Map<string, number>()
    for (const child of parent.children) {
      const tag = child.localName
      const count = (counts.get(tag) ?? 0) + 1
      counts.set(tag, count)
      const own = `${path} > ${tag}${count > 1 ? `[${count}]` : ''}`
      visit(child, own)
    }
  }
  const visit = (element: Element, path: string) => {
    if (element !== document.documentElement) add(path, getComputedStyle(element))
    for (const part of ['::before', '::after']) {
      const style = getComputedStyle(element, part)
      if (style.content !== 'none' && style.content !== 'normal') add(`${path}${part}`, style)
    }
    if (element.shadowRoot) walk(element.shadowRoot, `${path} > #shadow`)
    // What is in <head> never shows.
    if (element.localName !== 'head') walk(element, path)
  }
  visit(document.documentElement, 'html')
  return { pairs, elements }
}

/** All properties of each element again. */
function wholeOf({ pairs, elements }: Small): Look {
  const start = Object.fromEntries(elements[0]![1].map((number) => pairs[number]!))
  return Object.fromEntries(
    elements.map(([path, own]) => [path, { ...start, ...Object.fromEntries(own.map((number) => pairs[number]!)) }]),
  )
}

/** The computed style of each element of the page, of its `::before` and its `::after`, also in shadow roots. */
export const readLook = async (page: Page): Promise<Look> => wholeOf(await page.evaluate(readPage))

/** Each difference as a line: the element, the property, and the value before and after. */
export function compareLooks(before: Look, after: Look): string[] {
  const lines: string[] = []
  for (const [path, style] of Object.entries(before)) {
    const now = after[path]
    if (!now) lines.push(`${path}: it is gone`)
    else
      for (const name of new Set([...Object.keys(style), ...Object.keys(now)]))
        if (style[name] !== now[name]) lines.push(`${path}: ${name} was ${style[name]}, and is ${now[name]}`)
  }
  for (const path of Object.keys(after)) if (!before[path]) lines.push(`${path}: it is new`)
  return lines
}

const root = join(import.meta.dirname, '../..')
const [phone, laptop] = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]
/** What changes while one page is open. Each page opens two times: with the script, and without it. */
const modes = [
  { name: 'laptop, light', size: laptop, media: 'screen', colorScheme: 'light' },
  { name: 'laptop, dark', size: laptop, media: 'screen', colorScheme: 'dark' },
  { name: 'paper', size: laptop, media: 'print', colorScheme: 'light' },
  { name: 'phone, light', size: phone, media: 'screen', colorScheme: 'light' },
  { name: 'phone, dark', size: phone, media: 'screen', colorScheme: 'dark' },
] as const

type Answer = Awaited<ReturnType<typeof answerFor>>

/** Opens one example, with the build of a folder as /ui, and gives a line of JSON for each mode. */
async function savePage(browser: Browser, path: string, script: boolean, answer: (file: string) => Promise<Answer>) {
  const context = await browser.newContext({ viewport: laptop, reducedMotion: 'reduce', locale: 'en-CA' })
  try {
    const page = await context.newPage()
    await stopClock(page)
    await page.route('**/*', async (route) => {
      const { pathname } = new URL(route.request().url())
      if (!script && pathname.endsWith('.js')) return route.abort()
      return route.fulfill(await answer(pathname))
    })
    await page.goto(`http://ubc.test/${path}`)
    if (script) await extrasReady(page)
    const lines: string[] = []
    for (const { name, size, media, colorScheme } of modes) {
      await page.setViewportSize(size)
      await page.emulateMedia({ media, colorScheme })
      await pass(page, 1300) // not a whole second: a clock in the page would change at that very moment, or just after it
      const mode = `${path}, ${script ? 'with' : 'without'} the script, ${name}`
      lines.push(JSON.stringify({ mode, ...(await page.evaluate(readPage)) }))
    }
    return lines
  } finally {
    await context.close()
  }
}

/** Runs the work on some pages at the same time. */
async function together<T>(all: T[], work: (each: T) => Promise<void>): Promise<void> {
  const left = [...all]
  const runs = Math.max(2, Math.min(8, availableParallelism() - 4))
  await Promise.all(
    Array.from({ length: runs }, async () => {
      for (let each = left.shift(); each !== undefined; each = left.shift()) await work(each)
    }),
  )
}

async function save(dist: string, out: string, words: string[]): Promise<void> {
  const known = new Map<string, Promise<Answer>>()
  const answer = (file: string) => {
    if (!known.has(file))
      known.set(
        file,
        file.startsWith('/ui/')
          ? readFile(join(dist, file.slice(4))).then(
              (body) => answerFor(file).then((same) => ({ ...same, status: 200, body })),
              () => ({ status: 404 }),
            )
          : answerFor(file),
      )
    return known.get(file)!
  }
  const pages = globSync('examples/**/*.html', { cwd: root })
    .filter((path) => !words.length || words.some((word) => path.includes(word)))
    .sort()
  const browser = await chromium.launch()
  const file = await openFile(out, 'w')
  try {
    const visits = pages.flatMap((path) => [true, false].map((script) => ({ path, script })))
    await together(visits, async ({ path, script }) => {
      await file.write((await savePage(browser, path, script, answer)).map((line) => `${line}\n`).join(''))
    })
  } finally {
    await file.close()
    await browser.close()
  }
  console.log(`Saved ${pages.length} examples in ${out}, each in ${modes.length * 2} ways.`)
}

/** One line of JSON for each page and mode, as text. Equal lines need no look inside. */
function linesOf(path: string): Map<string, string> {
  const all = new Map<string, string>()
  // The file can be larger than the longest text that Node can hold, so each line becomes a text of its own.
  const bytes = readFileSync(path)
  for (let start = 0, end = bytes.indexOf(10); end !== -1; start = end + 1, end = bytes.indexOf(10, start)) {
    const line = bytes.toString('utf8', start, end)
    all.set(/^\{"mode":"([^"]+)"/.exec(line)![1]!, line)
  }
  return all
}

/** What is never the same twice. The bar of a timer starts one frame earlier or later. It is in a shadow root, where no rule of the page comes. */
const unsteady = /ubc-timer > #shadow > div > div: (width|right) /

function compare(first: string, second: string): void {
  const [before, after] = [linesOf(first), linesOf(second)]
  const faults: string[] = []
  for (const mode of new Set([...before.keys(), ...after.keys()])) {
    const [was, is] = [before.get(mode), after.get(mode)]
    if (!was || !is) faults.push(`${mode}: only one of the two files has it`)
    else if (was !== is)
      faults.push(
        ...compareLooks(wholeOf(JSON.parse(was)), wholeOf(JSON.parse(is)))
          .filter((line) => !unsteady.test(line))
          .map((line) => `${mode}: ${line}`),
      )
  }
  for (const line of faults) console.log(line)
  console.log(`${before.size} looks compared, ${faults.length || 'no'} differences.`)
  if (faults.length || !before.size) process.exitCode = 1
}

if (import.meta.main) {
  const [command, first, second, ...words] = process.argv.slice(2)
  if (command === 'save' && first && second) await save(resolve(first), resolve(second), words)
  else if (command === 'compare' && first && second) compare(resolve(first), resolve(second))
  else throw new Error('Write: save <folder> <out.json>, or: compare <before.json> <after.json>')
}
