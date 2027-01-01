#!/usr/bin/env node
// Checks the colours of a theme in a real browser, in light and in dark.
// It applies theme.css, then each stylesheet you name, in order.
// It exits 1 when a pair is too close, and 2 when it cannot check everything.
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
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
const cardsBackground = 'var(--ubc-cards-background, transparent)'
const messageBackground = 'var(--ubc-message-background, var(--ubc-color-surface))'
const bar =
  'var(--ubc-chart-bar, light-dark(color(from oklch(from var(--ubc-color-action) 0.65 min(c * 0.85, 0.145) h) xyz-d65 calc(x * 0.2723 / y) 0.2723 calc(z * 0.2723 / y)), color(from oklch(from var(--ubc-color-action) 0.55 min(c * 1.5, 0.156) h) xyz-d65 calc(x * 0.164 / y) 0.164 calc(z * 0.164 / y))))'
const stripe = 'var(--ubc-table-stripe, var(--ubc-color-surface))'
const firstColumnText = 'var(--ubc-table-first-column-text, var(--ubc-color-text))'
const firstColumn = 'var(--ubc-table-first-column-background, transparent)'
const track = 'var(--ubc-chart-track, var(--ubc-color-page))'

const both = (what: string, front: string, least: number): Pair[] => [
  { what: `${what} on the page`, front, back: page, least },
  { what: `${what} on a surface`, front, back: surface, least },
]

