#!/usr/bin/env node
// Checks the colours of a theme in a real browser, in light and in dark.
// It applies theme.css, then each stylesheet you name, in order. It exits 1 when a pair is too close.
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

type Pair = { what: string; front: string; back: string; least: number; onBar?: true }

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
const bar = 'var(--ubc-chart-bar, light-dark(oklch(from var(--ubc-color-action) 0.65 calc(c * 0.85) h), oklch(from var(--ubc-color-action) 0.55 calc(c * 1.5) h)))'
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
  { what: 'words in the header', front: 'var(--ubc-header-text, light-dark(var(--ubc-color-page), var(--ubc-color-text)))', back: 'var(--ubc-header-background, light-dark(var(--ubc-color-text), var(--ubc-color-surface)))', least: words },
  { what: 'the words of a choice', front: text, back: choiceBackground, least: words },
  { what: 'the edge of a choice on the page', front: choiceEdge, back: page, least: shapes },
  { what: 'the edge of a choice around its background', front: choiceEdge, back: choiceBackground, least: shapes },
  { what: 'the words of the chosen choice', front: 'var(--ubc-choice-chosen-text, var(--ubc-color-on-action))', back: 'var(--ubc-choice-chosen-background, var(--ubc-color-action))', least: words },
  { what: 'the edge of the chosen choice on the page', front: 'var(--ubc-choice-chosen-edge, var(--ubc-color-action))', back: page, least: shapes },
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
  for (const { what, front, back, least, onBar } of pairs) {
    if (onBar && !barIsBehindWords) continue
    const notColours = [front, back].filter((value) => wrong(value) !== undefined)
    for (const value of notColours) found.add(`${name(value)} is "${wrong(value)}", and that is not a colour.`)
    if (notColours.length) continue
    const behind = paint(back)
    const over = paint(back, front)
    const [a, b] = [light(over), light(behind)]
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    if (ratio < least)
      found.add(`${what}: ${name(front)} ${hex(over)} on ${name(back)} ${hex(behind)} is ${(Math.floor(ratio * 100) / 100).toFixed(2)} to 1. It must be at least ${least} to 1.`)
  }
  return [...found]
}

function stop(message: string): never {
  console.error(message)
  process.exit(2)
}

async function openBrowser() {
  const { chromium } = await import('playwright-core').catch(() =>
    stop('check-theme needs playwright-core to open a browser. Run: npm install --save-dev playwright-core'))
  for (const channel of [undefined, 'chrome', 'msedge']) {
    const browser = await chromium.launch({ channel }).catch(() => undefined)
    if (browser) return browser
  }
  return stop('check-theme found no browser. Install Chrome or Edge, or run: npx playwright-core install chromium')
}

const sheets = process.argv.slice(2)
for (const sheet of sheets) if (!existsSync(sheet)) stop(`There is no stylesheet at ${sheet}`)

// theme.css is in src/ in the repository, and beside this folder in the package.
const theme = ['../src/theme.css', '../theme.css'].map((path) => fileURLToPath(new URL(path, import.meta.url))).find(existsSync)
if (!theme) stop('check-theme cannot find theme.css.')

const browser = await openBrowser()
const failures: string[] = []
for (const colorScheme of ['light', 'dark'] as const) {
  const tab = await browser.newPage({ colorScheme })
  await tab.setContent('<!doctype html><html lang="en"><body></body></html>')
  for (const path of [theme, ...sheets]) await tab.addStyleTag({ path })
  for (const problem of await tab.evaluate(problems, pairs)) failures.push(`FAIL ${colorScheme}: ${problem}`)
}
await browser.close()

// One write, so that `check-theme | head` does not break the pipe.
console.log(failures.length ? `${failures.join('\n')}\n\n${failures.length} to fix.` : 'Every pair passes in light and in dark.')
process.exitCode = failures.length ? 1 : 0
