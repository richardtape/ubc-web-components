#!/usr/bin/env node
// Checks the colours of a theme in a real browser, in light and in dark.
// It applies theme.css, then each stylesheet you name, in order.
// It exits 1 when a pair is too close, and 2 when it cannot check everything.
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'

type Pair = { what: string; front: string; back: string; under?: string; least: number; onBar?: true }

const words = 4.5
const shapes = 3

const page = 'var(--ubc-color-page)'
const surface = 'var(--ubc-color-surface)'
const text = 'var(--ubc-color-text)'
const onAction = 'var(--ubc-color-on-action)'
const controlEdge = 'var(--ubc-control-edge, var(--ubc-color-control))'
const controlBackground = 'var(--ubc-control-background, var(--ubc-color-page))'
const quietText = 'var(--ubc-button-quiet-text, var(--ubc-color-text))'
const choiceEdge = 'var(--ubc-choice-edge, var(--ubc-control-edge, var(--ubc-color-control)))'
const choiceBackground = 'var(--ubc-choice-background, var(--ubc-color-surface))'
const messageBackground = 'var(--ubc-message-background, var(--ubc-color-surface))'
const bar = 'var(--ubc-chart-bar, light-dark(oklch(from var(--ubc-color-action) 0.65 calc(c * 0.85) h), oklch(from var(--ubc-color-action) 0.55 calc(c * 1.5) h)))'
const stripe = 'var(--ubc-table-stripe, var(--ubc-color-surface))'
const firstColumnText = 'var(--ubc-table-first-column-text, var(--ubc-color-text))'
const firstColumn = 'var(--ubc-table-first-column-background, transparent)'
const track = 'var(--ubc-chart-track, var(--ubc-color-page))'

const both = (what: string, front: string, least: number): Pair[] => [
  { what: `${what} on the page`, front, back: page, least },
  { what: `${what} on a surface`, front, back: surface, least },
]