// The fallbacks here are the ones in theme-values.txt. A test keeps them the same.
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
  {
    what: 'the words of a main button',
    front: 'var(--ubc-button-text, var(--ubc-color-on-action))',
    back: 'var(--ubc-button-background, var(--ubc-color-action))',
    least: words,
  },
  { what: 'words in an input', front: text, back: controlBackground, least: words },
  { what: 'the example words in an input', front: 'var(--ubc-color-muted)', back: controlBackground, least: words },
  { what: 'the edge of an input around its background', front: controlEdge, back: controlBackground, least: shapes },
  {
    what: 'a chosen radio button in its background',
    front: 'var(--ubc-color-action)',
    back: controlBackground,
    least: shapes,
  },
  { what: 'the edge of an input with an error', front: 'var(--ubc-color-bad)', back: controlBackground, least: shapes },
  {
    what: 'words in the header',
    front: 'var(--ubc-header-text, light-dark(var(--ubc-color-page), var(--ubc-color-text)))',
    back: 'var(--ubc-header-background, light-dark(var(--ubc-color-text), var(--ubc-color-surface)))',
    least: words,
  },
  {
    what: 'the words of the app in the header',
    front:
      'var(--ubc-bar-text, var(--ubc-header-background, light-dark(var(--ubc-color-text), var(--ubc-color-surface))))',
    back: 'var(--ubc-bar-background, var(--ubc-header-text, light-dark(var(--ubc-color-page), var(--ubc-color-text))))',
    least: words,
  },
  {
    what: 'words in the column',
    front: 'var(--ubc-side-text, var(--ubc-color-text))',
    back: 'var(--ubc-side-background, var(--ubc-color-surface))',
    least: words,
  },
  {
    what: 'the link to this page in the column',
    front: 'var(--ubc-side-current-text, var(--ubc-color-page))',
    back: 'var(--ubc-side-current-background, var(--ubc-color-text))',
    least: words,
  },
  {
    what: 'the line at the start of that link',
    front: 'var(--ubc-side-current-edge, var(--ubc-side-current-background, var(--ubc-color-text)))',
    back: 'var(--ubc-side-background, var(--ubc-color-surface))',
    least: shapes,
  },
  {
    what: 'words in the footer',
    front: 'var(--ubc-footer-text, var(--ubc-color-muted))',
    back: 'var(--ubc-footer-background, var(--ubc-color-page))',
    least: words,
  },
  ...(
    [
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
    ] as const
  ).map(([what, front, least]) => ({ what: `${what} in a striped row`, front, back: stripe, least })),
  {
    what: 'words in the first row of a table and in its corner',
    front: 'var(--ubc-table-first-row-text, var(--ubc-color-text))',
    back: 'var(--ubc-table-first-row-background, transparent)',
    least: words,
  },
  { what: 'words in the first column of a table', front: firstColumnText, back: firstColumn, least: words },
  {
    what: 'words in the first column of a striped row',
    front: firstColumnText,
    back: firstColumn,
    under: stripe,
    least: words,
  },
  { what: 'the words of a choice', front: text, back: choiceBackground, least: words },
  { what: 'the edge of a choice on the page', front: choiceEdge, back: page, least: shapes },
  { what: 'the edge of a choice around its background', front: choiceEdge, back: choiceBackground, least: shapes },
  { what: 'the mark "right" on a choice', front: 'var(--ubc-color-good)', back: choiceBackground, least: words },
  { what: 'the mark "partly right" on a choice', front: 'var(--ubc-color-warn)', back: choiceBackground, least: words },
  { what: 'the mark "not right" on a choice', front: 'var(--ubc-color-bad)', back: choiceBackground, least: words },
  { what: 'the edge of a radio button on a choice', front: controlEdge, back: choiceBackground, least: shapes },
  {
    what: 'the words of the chosen choice',
    front: 'var(--ubc-choice-chosen-text, var(--ubc-color-on-action))',
    back: 'var(--ubc-choice-chosen-background, var(--ubc-color-action))',
    least: words,
  },
  {
    what: 'the edge of the chosen choice on the page',
    front: 'var(--ubc-choice-chosen-edge, var(--ubc-color-action))',
    back: page,
    least: shapes,
  },
  { what: 'the words of a message', front: text, back: messageBackground, least: words },
  { what: 'a link in a message', front: 'var(--ubc-color-action)', back: messageBackground, least: words },
  { what: 'the shape of a saved message', front: 'var(--ubc-color-good)', back: messageBackground, least: shapes },
  ...(
    [
      ['code', 'var(--ubc-code-background, var(--ubc-color-surface))'],
      ['a callout', 'var(--ubc-callout-background, var(--ubc-color-surface))'],
    ] as const
  ).flatMap(([where, back]) =>
    (
      [
        ['words', text],
        ['muted words', 'var(--ubc-color-muted)'],
        ['a link', 'var(--ubc-color-action)'],
        ['bad news', 'var(--ubc-color-bad)'],
      ] as const
    ).map(([what, front]) => ({ what: `${what} on ${where}`, front, back, least: words })),
  ),
  {
    what: 'the question on a stage',
    front: 'var(--ubc-stage-title-text, var(--ubc-color-text))',
    back: 'var(--ubc-stage-title-background, transparent)',
    least: words,
  },
  {
    what: 'the smaller line below the question',
    front: 'var(--ubc-stage-note-text, var(--ubc-color-muted))',
    back: 'var(--ubc-stage-title-background, transparent)',
    least: words,
  },
  { what: 'the words of a card', front: text, back: cardsBackground, least: words },
  { what: 'a name on a card', front: 'var(--ubc-color-muted)', back: cardsBackground, least: words },
  { what: 'Hide and Show on a card', front: 'var(--ubc-color-action)', back: cardsBackground, least: words },
  { what: 'the focus ring on a card', front: 'var(--ubc-color-focus)', back: cardsBackground, least: shapes },
  { what: 'a bar on its track', front: bar, back: track, least: shapes },
  { what: 'words on a bar', front: text, back: bar, least: words, onBar: true },
  { what: 'words on the track of a bar', front: text, back: track, least: words, onBar: true },
  // A line or a point of a plot is a shape on the page.
  ...(
    [
      ['first', 'var(--ubc-plot-1, var(--ubc-color-action))'],
      ['second', 'var(--ubc-plot-2, light-dark(#d4580a, #e76624))'],
      ['third', 'var(--ubc-plot-3, light-dark(#00a088, #00a888))'],
      ['fourth', 'var(--ubc-plot-4, light-dark(#8a3ffc, #c77dff))'],
    ] as const
  ).map(([which, front]) => ({ what: `the ${which} colour of a plot`, front, back: page, least: shapes })),
]

