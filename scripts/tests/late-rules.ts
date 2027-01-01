// Sorts the rules of each extra in src/theme/: which ones does a page need early, and which ones could its script bring?
//
//   node scripts/tests/late-rules.ts          the size of each kind, for each extra
//   node scripts/tests/late-rules.ts --list   also each late rule, and each rule that somebody must read
//
// It opens each example three times: without a script, with the core alone, and with all. Then it looks for an element that each rule is for.
//   early: it is for an element of a page that does not have the script of the extra. So the page needs it before that script, without it,
//   or on paper.
//   late: it is for an element only when the script of the extra runs.
//   unknown: no example has such an element. Somebody reads the rule, and puts it in `read` below.
// A rule with `:not(:defined)` is early in any case: it is for the time before a script.
import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { chromium, type Page } from '@playwright/test'
import { answerFor, extrasReady } from '../../tests/open.ts'
import { settle } from '../../tests/pages.ts'
import { extras } from '../../src/extras.ts'
import { smallTheme } from '../styles.ts'
import { themeFiles } from '../theme.ts'

type Kind = 'early' | 'late' | 'unknown'
type Rule = { file: string; selector: string; text: string; find: string; kind: Kind }

/** What somebody decided about the rules that no example shows, by a part of the selector. The first one that fits counts. */
const read: { file: string; has: string; kind: 'early' | 'late'; why: string }[] = [
  { file: 'timer.css', has: ':state(', kind: 'late', why: 'Only the script of an element sets its states.' },
  { file: 'pick.css', has: '.ubc-error', kind: 'early', why: 'A server writes it below a wrong answer.' },
  { file: 'upload.css', has: 'ul:not(:has(li))', kind: 'early', why: 'A server writes the list, also an empty one.' },
  { file: 'prose.css', has: 'ol:is([start]', kind: 'early', why: 'A server writes it, with markdownToHtml.' },
  { file: 'chat.css', has: 'aria-disabled', kind: 'late', why: 'The script writes it while a reply comes.' },
  {
    file: 'chat.css',
    has: 'ubc-',
    kind: 'early',
    why: 'The app writes these parts, and the browser marks an empty box.',
  },
  { file: 'question.css', has: '[data-explains]', kind: 'early', why: 'A server writes it with the result.' },
  { file: 'record.css', has: '.ubc-error[slot]', kind: 'late', why: 'The script gives it the slot.' },
]

const root = join(import.meta.dirname, '../..')
const sizeOf = (texts: string[]) => (texts.length ? gzipSync(texts.join('\n'), { level: 9 }).length : 0)

/** A selector for the element itself, when it has the focus or not. `:where(*)` is each element, so what stands around it still counts. */
const still = (selector: string) =>
  selector
    .replace(/:not\((?::(?:hover|focus|focus-visible|focus-within|active)[, ]*)+\)/g, '')
    .replace(/:(?:hover|focus-visible|focus-within|focus|active)(?![\w-])/g, ':where(*)')
    .replace(/::[\w-]+(?:\([^)]*\))?/g, ':where(*)')

/** The rules of a stylesheet, each with the conditions around it. Runs in the page. */
const readRules = (css: string) => {
  const found: { selector: string; text: string }[] = []
  const walk = (rules: CSSRuleList, around: string) => {
    for (const rule of rules)
      if (rule instanceof CSSStyleRule) found.push({ selector: rule.selectorText, text: `${around}${rule.cssText}` })
      else if ('cssRules' in rule) {
        const start = rule.cssText.slice(0, rule.cssText.indexOf('{') + 1)
        walk(rule.cssRules as CSSRuleList, rule instanceof CSSLayerBlockRule ? around : `${around}${start} `)
      } else found.push({ selector: '', text: `${around}${rule.cssText}` })
  }
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(css)
  walk(sheet.cssRules, '')
  return found
}