// The fallbacks here are the ones in the list in theme.css. A test keeps them the same.
const pairs: Pair[] = [
  ...both('words', text, words),
  ...both('muted words', 'var(--ubc-color-muted)', words),
  ...both('a link', 'var(--ubc-color-action)', words),
  ...both('good news', 'var(--ubc-color-good)', words),
  ...both('a warning', 'var(--ubc-color-warn)', words),
  ...both('bad news', 'var(--ubc-color-bad)', words),
  ...both('the words of a quiet button', quietText, words),
  ...both('the edge of a control', 'var(--ubc-color-control)', shapes),
  ...both('the edge of an input', controlEdge, shapes),
  ...both('the focus ring', 'var(--ubc-color-focus)', shapes),
  { what: 'words on the action colour', front: onAction, back: 'var(--ubc-color-action)', least: words },
  { what: 'the words of a danger button', front: onAction, back: 'var(--ubc-color-bad)', least: words },
  { what: 'the words of a main button', front: 'var(--ubc-button-text, var(--ubc-color-on-action))', back: 'var(--ubc-button-background, var(--ubc-color-action))', least: words },
  { what: 'words in an input', front: text, back: controlBackground, least: words },
  { what: 'the example words in an input', front: 'var(--ubc-color-muted)', back: controlBackground, least: words },
  { what: 'the edge of an input around its background', front: controlEdge, back: controlBackground, least: shapes },
  { what: 'a chosen radio button in its background', front: 'var(--ubc-color-action)', back: controlBackground, least: shapes },
  { what: 'the edge of an input with an error', front: 'var(--ubc-color-bad)', back: controlBackground, least: shapes },
  { what: 'words in the header', front: 'var(--ubc-header-text, light-dark(var(--ubc-color-page), var(--ubc-color-text)))', back: 'var(--ubc-header-background, light-dark(var(--ubc-color-text), var(--ubc-color-surface)))', least: words },
  { what: 'words in the column', front: 'var(--ubc-side-text, var(--ubc-color-text))', back: 'var(--ubc-side-background, var(--ubc-color-surface))', least: words },
  { what: 'the link to this page in the column', front: 'var(--ubc-side-current-text, var(--ubc-color-page))', back: 'var(--ubc-side-current-background, var(--ubc-color-text))', least: words },
  { what: 'the line at the start of that link', front: 'var(--ubc-side-current-edge, var(--ubc-side-current-background, var(--ubc-color-text)))', back: 'var(--ubc-side-background, var(--ubc-color-surface))', least: shapes },
  { what: 'words in the footer', front: 'var(--ubc-footer-text, var(--ubc-color-muted))', back: 'var(--ubc-footer-background, var(--ubc-color-page))', least: words },
  ...([
    ['words', text, words],
    ['muted words', 'var(--ubc-color-muted)', words],
    ['a link', 'var(--ubc-color-action)', words],
    ['good news', 'var(--ubc-color-good)', words],
    ['a warning', 'var(--ubc-color-warn)', words],
    ['bad news', 'var(--ubc-color-bad)', words],
    ['the words of a quiet button', quietText, words],
    ['the edge of a control', 'var(--ubc-color-control)', shapes],
    ['the edge of an input', controlEdge, shapes],
    ['the focus ring', 'var(--ubc-color-focus)', shapes],
  ] as const).map(([what, front, least]) => ({ what: `${what} in a striped row`, front, back: stripe, least })),
  { what: 'words in the first row of a table and in its corner', front: 'var(--ubc-table-first-row-text, var(--ubc-color-text))', back: 'var(--ubc-table-first-row-background, transparent)', least: words },
  { what: 'words in the first column of a table', front: firstColumnText, back: firstColumn, least: words },
  { what: 'words in the first column of a striped row', front: firstColumnText, back: firstColumn, under: stripe, least: words },
  { what: 'the words of a choice', front: text, back: choiceBackground, least: words },
  { what: 'the edge of a choice on the page', front: choiceEdge, back: page, least: shapes },
  { what: 'the edge of a choice around its background', front: choiceEdge, back: choiceBackground, least: shapes },
  { what: 'the mark "right" on a choice', front: 'var(--ubc-color-good)', back: choiceBackground, least: words },
  { what: 'the mark "partly right" on a choice', front: 'var(--ubc-color-warn)', back: choiceBackground, least: words },
  { what: 'the mark "not right" on a choice', front: 'var(--ubc-color-bad)', back: choiceBackground, least: words },
  { what: 'the edge of a radio button on a choice', front: controlEdge, back: choiceBackground, least: shapes },
  { what: 'the words of the chosen choice', front: 'var(--ubc-choice-chosen-text, var(--ubc-color-on-action))', back: 'var(--ubc-choice-chosen-background, var(--ubc-color-action))', least: words },
  { what: 'the edge of the chosen choice on the page', front: 'var(--ubc-choice-chosen-edge, var(--ubc-color-action))', back: page, least: shapes },
  { what: 'the words of a message', front: text, back: messageBackground, least: words },
  { what: 'a link in a message', front: 'var(--ubc-color-action)', back: messageBackground, least: words },
  { what: 'the shape of a saved message', front: 'var(--ubc-color-good)', back: messageBackground, least: shapes },
  { what: 'a bar on its track', front: bar, back: track, least: shapes },
  { what: 'words on a bar', front: text, back: bar, least: words, onBar: true },
  { what: 'words on the track of a bar', front: text, back: track, least: words, onBar: true },
]