/** A value to change. `was` is what it holds now, as CSS. `start` is that colour in this scheme, and `shade` is the nearest one of the same hue that passes, when there is one. */
type Fix = { value: string; was: string; start: string; shade?: string }
/** Values that check-theme tries on the page, and their CSS. */
type Given = Record<string, string>

/** Runs in the browser. It returns one line for each pair that fails with the `given` values. With `mustFix`, it also finds a colour for
 * each value that must change. `set` holds the values that the app sets. */
function problems({
  pairs,
  set = [],
  given = {},
  mustFix = false,
}: {
  pairs: Pair[]
  set?: string[]
  given?: Given
  mustFix?: boolean
}): { lines: string[]; fixes: Fix[] } {
  const root = document.documentElement.style
  for (const [value, css] of Object.entries(given)) root.setProperty(value, css, 'important')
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
    const [r, g, b] = color.map((part) =>
      part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4,
    )
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
  }
  // The bar rises from the bottom of a row. The words end where the room below them starts.
  const height = (value: string) => {
    probe.style.cssText = `position: absolute; block-size: ${value}`
    return probe.getBoundingClientRect().height
  }
  document.body.style.cssText = 'position: relative; block-size: 100px; padding: 0'
  const barIsBehindWords = height('var(--ubc-chart-bar-size, 100%)') > height('var(--ubc-chart-bar-room, 0px)')

  const failure = ({ what, front, back, under = 'transparent', least, onBar }: Pair) => {
    if (onBar && !barIsBehindWords) return undefined
    const behind = paint(under, back)
    const over = paint(under, back, front)
    const [a, b] = [light(over), light(behind)]
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    if (ratio >= least) return undefined
    return `${what}: ${name(front)} ${hex(over)} on ${name(back)}${under === 'transparent' ? '' : ` over ${name(under)}`} ${hex(behind)} is ${(Math.floor(ratio * 100) / 100).toFixed(2)} to 1. It must be at least ${least} to 1.`
  }
  const failing = () => pairs.filter((pair) => failure(pair) !== undefined)

  const hopeless = new Set<string>()
  /** The value to change: first one that the app sets for the colour in front, then that colour itself, then the colour behind it.
      When the app sets only the colour behind, that one is first. */
  const toChange = ({ what, front, back }: Pair) => {
    const own = (value: string) =>
      value
        .match(/--ubc-[\w-]+/g)!
        .filter((each) => set.includes(each))
        .map((each) => ({ value: each, was: `var(${each})` }))
    const [inFront, behind, itself] = [own(front), own(back), { value: name(front), was: front }]
    const all = inFront.length ? [...inFront, itself, ...behind] : [...behind, itself]
    return all.find(({ value }) => !hopeless.has(`${value} ${what}`)) ?? all[0]!
  }
  const fixes: Fix[] = []
  /** Tries shades of the same hue, the nearest first, on the real values. So it also sees what follows from this value. */
  const nearest = (value: string, start: string, pair: Pair, before: Pair[]) => {
    probe.style.color = `oklch(from ${start} l c h)`
    const now = Number(getComputedStyle(probe).color.match(/[\d.]+/)![0])
    // A pair that fails only now is all right when another value of the app is the one to change for it, later.
    const isLater = (other: string) => set.includes(other) && !fixes.some((fix) => fix.value === other)
    const canFail = (each: Pair) =>
      toChange(each).value !== value && (before.includes(each) || isLater(toChange(each).value))
    const isWrong = (each: Pair) => !canFail(each) && failure(each) !== undefined
    let last = pair // to measure is slow, and what stops one shade often stops the next one too
    for (let step = 0.004; step < 1; step += 0.004)
      for (const lightness of [now - step, now + step]) {
        if (lightness < 0 || lightness > 1) continue
        const shade = hex(paint(`oklch(from ${start} ${lightness} c h)`))
        root.setProperty(value, shade, 'important')
        if (failure(pair) !== undefined || isWrong(last)) continue
        const wrong = pairs.find(isWrong)
        if (!wrong) return shade
        last = wrong
      }
    if (given[value]) root.setProperty(value, given[value], 'important')
    else root.removeProperty(value)
    return undefined
  }

  const lines = pairs.map(failure).filter((line) => line !== undefined)
  let left = mustFix ? failing() : []
  while (left.length) {
    const open = left.filter((pair) => !fixes.some(({ value }) => value === toChange(pair).value))
    // First a value that the app sets for what is behind, then one for what is in front. The others can follow from these.
    const isOwn = (pair: Pair) => set.includes(toChange(pair).value)
    const next =
      open.find((pair) => isOwn(pair) && pair.back.includes(`${toChange(pair).value})`)) ?? open.find(isOwn) ?? open[0]
    if (!next) break
    const { value, was } = toChange(next)
    const start = hex(paint(was))
    const shade = nearest(value, start, next, left)
    const key = `${value} ${next.what}`
    if (!shade && !hopeless.has(key)) {
      hopeless.add(key)
      continue
    }
    fixes.push({ value, was, start, shade })
    left = failing()
  }
  for (const value of [...Object.keys(given), ...fixes.map(({ value }) => value)]) root.removeProperty(value)
  probe.remove()
  return { lines, fixes }
}