const ways = ['no script', 'the core alone', 'all scripts'] as const
/** Opens a page in one of three ways. The core asks again for an extra that did not load, so a blocked one stays away. */
async function openIn(page: Page, path: string, way: (typeof ways)[number]): Promise<void> {
  const isExtra = (file: string) => Object.values(extras).some((name) => file === `/ui/${name}.js`)
  await page.route('http://ubc.test/**', async (route) => {
    const file = new URL(route.request().url()).pathname
    const isBlocked = way === 'no script' ? file.endsWith('.js') : way === 'the core alone' && isExtra(file)
    return isBlocked ? route.abort() : route.fulfill(await answerFor(file))
  })
  await page.goto(`http://ubc.test/${path}`)
  if (way === 'all scripts') await extrasReady(page)
  await settle(page)
}

/** The numbers of the selectors that find something in the page. */
const findIn = (page: Page, selectors: string[]) =>
  page.evaluate(
    (selectors) => selectors.flatMap((selector, at) => (selector && document.querySelector(selector) ? [at] : [])),
    selectors,
  )

const browser = await chromium.launch()
try {
  const first = await browser.newPage()
  const files = themeFiles.filter(({ tags }) => tags.some((tag) => extras[tag]))
  const rules: Rule[] = []
  for (const { file } of files) {
    const css = smallTheme(readFileSync(join(root, 'src/theme', file), 'utf8'))
    for (const { selector, text } of await first.evaluate(readRules, css))
      rules.push({ file, selector, text, find: still(selector), kind: 'unknown' })
  }
  const all = (await first.evaluate(readRules, readFileSync(join(root, 'dist/theme.css'), 'utf8'))).map(
    ({ text }) => text,
  )
  await first.close()

  const selectors = rules.map(({ find }) => find)
  const visits = globSync('examples/**/*.html', { cwd: root }).flatMap((path) => ways.map((way) => ({ path, way })))
  const seen = { early: new Set<number>(), late: new Set<number>() }
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let next = visits.shift(); next; next = visits.shift()) {
        const page = await browser.newPage({ reducedMotion: 'reduce' })
        await openIn(page, next.path, next.way)
        const found = next.way === 'all scripts' ? seen.late : seen.early
        for (const at of await findIn(page, selectors)) found.add(at)
        // A table in a small space has other attributes, and a menu in it has other rules.
        await page.setViewportSize({ width: 390, height: 844 })
        await settle(page)
        for (const at of await findIn(page, selectors)) found.add(at)
        await page.close()
      }
    }),
  )
  rules.forEach((rule, at) => {
    const decided = read.find(({ file, has }) => file === rule.file && rule.selector.includes(has))
    if (seen.early.has(at) || rule.selector.includes(':not(:defined')) rule.kind = 'early'
    else rule.kind = seen.late.has(at) ? 'late' : (decided?.kind ?? 'unknown')
  })

  const row = (name: string, own: Rule[]) => {
    const of = (kind: Kind) => own.filter((rule) => rule.kind === kind).map(({ text }) => text)
    const cell = (kind: Kind) => `${of(kind).length} rules, ${sizeOf(of(kind))} bytes`
    return `| ${name} | ${cell('early')} | ${cell('late')} | ${cell('unknown')} |`
  }
  console.log('| File | Early | Late | Unknown |\n|---|---|---|---|')
  for (const { file } of files)
    console.log(
      row(
        `\`${file}\``,
        rules.filter((rule) => rule.file === file),
      ),
    )
  console.log(row('All together', rules))
  const late = new Set(rules.filter(({ kind }) => kind === 'late').map(({ text }) => text))
  console.log(
    `\ntheme.css, compressed with its rules one by one: ${sizeOf(all)} bytes. Without the late rules: ${sizeOf(all.filter((text) => !late.has(text)))} bytes.`,
  )
  if (process.argv.includes('--list'))
    for (const kind of ['late', 'unknown'] as const)
      for (const rule of rules.filter((each) => each.kind === kind))
        console.log(`${kind} ${rule.file}: ${rule.text.replace(/\{[^{}]*\}$/, '').replace(/\s+/g, ' ')}`)
} finally {
  await browser.close()
}