/** Runs in the browser. It returns one line for each problem. */
function problems(pairs: Pair[]): string[] {
  const probe = document.body.appendChild(document.createElement('div'))
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  const name = (value: string) => value.match(/--ubc-[\w-]+/)![0]
  const hex = (color: number[]) => '#' + color.map((part) => part.toString(16).padStart(2, '0')).join('')

  // Paints the colours one over the other, on the page colour, and reads the result. So a transparent colour is right.
  const paint = (...values: string[]) => {
    for (const value of ['var(--ubc-color-page)', ...values]) {
      probe.style.backgroundColor = value
      canvas.fillStyle = getComputedStyle(probe).backgroundColor
      canvas.fillRect(0, 0, 1, 1)
    }
    return [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3)
  }
  const light = (color: number[]) => {
    const [r, g, b] = color.map((part) => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
  }
  const wrong = (value: string) => {
    probe.style.setProperty('--probe', value)
    const real = getComputedStyle(probe).getPropertyValue('--probe').trim()
    return CSS.supports('color', real) ? undefined : real
  }

  // The bar rises from the bottom of a row. The words end where the room below them starts.
  const height = (value: string) => {
    probe.style.cssText = `position: absolute; block-size: ${value}`
    return probe.getBoundingClientRect().height
  }
  document.body.style.cssText = 'position: relative; block-size: 100px; padding: 0'
  const barIsBehindWords = height('var(--ubc-chart-bar-size, 100%)') > height('var(--ubc-chart-bar-room, 0px)')

  const found = new Set<string>()
  for (const { what, front, back, under = 'transparent', least, onBar } of pairs) {
    if (onBar && !barIsBehindWords) continue
    const notColours = [front, back, under].filter((value) => wrong(value) !== undefined)
    for (const value of notColours) found.add(`${name(value)} is "${wrong(value)}", and that is not a colour.`)
    if (notColours.length) continue
    const behind = paint(under, back)
    const over = paint(under, back, front)
    const [a, b] = [light(over), light(behind)]
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    if (ratio < least)
      found.add(`${what}: ${name(front)} ${hex(over)} on ${name(back)}${under === 'transparent' ? '' : ` over ${name(under)}`} ${hex(behind)} is ${(Math.floor(ratio * 100) / 100).toFixed(2)} to 1. It must be at least ${least} to 1.`)
  }
  return [...found]
}

/** Runs in the browser. It returns each `--ubc-` value that the sheets of the app set, and whether it reaches :root now. */
function settings(): { value: string; reaches: boolean }[] {
  const found: { value: string; reaches: boolean }[] = []

  const read = (sheet: CSSStyleSheet) => {
    const file = decodeURIComponent(new URL(sheet.href!).pathname)

    const add = (style: CSSStyleDeclaration, selector: string, applies: boolean, where: string) => {
      const reaches = applies && document.documentElement.matches(selector)
      for (const name of style) if (name.startsWith('--ubc-')) found.push({ value: `${name} in "${where}${selector}" (${file})`, reaches })
    }
    const walk = (rules: CSSRuleList, parent: string, applies: boolean, where: string) => {
      for (const rule of rules) {
        if (rule instanceof CSSStyleRule) {
          const outer = parent ? `:is(${parent})` : ':root'
          const inner = rule.selectorText
          const selector = inner.includes('&') ? inner.replaceAll('&', outer) : parent ? `${outer} :is(${inner})` : inner
          add(rule.style, selector, applies, where)
          walk(rule.cssRules, selector, applies, where)
        } else if (rule instanceof CSSImportRule) {
          if (rule.styleSheet && matchMedia(rule.media.mediaText).matches) read(rule.styleSheet)
          else if (rule.styleSheet) walk(rule.styleSheet.cssRules, '', false, `@import ${rule.media.mediaText} `)
        } else if (rule instanceof CSSMediaRule) {
          walk(rule.cssRules, parent, applies && matchMedia(rule.conditionText).matches, `${where}@media ${rule.conditionText} `)
        } else if (rule instanceof CSSSupportsRule) {
          walk(rule.cssRules, parent, applies && CSS.supports(rule.conditionText), `${where}@supports ${rule.conditionText} `)
        } else if (rule instanceof CSSLayerBlockRule) {
          walk(rule.cssRules, parent, applies, where)
        } else if ('style' in rule && parent) {
          add(rule.style as CSSStyleDeclaration, parent, applies, where) // declarations inside a nested @media
        } else if ('cssRules' in rule) {
          walk(rule.cssRules as CSSRuleList, parent, false, `${where}${rule.cssText.split('{')[0]}`) // such as @container
        }
      }
    }
    walk(sheet.cssRules, '', true, '')
  }

  // The first sheet is theme.css.
  for (const sheet of [...document.styleSheets].slice(1)) read(sheet)
  return found
}

function stop(message: string): never {
  console.error(message)
  process.exit(2)
}

async function openBrowser() {
  const { chromium } = await import('playwright-core').catch(() =>
    stop('check-theme needs playwright-core to open a browser. Run: npm install --save-dev playwright-core'))
  const reasons: string[] = []
  for (const channel of ['chromium', 'chrome', 'msedge']) {
    try {
      return await chromium.launch(channel === 'chromium' ? {} : { channel })
    } catch (error) {
      reasons.push(`  ${channel}: ${(error as Error).message.split('\n')[0]}`)
    }
  }
  return stop(`check-theme could not start a browser.\n${reasons.join('\n')}\nInstall Chrome or Edge, or run: npx playwright-core install chromium`)
}

const sheets = process.argv.slice(2)
for (const sheet of sheets) {
  try {
    readFileSync(sheet)
  } catch (error) {
    stop(`check-theme cannot read the stylesheet ${sheet}: ${(error as Error).message}`)
  }
}

// theme.css is in src/ in the repository, and beside this folder in the package.
const theme = ['../src/theme.css', '../theme.css'].map((path) => fileURLToPath(new URL(path, import.meta.url))).find(existsSync)
if (!theme) stop('check-theme cannot find theme.css.')

// The browser gets each file by URL, so a relative @import works. Nothing comes from the network.
const origin = 'http://check-theme.test'
const links = [theme, ...sheets].map((path) => `<link rel="stylesheet" href="${origin}${pathToFileURL(path).pathname.replaceAll('&', '&amp;')}">`)
const html = `<!doctype html><html lang="en"><head>${links.join('')}</head><body></body></html>`

const browser = await openBrowser()
const failures: string[] = []
const reached = new Map<string, boolean>()
for (const colorScheme of ['light', 'dark'] as const) {
  const tab = await browser.newPage({ colorScheme })
  const missing: string[] = []
  await tab.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.href === `${origin}/`) return route.fulfill({ body: html, contentType: 'text/html; charset=utf-8' })
    const isSheet = route.request().resourceType() === 'stylesheet'
    try {
      if (!isSheet || url.origin !== origin) throw new Error('not a stylesheet on this computer')
      return await route.fulfill({ body: readFileSync(new URL(`file://${url.pathname}`)), contentType: 'text/css; charset=utf-8' })
    } catch {
      if (isSheet) missing.push(url.origin === origin ? decodeURIComponent(url.pathname) : url.href)
      return route.abort()
    }
  })
  await tab.goto(`${origin}/`)
  if (missing.length) stop(`An @import did not load, so nothing was checked:\n  ${missing.join('\n  ')}\ncheck-theme reads files on this computer only. Give @import a path relative to its stylesheet.`)
  for (const { value, reaches } of await tab.evaluate(settings)) reached.set(value, reaches || reached.get(value) === true)
  for (const problem of await tab.evaluate(problems, pairs)) failures.push(`FAIL ${colorScheme}: ${problem}`)
}
await browser.close()

const unchecked = [...reached].filter(([, reaches]) => !reaches).map(([value]) => `NOT CHECKED: ${value}`)
const lines = [...failures, ...unchecked, '']
if (failures.length) lines.push(`${failures.length} to fix.`)
if (unchecked.length)
  lines.push(`${unchecked.length} not checked. These values do not reach :root, and check-theme checks only the values on :root.`,
    'If the selector is a mistake, use :root. If the values are for one part of a page, put them on :root in a separate stylesheet and check that.')
// One write, so that `check-theme | head` does not break the pipe.
console.log(failures.length || unchecked.length ? lines.join('\n') : 'Every pair passes in light and in dark.')
process.exitCode = failures.length ? 1 : unchecked.length ? 2 : 0