/** Runs in the browser. It returns a colour as the page has it with the `given` values: `#00703c`, or as the browser says it when it is not opaque. */
function holds({ color, given = {} }: { color: string; given?: Given }): string {
  const root = document.documentElement.style
  for (const [value, css] of Object.entries(given)) root.setProperty(value, css, 'important')
  const probe = document.body.appendChild(document.createElement('div'))
  probe.style.color = color
  const { color: real } = getComputedStyle(probe)
  probe.remove()
  for (const value of Object.keys(given)) root.removeProperty(value)
  const canvas = document.createElement('canvas').getContext('2d')!
  canvas.fillStyle = real
  canvas.fillRect(0, 0, 1, 1)
  const [red, green, blue, alpha] = canvas.getImageData(0, 0, 1, 1).data
  return alpha! < 255 ? real : '#' + [red!, green!, blue!].map((part) => part.toString(16).padStart(2, '0')).join('')
}

/** Runs in the browser. */
function contrastOf(colors: [string, string]): number {
  const [a, b] = colors.map((color) => {
    const [red, green, blue] = [1, 3, 5]
      .map((at) => parseInt(color.slice(at, at + 2), 16) / 255)
      .map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4))
    return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue! + 0.05
  }) as [number, number]
  return Math.max(a, b) / Math.min(a, b)
}

/** What a value can hold: each CSS property that takes what theme.css has there, and that as an example. */
type Kind = { properties: string[]; example: string }

/** Runs in the browser, on a page with theme.css alone. */
function kindsOf(defaults: Record<string, string>): Record<string, Kind> {
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  const hex = (color: string) => {
    probe.style.color = color
    canvas.fillStyle = getComputedStyle(probe).color
    canvas.fillRect(0, 0, 1, 1)
    return (
      '#' +
      [...canvas.getImageData(0, 0, 1, 1).data]
        .slice(0, 3)
        .map((part) => part.toString(16).padStart(2, '0'))
        .join('')
    )
  }
  const probe = document.body.appendChild(document.createElement('div'))
  const all = [
    'color',
    'font-family',
    'font-weight',
    'line-height',
    'letter-spacing',
    'font-size',
    'inline-size',
    'max-inline-size',
    'padding',
    'gap',
    'border-width',
    'border-radius',
    'grid-template-columns',
    'justify-content',
    'align-items',
  ]
  return Object.fromEntries(
    Object.entries(defaults).map(([value, css]) => {
      probe.style.setProperty('--probe', css)
      const real = getComputedStyle(probe).getPropertyValue('--probe').trim()
      const properties = all.filter((property) => CSS.supports(property, real))
      return [value, { properties, example: properties.includes('color') ? hex(real) : real }]
    }),
  )
}

/** A value of the app that is a mistake. The line of a colour that is not opaque has no example yet, because that needs light and dark. */
type Mistake = { name: string; line: string; isSeeThrough: boolean }

/** Runs in the browser. It returns each value of the app that is a mistake. */
function mistakes({ set, kinds }: { set: { name: string; css: string }[]; kinds: Record<string, Kind> }): Mistake[] {
  const found = new Map<string, Mistake>()
  const probe = document.body.appendChild(document.createElement('div'))
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  const opacity = (color: string) => {
    probe.style.color = color
    canvas.clearRect(0, 0, 1, 1)
    canvas.fillStyle = getComputedStyle(probe).color
    canvas.fillRect(0, 0, 1, 1)
    return canvas.getImageData(0, 0, 1, 1).data[3]!
  }
  for (const { name } of set) {
    const kind = kinds[name]
    const real = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
    const isColour = kind?.properties.includes('color')
    const example = kind?.example
    const isSeeThrough =
      Boolean(kind && real) && name.startsWith('--ubc-color-') && CSS.supports('color', real) && opacity(real) < 255
    const line = !kind
      ? `There is no value ${name}. The file theme-values.txt, beside theme.css, lists each one.`
      : !real
        ? `${name} is empty. Write a value such as ${example}.`
        : !kind.properties.some((property) => CSS.supports(property, real))
          ? `${name} is "${real}", and that ${isColour ? 'is not a colour. Write a colour' : 'does not work there. Write a value'} such as ${example}.`
          : isSeeThrough
            ? `${name} is "${real}", and a part of what is behind it shows through. It must be opaque`
            : undefined
    if (line) found.set(name, { name, line, isSeeThrough })
  }
  probe.remove()
  // A value that reads another one is wrong because that one is wrong.
  return set
    .filter(
      ({ name, css }) =>
        found.has(name) && !(css.match(/--ubc-[\w-]+/g) ?? []).some((other) => other !== name && found.has(other)),
    )
    .map(({ name }) => found.get(name)!)
}

/** Runs in the browser. It returns a colour that is not opaque as a person sees it: over the page, and the page over the window. It is
 * undefined for a colour that nobody sees. The brand colour is not on the page, and the others are made from it, so it stays the same colour. */
function opaque(name: string): string | undefined {
  const probe = document.body.appendChild(document.createElement('div'))
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  const paint = (color: string) => {
    probe.style.color = color
    canvas.fillStyle = getComputedStyle(probe).color
    canvas.fillRect(0, 0, 1, 1)
    return [...canvas.getImageData(0, 0, 1, 1).data]
  }
  const isSeen = paint(`var(${name})`)[3]! > 0
  const behind = name === '--ubc-color-page' ? ['Canvas'] : ['Canvas', 'var(--ubc-color-page)']
  for (const each of name === '--ubc-color-brand' ? [`rgb(from var(${name}) r g b)`] : [...behind, `var(${name})`])
    paint(each)
  const [red, green, blue] = canvas.getImageData(0, 0, 1, 1).data
  probe.remove()
  return isSeen ? '#' + [red!, green!, blue!].map((part) => part.toString(16).padStart(2, '0')).join('') : undefined
}

/** A value that the app sets. `where` is the rule and the file. */
type Setting = { name: string; css: string; where: string; reaches: boolean }

/** Runs in the browser. It returns each `--ubc-` value that the sheets of the app set, and whether it reaches :root now. */
function settings(): Setting[] {
  const found: Setting[] = []

  const read = (sheet: CSSStyleSheet) => {
    const file = decodeURIComponent(new URL(sheet.href!).pathname)

    const add = (style: CSSStyleDeclaration, selector: string, applies: boolean, where: string) => {
      const reaches = applies && document.documentElement.matches(selector)
      for (const name of style)
        if (name.startsWith('--ubc-'))
          found.push({ name, css: style.getPropertyValue(name), where: `"${where}${selector}" (${file})`, reaches })
    }
    const walk = (rules: CSSRuleList, parent: string, applies: boolean, where: string) => {
      for (const rule of rules) {
        if (rule instanceof CSSStyleRule) {
          const outer = parent ? `:is(${parent})` : ':root'
          const inner = rule.selectorText
          const selector = inner.includes('&')
            ? inner.replaceAll('&', outer)
            : parent
              ? `${outer} :is(${inner})`
              : inner
          add(rule.style, selector, applies, where)
          walk(rule.cssRules, selector, applies, where)
        } else if (rule instanceof CSSImportRule) {
          if (rule.styleSheet && matchMedia(rule.media.mediaText).matches) read(rule.styleSheet)
          else if (rule.styleSheet) walk(rule.styleSheet.cssRules, '', false, `@import ${rule.media.mediaText} `)
        } else if (rule instanceof CSSMediaRule) {
          walk(
            rule.cssRules,
            parent,
            applies && matchMedia(rule.conditionText).matches,
            `${where}@media ${rule.conditionText} `,
          )
        } else if (rule instanceof CSSSupportsRule) {
          walk(
            rule.cssRules,
            parent,
            applies && CSS.supports(rule.conditionText),
            `${where}@supports ${rule.conditionText} `,
          )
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
    stop('check-theme needs playwright-core to open a browser. Run: npm install --save-dev playwright-core'),
  )
  const reasons: string[] = []
  for (const channel of ['chromium', 'chrome', 'msedge']) {
    try {
      return await chromium.launch(channel === 'chromium' ? {} : { channel })
    } catch (error) {
      reasons.push(`  ${channel}: ${(error as Error).message.split('\n')[0]}`)
    }
  }
  return stop(
    `check-theme could not start a browser.\n${reasons.join('\n')}\nInstall Chrome or Edge, or run: npx playwright-core install chromium`,
  )
}

const sheets = process.argv.slice(2)
for (const sheet of sheets) {
  try {
    readFileSync(sheet)
  } catch (error) {
    stop(`check-theme cannot read the stylesheet ${sheet}: ${(error as Error).message}`)
  }
}

// The build makes theme.css: it is in dist/ in the repository, and beside this folder in the package.
const theme = ['../dist/theme.css', '../theme.css']
  .map((path) => fileURLToPath(new URL(path, import.meta.url)))
  .find(existsSync)
if (!theme) stop('check-theme cannot find theme.css. In the repository, run first: npm run build')

// The browser gets each file by URL, so a relative @import works. Nothing comes from the network.
const origin = 'http://check-theme.test'
const pageOf = (paths: string[]) => {
  const links = paths.map(
    (path) => `<link rel="stylesheet" href="${origin}${pathToFileURL(path).pathname.replaceAll('&', '&amp;')}">`,
  )
  return `<!doctype html><html lang="en"><head>${links.join('')}</head><body></body></html>`
}

const browser = await openBrowser()
/** A page with these stylesheets. */
async function openTab(colorScheme: 'light' | 'dark', paths: string[]) {
  const tab = await browser.newPage({ colorScheme })
  if (!(await tab.evaluate(() => CSS.supports('color', 'oklch(from red l c h)'))))
    stop(
      'The browser that check-theme found is too old: it cannot make one colour from another. Use a newer Chrome or Edge, or run: npx playwright-core install chromium',
    )
  const missing: string[] = []
  await tab.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.href === `${origin}/`)
      return route.fulfill({ body: pageOf(paths), contentType: 'text/html; charset=utf-8' })
    const isSheet = route.request().resourceType() === 'stylesheet'
    try {
      if (!isSheet || url.origin !== origin) throw new Error('not a stylesheet on this computer')
      return await route.fulfill({
        body: readFileSync(new URL(`file://${url.pathname}`)),
        contentType: 'text/css; charset=utf-8',
      })
    } catch {
      if (isSheet) missing.push(url.origin === origin ? decodeURIComponent(url.pathname) : url.href)
      return route.abort()
    }
  })
  await tab.goto(`${origin}/`)
  if (missing.length)
    stop(
      `An @import did not load, so nothing was checked:\n  ${missing.join('\n  ')}\ncheck-theme reads files on this computer only. Give @import a path relative to its stylesheet.`,
    )
  return tab
}

/** Each named value and what theme.css has there: the list beside it, then the base values. */
const list = readFileSync(join(dirname(theme), 'theme-values.txt'), 'utf8')
const css = readFileSync(theme, 'utf8')
const defaults = Object.fromEntries([
  ...[...list.matchAll(/^\s*(--ubc-[\w-]+) \| (.+?) \| /gm)].map(([, name, fallback]) => [name!, fallback!]),
  ...[...css.matchAll(/^\s*(--ubc-[\w-]+)\s*:/gm)].map(([, name]) => [name!, `var(${name})`]),
])
const [plain, light, dark] = await Promise.all([
  openTab('light', [theme]),
  openTab('light', [theme, ...sheets]),
  openTab('dark', [theme, ...sheets]),
])
const tabs = { light, dark }
const schemes = ['light', 'dark'] as const
const settingsIn = { light: await light.evaluate(settings), dark: await dark.evaluate(settings) }
const setIn = (scheme: 'light' | 'dark') => [
  ...new Map(
    settingsIn[scheme].filter(({ reaches }) => reaches).map(({ name, css }) => [name, { name, css }]),
  ).values(),
]
const own = new Set(schemes.flatMap((scheme) => setIn(scheme).map(({ name }) => name)))

const failures: string[] = []
const after: string[] = [] // what to do
const kinds = await plain.evaluate(kindsOf, defaults)
const inBothSchemes = (light: string, dark: string) => (light === dark ? light : `light-dark(${light}, ${dark})`)
for (const scheme of schemes)
  for (const { name, line, isSeeThrough } of await tabs[scheme].evaluate(mistakes, { set: setIn(scheme), kinds })) {
    const [inLight, inDark] = isSeeThrough
      ? await Promise.all(schemes.map((each) => tabs[each].evaluate(opaque, name)))
      : []
    const failure = `FAIL: ${line}${isSeeThrough ? `, such as ${inLight && inDark ? inBothSchemes(inLight, inDark) : kinds[name]!.example}.` : ''}`
    if (!failures.includes(failure)) failures.push(failure)
  }

// A mistake makes many pairs wrong. So the pairs are measured only when there is none.
if (!failures.length) {
  const passes = async (given: Given) =>
    (await Promise.all(schemes.map((scheme) => tabs[scheme].evaluate(problems, { pairs, given })))).every(
      ({ lines }) => !lines.length,
    )

  // Each round tries what the rounds before it found, in light and in dark. So the advice is whole only when a round finds nothing.
  const given: Given = {}
  const firstShade: Record<string, string> = {}
  const impossible = new Set<string>()
  let isWhole = false
  for (let round = 0; round < 4 && !isWhole; round++) {
    const fixes = new Map<string, { light?: Fix; dark?: Fix }>()
    isWhole = true
    for (const scheme of schemes) {
      const { lines, fixes: here } = await tabs[scheme].evaluate(problems, {
        pairs,
        set: [...setIn(scheme).map(({ name }) => name), ...Object.keys(given)],
        given,
        mustFix: true,
      })
      if (round === 0) failures.push(...lines.map((line) => `FAIL ${scheme}: ${line}`))
      if (lines.length) isWhole = false
      for (const fix of here) fixes.set(fix.value, { ...fixes.get(fix.value), [scheme]: fix })
    }
    let isNew = false
    for (const [value, both] of fixes) {
      const { was } = (both.light ?? both.dark)!
      firstShade[value] ??= (both.light ?? both.dark)!.start
      const [inLight, inDark] = await Promise.all(
        schemes.map(async (scheme) =>
          both[scheme] ? both[scheme].shade : tabs[scheme].evaluate(holds, { color: was, given }),
        ),
      )
      if (!inLight || !inDark) {
        impossible.add(value)
        continue
      }
      const shades = inBothSchemes(inLight, inDark)
      if (given[value] !== shades) isNew = true
      given[value] = shades
    }
    if (!isNew) break
  }
  const declarations = (values: Given) => Object.entries(values).map(([value, css]) => `  ${value}: ${css};`)
  const causes = Object.keys(given).length
  if (failures.length)
    after.push(
      `${failures.length} ${failures.length === 1 ? 'pair fails' : 'pairs fail'}.${!isWhole ? '' : causes === 1 ? ' One value is the cause.' : ` ${causes} values are the cause.`}`,
    )
  if (Object.keys(given).length)
    after.push(
      '',
      isWhole
        ? 'Change these values. Each colour is the nearest shade of the same hue that passes.'
        : 'Change these values. They help, but they are not enough.',
      ...declarations(given),
    )
  for (const value of impossible)
    if (!isWhole && !given[value])
      after.push(
        `  ${value} has no shade of this hue that passes. Change the colour behind it, or the colour in front of it, too.`,
      )

  const darkWords = (color: string) => light.evaluate(holds, { color: `oklch(from ${color} 0.248 calc(c * 0.46) h)` })
  const header = firstShade['--ubc-header-background']
  if (header && given['--ubc-header-background'] && !own.has('--ubc-header-text')) {
    const { '--ubc-header-background': _, ...others } = given
    const words = { '--ubc-header-text': await darkWords(header) }
    if (await passes({ ...others, ...words }))
      after.push(`Or keep ${header}, and give it dark words:`, ...declarations(words))
  }

  /** The colour that the app gives to links. When it fails, the brand value is a shorter way. */
  const brand = own.has('--ubc-color-action') ? firstShade['--ubc-color-action'] : undefined
  if (brand) {
    const { '--ubc-color-action': _, ...others } = given
    const link = css.match(/--ubc-color-action: ([^;]+);/)![1]! // what theme.css has, as if the app did not set it
    const asBrand = { '--ubc-color-brand': brand }
    if (await passes({ ...others, ...asBrand, '--ubc-color-action': link })) {
      after.push(
        '',
        `Is ${brand} your brand colour? Then remove --ubc-color-action, and set this. We make the shades that pass.`,
        ...declarations(asBrand),
      )
      const inHeader = { '--ubc-header-background': brand, '--ubc-header-text': await darkWords(brand) }
      if (await passes({ ...others, ...asBrand, '--ubc-color-action': link, ...inHeader }))
        after.push(
          'This colour is bright, so it cannot be words or links on a light page. Keep it for a place that holds dark words, such as the header.',
          ...declarations(inHeader),
        )
    }
  }

  // The app sets the brand colour, and links do not have it.
  if (own.has('--ubc-color-brand') && !own.has('--ubc-color-action')) {
    const inBoth = await Promise.all(
      schemes.map((scheme) =>
        Promise.all(
          ['var(--ubc-color-brand)', 'var(--ubc-color-action)', page, surface].map((color) =>
            tabs[scheme].evaluate(holds, { color }),
          ),
        ),
      ),
    )
    for (const [at, scheme] of schemes.entries()) {
      const [real, link, onPage, onSurface] = inBoth[at] as [string, string, string, string]
      if (real === link) continue
      const ratios = await Promise.all(
        [onPage, onSurface].map((back) => light.evaluate(contrastOf, [real, back] as [string, string])),
      )
      const worst = Math.min(...ratios)
      const start = `In ${scheme}, links and buttons use ${link}, not ${real}`
      after.push(
        worst < words
          ? `${start}: on ${ratios[0] === worst ? onPage : onSurface} it is ${(Math.floor(worst * 100) / 100).toFixed(2)} to 1, and words need ${words} to 1.`
          : `${start}. Your colour passes too. To use it, set --ubc-color-action: ${scheme === 'light' ? `light-dark(${real}, ${inBoth[1]![1]})` : `light-dark(${inBoth[0]![1]}, ${real})`};`,
      )
    }
  }
}
await browser.close()

const reached = new Map<string, boolean>()
for (const { name, where, reaches } of schemes.flatMap((scheme) => settingsIn[scheme]))
  reached.set(`${name} in ${where}`, reaches || reached.get(`${name} in ${where}`) === true)
const unchecked = [...reached].filter(([, reaches]) => !reaches).map(([value]) => `NOT CHECKED: ${value}`)
const lines =
  failures.length || unchecked.length ? [...failures, ...unchecked, ''] : ['Every pair passes in light and in dark.']
lines.push(...after)
if (unchecked.length)
  lines.push(
    `${unchecked.length} not checked. These values do not reach :root, and check-theme checks only the values on :root.`,
    'If the selector is a mistake, use :root. If the values are for one part of a page, put them on :root in a separate stylesheet and check that.',
  )
// One write, so that `check-theme | head` does not break the pipe.
console.log(lines.join('\n').trimEnd())
process.exitCode = failures.length ? 1 : unchecked.length ? 2 : 0
