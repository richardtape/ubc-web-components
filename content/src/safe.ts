// What keeps a page safe from a source that a model or a student wrote. It runs on a server and in a browser, and uses neither.
//
// There are two walls. The first is `clean` and `cleanSource`: every word that a person wrote goes through one of them, and then
// through `escape`. The second is `notAllowed`: it reads the finished HTML of a renderer, and `draw` shows the source when it finds
// anything. After any change here, a reviewer who did not write it must try to break it.

import { lettersOverOthers } from './settings.ts'
export { numberOf } from './settings.ts'

export type Kind = 'formula' | 'molecule' | 'diagram'
export const kinds: readonly Kind[] = ['formula', 'molecule', 'diagram']

/** The most characters of a source, looked at before a renderer runs. A page cannot stop a drawing that has begun. */
export const limits: Readonly<Record<Kind, number>> = { formula: 2000, molecule: 300, diagram: 10_000 }
/** The most tags that a drawing can have. A short source can make many, and a browser needs a time for each. */
export const mostParts: Readonly<Record<Kind, number>> = { formula: 5000, molecule: 5000, diagram: 10_000 }
/** The largest width and height of an `svg` in em: a drawing in em grows with the text of the page. 1250em is 20,000 px. Maths has no `svg`. */
export const mostEm: Readonly<Record<Kind, number>> = { formula: 0, molecule: 200, diagram: 1250 }
/** The most characters of a name, and of an author's words about a drawing. */
export const longestName = 200
export const longestWords = 2000

const codes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
/** Words as HTML. It is right for the content of a tag, and for a value between double quotes. */
export const escape = (text: string): string => text.replace(/[&<>"']/g, (each) => codes[each]!)

const marks: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }
/** The opposite of `escape`. It reads each code once, so `&amp;lt;` is the four characters `&lt;`. */
export const unescape = (html: string): string =>
  html.replace(/&(amp|lt|gt|quot|#39);/g, (_, code: string) => marks[code]!)

// ---- Words that people wrote

/** A value as text. Only a text and a number are: any other can throw when it becomes one, or say "[object Object]". */
export const textOf = (value: unknown): string =>
  typeof value === 'string' ? value : typeof value === 'number' && value === value ? String(value) : ''
/** The first characters. It never cuts a character in two. */
const cut = (text: string, most: number) =>
  text.length > most ? text.slice(0, most).replace(/[\ud800-\udbff]$/, '') : text
/** What `clean` can read of a very long text. An expression can throw for millions of characters, and what comes after the limit does not show. */
const room = 500

/** They turn a line round, have no ink but take part in a line (Chromium prints words over other words after U+FFFC), or control something. */
const harmful =
  /[\0-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufff9-\ufffc\u{1d159}\u{1d173}-\u{1d17a}]/gu
/** Letters that only a machine reads. After a black flag they are the flag of a country. */
const tagLetters = /(\u{1f3f4}[\u{e0030}-\u{e0039}\u{e0061}-\u{e007a}]{3,6}\u{e007f})|[\u{e0000}-\u{e007f}]/gu
const unseen = '\\p{Cf}\\p{Default_Ignorable_Code_Point}\\u2800'
/** Unicode calls all but the first ones letters, but a browser draws them with the letter before, and no line can end between them. */
const accent = `\\p{M}${lettersOverOthers}`
/** Accents, and what nobody can see between them. An invisible one, such as the mark that chooses the form of an emoji, does not count. */
const pile = new RegExp(`[${accent}][${accent}${unseen}]*`, 'gu')
const hasInk = new RegExp(`(?![${unseen}])[${accent}]`, 'u')
const mostAccents = 8
function lowerPile(all: string): string {
  let count = 0
  let kept = ''
  for (const each of all) if (!hasInk.test(each) || ++count <= mostAccents) kept += each
  return kept
}
/** The first letters of Korean. Many in a row are one letter for a browser. */
const starts = /([\u1100-\u115f\ua960-\ua97f]{8})[\u1100-\u115f\ua960-\ua97f]+/g
/** The signs that join a letter to the next one, in the languages of India and South-East Asia, and in emoji. */
const joint =
  '\\u094d\\u09cd\\u0a4d\\u0acd\\u0b4d\\u0bcd\\u0c4d\\u0ccd\\u0d4d\\u0dca\\u0f84\\u1039\\u103a\\u17d2\\u1a60\\u1b44\\u1baa\\ua806\\ua8c4\\ua953\\ua9c0\\uabed\\u200d'
/** Ten letters joined to each other. No word has so many, and no line can end between them, so a space comes after. */
const joined = new RegExp(
  `(?:[^\\s\\p{M}${joint}](?:(?![${joint}])[\\p{M}\\u{1f3fb}-\\u{1f3ff}])*[${joint}]+){10}(?=[^\\s${joint}])`,
  'gu',
)
const withoutHarm = (text: string) =>
  text
    .replace(/[\ud800-\udfff]/gu, '\ufffd')
    .replace(/\r\n?/g, '\n')
    .replace(harmful, '')
    .replace(tagLetters, '$1')
    .replace(starts, '$1')
    .replace(pile, lowerPile)
    .replace(joined, '$& ')

/** A character as a code, in the ways that Mermaid reads: `#8238;`, `&#8238`, `&#x202e;`. */
const code = /(?:&#(?:[xX]([\da-fA-F]+)|(\d+));?|#(?:[xX]([\da-fA-F]+)|(\d+));)/g
const canPile = new RegExp(`[${accent}${unseen}\\u1100-\\u115f\\ua960-\\ua97f]`, 'u')
const mostRounds = 50
/** A source for a library that reads codes, without the codes of harmful characters. Taking one out can make another one, or a setting, so
 * it looks again until nothing changes, and it must run before anything reads the source. With codes in codes in codes it gives nothing. */
export function withoutCodes(source: string): string | undefined {
  let own = source
  for (let round = 0; round < mostRounds; round++) {
    const next = withoutHarm(
      own.replace(code, (all, ...parts: (string | undefined)[]) => {
        const [hex, ten, hexToo, tenToo] = parts
        const value = (hex ?? hexToo) ? parseInt((hex ?? hexToo)!, 16) : Number(ten ?? tenToo)
        const letter = value > 0 && value < 0x110000 ? String.fromCodePoint(value) : ''
        // These end a line for some readers.
        if (/[\r\v\f\u2028\u2029]/.test(letter) || (letter && !withoutHarm(letter))) return ''
        return canPile.test(letter) ? letter : all
      }),
    )
    if (next === own) return own
    own = next
  }
  return
}

const harm = 'characters that turn words round, or a pile of accents'

/** Spaces, and characters that look like them. */
const blank = '\\s\\u2800\\u3164\\u115f\\u1160\\uffa0'
const isBlank = new RegExp(`[${blank}]`, 'u')
const run = new RegExp(`[${blank}${unseen}]+`, 'gu')
/** Something that a person can see. */
const hasLetter = new RegExp(`[^${blank}${unseen}]`, 'u')
/** Makes each gap shorter. An invisible character with no space beside it joins two letters or two emoji, and stays. */
const shorten = (text: string, short: (gap: string) => string) =>
  text.replace(run, (all) => (isBlank.test(all) ? short(all) : all))

/** Words in one line: a name, or an author's words about a drawing. With `most`, it cuts them, and `…` says so. */
export function clean(text: unknown, most = Infinity): string {
  const words = shorten(withoutHarm(cut(textOf(text), most * 2 + room)), () => ' ').trim()
  return words.length > most ? `${cut(words, most).trim()}…` : words
}

/** A source, with its lines. A gap is at most one empty line high and 40 spaces wide, or the words after it look like another person's. */
export function cleanSource(text: unknown): string {
  return shorten(withoutHarm(textOf(text)), (gap) => {
    const lines = gap.split('\n')
    return (lines.length > 2 ? '\n\n' : lines.length > 1 ? '\n' : '') + cut(lines.at(-1)!, 40)
  })
    .replace(/^\n+/, '')
    .trimEnd()
}

// ---- The message for a source that we cannot draw

/** The reason as a whole sentence. */
export const sentence = (reason: string, line?: number): string =>
  !reason
    ? line
      ? `Line ${line} has a mistake.`
      : 'It has a mistake.'
    : line
      ? `Line ${line}: ${reason}.`
      : `${reason[0]!.toUpperCase()}${reason.slice(1)}.`

const verbs: Record<Kind, string> = {
  formula: 'read this maths',
  molecule: 'draw this molecule',
  diagram: 'draw this diagram',
}

/**
 * The HTML for a source that we cannot draw: one sentence, the reason, and what was written. `reason` is a sentence in our own words,
 * with no full stop, or empty. Maths can stand in a paragraph, where a `<div>` or a `<pre>` ends the paragraph. So this has only spans.
 */
export function problem(
  kind: Kind,
  source: string,
  reason: string,
  { line, isInLine }: { line?: number | undefined; isInLine?: boolean | undefined } = {},
): string {
  const text = textOf(source)
  const near = cut(text, limits[kind] + room)
  const all = isInLine ? clean(near) : cleanSource(near)
  const isCut = near !== text || all.length > limits[kind]
  const start = escape(cut(all, limits[kind])) + (isCut && all ? '…' : '')
  const code =
    start &&
    ` <code class="ubc-source${isInLine ? '' : ' ubc-alone'}" dir="${kind === 'diagram' ? 'auto' : 'ltr'}">${start}</code>`
  const before = !code ? '' : isCut ? ' Here is how it starts:' : ' Here is what was written:'
  const words =
    kind === 'formula' && isInLine
      ? `We could not read this maths${code ? ':' : '.'}`
      : `<strong>We could not ${verbs[kind]}.</strong> ${escape(sentence(reason, line))}${before}`
  return `<span class="ubc-problem"><span lang="en">${words}</span>${code}</span>`
}

// ---- The search for what is not allowed

const list = (names: string) => new Set(names.split(/\s+/))
const inline = 'b bdi br code em i small span strong sub sup math svg'
const blocks = `${inline} p details ol ul dl`
/** Our own HTML: what each tag can hold. All others hold `inline`. In another place, a browser ends a tag that is still open, and what follows moves. */
const holds: Record<string, Set<string>> = {
  __proto__: null as never,
  '': list(`${blocks} div h3 h4 h5 h6`),
  div: list(`${blocks} div h3 h4 h5 h6`),
  details: list(`${blocks} summary h4 h5 h6`),
  li: list(blocks),
  dd: list(blocks),
  ol: list('li'),
  ul: list('li'),
  dl: list('dt dd'),
}
const inLine = list(inline)
/** Maths can stand in a paragraph, a heading or a label, so it has no more than this around it. */
const aroundMaths = list('span math')
/** The tags of a drawing, with the exact letters. What can hold HTML, ask for a file, run, move, or paint itself many times is not here:
 * `foreignObject`, `annotation-xml`, `style`, `script`, `a`, `image`, `use`, `animate`, `pattern`, `mask` and `filter`. */
const svg = list('circle defs desc ellipse g line marker path polygon polyline rect text title tspan')
const math =
  list(`annotation menclose merror mfrac mi mmultiscripts mn mo mover mpadded mphantom mprescripts mroot mrow ms mspace msqrt mstyle
  msub msubsup msup mtable mtd mtext mtr munder munderover none semantics`)
/** A browser reads a tag inside these as HTML, or as words. */
const onlyWords = list('annotation title desc mi mo mn ms mtext')
/** The attributes that Temml writes for maths. */
const ofMath =
  list(`accent accentunder columnalign depth display displaystyle encoding fence form height largeop linebreak linethickness lspace
  mathbackground mathsize mathvariant maxsize minsize movablelimits notation rowspacing rspace scriptlevel separator stretchy symmetric voffset width`)
/** The place, the size and the paint of a shape. A name of another library, such as `hx-get`, is in none of these lists. */
const ofSvg =
  list(`class cx cy d dominant-baseline dx dy fill fill-opacity fill-rule font-size font-style font-weight height id marker-end marker-mid marker-start
  markerHeight markerUnits markerWidth opacity orient paint-order points preserveAspectRatio r refX refY rx ry stroke stroke-dasharray stroke-linecap
  stroke-linejoin stroke-miterlimit stroke-opacity stroke-width text-anchor text-decoration transform vector-effect viewBox width x x1 x2 y y1 y2`)
/** The `svg` itself is a box of the page: a `transform` there covers the page. */
const ofSvgRoot = list('class fill height preserveAspectRatio viewBox width')
/** Only the renderer of its kind writes these names. So a drawing cannot take the name of a part of ours, which hides or looks like our words. */
const prefixes: Record<Kind, RegExp> = {
  formula: /^(?:ubc-m|tml)-[\w-]+$/,
  molecule: /^ubc-mol-[\w-]+$/,
  diagram: /^ubc-dia-[\w-]+$/,
}
const namespaces: Record<string, string> = {
  math: 'http://www.w3.org/1998/Math/MathML',
  svg: 'http://www.w3.org/2000/svg',
}
const shapes = list('circle ellipse line path polygon polyline rect menclose mfrac mroot msqrt')

// One plain space before a name: a browser reads a no-break space as a letter of the name, and then the quotation marks mean something else.
const tag = /<(\/?)([A-Za-z][A-Za-z0-9]*)((?: [A-Za-z][\w-]*="[^"<]*")*)(\/?)>/y
const attribute = / ([\w-]+)="([^"]*)"/g
/** No quotation mark, colon, semicolon, `&` or `\`. So no value is an address, and none has a hidden form. */
const plainValue = /^[\w#%.,()+/ \n-]*$/
/** The functions of a colour, and of `transform`. Another one can ask for a file. */
const functions = /^(?:(?:var|calc|rgba?|hsla?|light-dark|color-mix|translate|scale|rotate|matrix|skew[XY])\(|[^(])*$/

/** The deepest that tags can stand in each other, and fractions and roots. Safari needs twice the time for each fraction in a fraction:
 * 20 equations took 28 ms with 8, 391 ms with 12, and 6.4 s with 16. Firefox is slow with brackets in brackets: 0.8 s with 38, and 1.8 s
 * with 58 (2026-12-23). */
const deepest = 40
const deepestFraction = 8
/** The longest HTML of a drawing, and the longest value in it. */
export const longest = 1_000_000
const longestValue = 20_000
/** The characters of all markers, times the number of places that draw one. */
const mostMarks = 1_000_000
/** The most dashes of a drawing, from the numbers in its shapes: a circle is about seven times its radius. And the most groups with opacity. */
const mostDashes = 30_000_000
const mostLayers = 200
/** How far maths can go up or down, or back, in em of the words around it. The styles cut what is outside its box, so this and the rules for
 * `mpadded` below only keep a wrong equation from a place where nobody can read it. */
const farthest = 3
const em: Record<string, number> = {
  '': 1,
  em: 1,
  ex: 0.5,
  px: 1 / 16,
  pt: 1 / 12,
  mu: 1 / 18,
  cm: 2.4,
  mm: 0.24,
  in: 6,
  pc: 1,
  bp: 1 / 12,
  '%': 0.01,
  width: 0,
}
const lengths = list('depth height linethickness lspace mathsize maxsize minsize rowspacing rspace voffset width')

type Open = {
  name: string
  /** What is around it, itself too. `size` is the size of its letters. */
  fractions: number
  size: number
  raised: number
  /** Nobody sees what is in it. */
  isHidden: boolean
  /** Its size does not grow with what is in it, so that can stand over the words around it. */
  isFlat: boolean
  narrow: { count: number } | undefined
  isMarker: boolean
  fill: string
  stroke: string
  /** How long its dashes are, with the gaps. 0 is a line without dashes. */
  dash: number
}
const outside: Open = {
  name: '',
  fractions: 0,
  size: 1,
  raised: 0,
  isHidden: false,
  isFlat: false,
  narrow: undefined,
  isMarker: false,
  fill: '',
  stroke: 'none',
  dash: 0,
}

/** The length of dashes and gaps together: 0 for a line without, and NaN for all but plain numbers. */
const dashOf = (value: string) =>
  value === 'none'
    ? 0
    : value.split(/[ ,]+/).reduce((sum, each) => sum + (/^(?:\d+\.?\d*|\.\d+)$/.test(each) ? Number(each) : NaN), 0) ||
      NaN
/** All numbers in a shape, so a line in it is never much longer. */
const reachOf = (values: Map<string, string>) =>
  [...values]
    .filter(([each]) => /^(?:d|points|c?[xy]|[xy][12]|r[xy]?|width|height)$/.test(each))
    .flatMap(([, value]) => value.match(/(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi) ?? [])
    .reduce((sum, each) => sum + Number(each), 0)

/** How long a path is at most, or NaN for a form that our libraries do not write. A curve is never longer than the way over its other points,
 * and an arc never longer than its whole ellipse. */
function lengthOf(d: string): number {
  if (!/^(?:[MLHVQCAZ][\d., -]*)+$/.test(d)) return NaN
  let [sum, x, y, startX, startY] = [0, 0, 0, 0, 0]
  const go = (toX: number, toY: number) => {
    sum += Math.hypot(toX - x, toY - y)
    x = toX
    y = toY
  }
  for (const [, command = '', written = ''] of d.matchAll(/([A-Z])([^A-Z]*)/g)) {
    const all = written.match(/-?(?:\d+\.?\d*|\.\d+)/g)?.map(Number) ?? []
    const step = { M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6, A: 7 }[command] ?? 0
    if (step ? !all.length || all.length % step : all.length) return NaN
    if (command === 'Z') go(startX, startY)
    for (let at = 0; at < all.length; at += step) {
      if (command === 'H') go(all[at]!, y)
      else if (command === 'V') go(x, all[at]!)
      else if (command === 'A') {
        const [toX, toY] = [all[at + 5]!, all[at + 6]!]
        // A browser makes a radius larger when it does not reach the end.
        sum +=
          7 *
          Math.max(
            Math.abs(all[at]!),
            Math.abs(all[at + 1]!),
            Math.abs(all[at]! / (all[at + 1]! || 1)) * Math.hypot(toX - x, toY - y),
            Math.abs(all[at + 1]! / (all[at]! || 1)) * Math.hypot(toX - x, toY - y),
            Math.hypot(toX - x, toY - y),
          )
        x = toX
        y = toY
      } else for (let i = 0; i < step; i += 2) go(all[at + i]!, all[at + i + 1]!)
      if (command === 'M' && at === 0) [startX, startY] = [x, y]
    }
  }
  return sum
}

/** What is wrong with the values of a shape: what is slow to draw, or makes a page very tall. */
function faultOfShape(name: string, values: Map<string, string>, kind?: Kind): string | undefined {
  const of = (each: string) => values.get(each) ?? ''
  for (const [each, value] of values) {
    if (/^(?:fill|stroke|id|class)$/.test(each)) continue
    if (/(?:^|[^.\d])\d{6}|e\+?(?:[5-9]|\d\d)/i.test(value)) return `a very large number in ${each}`
    if (/^(?:dx|dy|x|y)$/.test(each) && /[ ,]/.test(value.trim())) return `a list in ${each}`
  }
  const [, , wide = 1, tall = 1] = values.has('viewBox') ? of('viewBox').trim().split(/[ ,]+/).map(Number) : []
  if (values.has('viewBox') && !(of('viewBox').trim().split(/[ ,]+/).length === 4 && wide > 0 && tall > 0))
    return 'a wrong viewBox'
  if (name !== 'svg') return
  for (const each of ['width', 'height']) {
    if (
      !/^(?:\d+(?:\.\d+)?(?:px|em)?|100%|)$/.test(of(each)) ||
      parseFloat(of(each)) > (of(each).endsWith('em') ? (kind ? mostEm[kind] : 0) : 20_000)
    )
      return `the ${each} of svg`
  }
  // A browser takes the height from the width and the viewBox. In a molecule, 1em is the length of a bond: at most about 100 px, on a projector.
  const em = kind === 'molecule' ? 100 : 16
  if (
    values.has('viewBox') &&
    ((of('width').includes('%') ? 1000 : parseFloat(of('width')) * (of('width').endsWith('em') ? em : 1) || 1000) *
      tall) /
      wide >
      20_000
  )
    return 'a drawing that is too tall'
  return
}

/**
 * Reads the HTML of a drawing. `faults` says what is not allowed in it, and `isEmpty` that nobody would see anything.
 * It is not a reader of any HTML. It knows the small and strict form that our renderers write, and everything else is a fault. So a
 * browser cannot read the HTML in another way than this function does. With `isPiece`, it is what a renderer returned, before `draw` puts
 * its own box, role and names around it.
 */
export function inspect(text: string, kind?: Kind, isPiece = false): { faults: string[]; isEmpty: boolean } {
  if (text.length > longest) return { faults: ['very long HTML'], isEmpty: false }
  const faults = new Set<string>()
  const open: Open[] = [outside]
  /** The `svg` or `math` that the reader is in, and the number of tags that were open before it. */
  let drawing: { tags: Set<string>; attributes: Set<string>; before: number } | undefined
  const isName = (name: string) =>
    isPiece && kind
      ? prefixes[kind].test(name)
      : /^ubc-[\w-]+$/.test(name) || (drawing?.tags === math && /^tml-[\w-]+$/.test(name))
  let isEmpty = true
  let back = 0
  let inMarkers = 0
  let marks = 0
  let dashes = 0
  let layers = 0
  /** What stands directly in `math`. */
  let inMath = 0
  /** All words in a row: accents of one tag stand on the letter in the tag before. */
  let row = ''
  const checkWords = (html: string, isAlone: boolean) => {
    if (/&(?!(?:amp|lt|gt|quot|#39);)/.test(html)) faults.add('an unusual code for a character')
    const words = unescape(html)
    if (isAlone && withoutHarm(words) !== words) faults.add(harm)
    return words
  }
  let at = 0
  while (faults.size < 20) {
    const next = text.indexOf('<', at)
    const between = text.slice(at, next < 0 ? undefined : next)
    const inside = open.at(-1)!
    if (between) {
      if (between.includes('>')) faults.add('a ">" that is not written as "&gt;"')
      if (isPiece && inside.name === 'math') faults.add('words directly in math')
      const isAlone = /^(?:annotation|title|desc)$/.test(inside.name)
      const words = checkWords(between, isAlone)
      if (!isAlone) row += words
      if (!inside.isHidden && hasLetter.test(words)) isEmpty = false
      if (inside.narrow && !inside.isHidden && (inside.narrow.count += words.length) > 40)
        faults.add('long words with no width')
    }
    if (next < 0) break
    tag.lastIndex = next
    const read = tag.exec(text)
    if (!read) {
      faults.add(`something that is not a tag of ours: ${text.slice(next, next + 30)}`)
      break
    }
    const [all, end, name = '', written = '', closed] = read
    at = next + all.length
    if (end) {
      if (written || closed || open.length < 2 || open.pop()!.name !== name)
        faults.add(`an end tag in the wrong place: ${name}`)
      if (drawing && open.length <= drawing.before) drawing = undefined
      continue
    }
    if (onlyWords.has(inside.name)) faults.add(`a tag in ${inside.name}`)
    const isRoot = name === 'svg' || name === 'math'
    if (!(drawing ? drawing.tags : kind === 'formula' ? aroundMaths : (holds[inside.name] ?? inLine)).has(name))
      faults.add(`the tag ${name} in ${inside.name || 'this place'}`)
    if (isRoot && !drawing)
      drawing =
        name === 'svg'
          ? { tags: svg, attributes: ofSvg, before: open.length }
          : { tags: math, attributes: ofMath, before: open.length }
    if (closed && (!drawing || isRoot || onlyWords.has(name))) faults.add(`${name} that closes itself`)

    const values = new Map<string, string>()
    for (const [, each = '', value = ''] of written.matchAll(attribute)) {
      if (values.has(each)) faults.add(`the attribute ${each} twice`)
      values.set(each, value)
      const isOurs =
        !drawing &&
        name !== 'br' &&
        (each === 'lang'
          ? /^[\w-]*$/.test(value)
          : each === 'dir'
            ? /^(?:ltr|auto)$/.test(value)
            : // The number of a box or a message, in the list of a diagram.
              name === 'li' && each === 'value'
              ? /^\d{1,4}$/.test(value)
              : // `draw` can open the list in words. A renderer cannot.
                name === 'details' && each === 'open'
                ? !isPiece && value === ''
                : // `draw` gives a drawing its name. Nothing else has a role or a name for a screen reader.
                  !isPiece &&
                  name === 'div' &&
                  values.get('class') === 'ubc-drawing' &&
                  (each === 'aria-label' || (each === 'role' && value === 'img')))
      if (each === 'aria-label') checkWords(value, true)
      const isKnown = !!(name === 'svg' ? ofSvgRoot : drawing?.attributes)?.has(each)
      const isGood =
        value.length <= longestValue &&
        (each === 'class'
          ? value.split(' ').every(isName)
          : each === 'xmlns'
            ? isRoot && value === namespaces[name]
            : each === 'encoding'
              ? value === 'application/x-tex'
              : each === 'id'
                ? isKnown && isName(value)
                : // With a thickness, a line covers other words.
                  each === 'text-decoration'
                  ? isKnown && /^(?:none|underline|overline|line-through)$/.test(value)
                  : isOurs ||
                    (isKnown && plainValue.test(value) && functions.test(value.replace(/url\(#ubc-[\w-]+\)/g, ''))))
      if (!isGood) faults.add(`the attribute ${each}="${value.slice(0, 40)}"`)
      if (!each.startsWith('marker-')) continue
      // On a group, a marker inside the group would have it too, and so on without an end.
      if (!/^(?:path|line|polyline)$/.test(name) || inside.isMarker) faults.add('a marker in a wrong place')
      marks += each === 'marker-mid' ? 1 + (values.get('d') ?? values.get('points') ?? written).length / 4 : 1
    }

    const isInk =
      /(?:^| )ubc-m-ink(?: |$)/.test(values.get('class') ?? '') || (name === 'mspace' && values.has('mathbackground'))
    const own: Open = { ...inside, name }
    if (/^(?:mfrac|mroot)$/.test(name)) own.fractions++
    if (/^(?:mphantom|annotation|title|desc|defs|marker)$/.test(name)) own.isHidden = true
    if (drawing?.tags === svg) {
      const fault = faultOfShape(name, values, kind)
      if (fault) faults.add(fault)
      if (name === 'marker') {
        if (inside.name !== 'defs' || open.at(-2)!.name !== 'svg') faults.add('a marker in a wrong place')
        own.isMarker = true
      }
      if (own.isMarker) inMarkers += all.length
      if (values.has('stroke-dasharray')) own.dash = dashOf(values.get('stroke-dasharray')!)
      if (own.dash !== 0 && (!(own.dash >= 1) || own.isMarker || name === 'text'))
        faults.add('dashes that are slow to draw')
      if (own.dash && shapes.has(name))
        dashes += ((name === 'path' ? lengthOf(values.get('d') ?? '') : NaN) || 7 * reachOf(values)) / own.dash
      if (name === 'g' && values.has('opacity')) layers++
      // A class can give a shape its paint.
      own.fill = values.get('fill') ?? (values.has('class') ? '' : own.fill)
      own.stroke = values.get('stroke') ?? (values.has('class') ? '' : own.stroke)
      if (
        Number(values.get('opacity') ?? 1) === 0 ||
        (name === 'svg' &&
          (parseFloat(values.get('width') ?? '1') === 0 || parseFloat(values.get('height') ?? '1') === 0))
      )
        own.isHidden = true
      if (shapes.has(name) && !own.isHidden && !(own.fill === 'none' && own.stroke === 'none')) isEmpty = false
    }
    if (drawing?.tags === math) {
      // The styles cut maths at its box and a margin in the size of its letters. So its letters have the size of the words around it, and
      // all of it stands in one box.
      if (/^(?:math|semantics)$/.test(name) && values.has('mathsize')) faults.add('a size on the box of maths')
      if (isPiece && inside.name === 'math' && (name !== 'semantics' || ++inMath > 1))
        faults.add('more than one semantics in math')
      /** A line of a chemical bond stands in a box with no width. A thin one hides nothing. */
      let isThin = values.has('width') && values.has('height')
      for (const [each, value] of values) {
        if (!lengths.has(each)) continue
        const [, count = '', unit = ''] = /^([+-]?(?:\d+\.?\d*|\.\d+))([a-z%]*)$/.exec(value) ?? []
        const size = Number(count) * (em[unit] ?? NaN)
        if (!count || !(Math.abs(size) <= 20) || (unit === 'width' && Math.abs(Number(count)) > 1))
          faults.add(`the size ${each}="${value.slice(0, 40)}"`)
        if (each === 'mathsize') {
          own.size *= size
          if (!/^(?:em|%)$/.test(unit)) faults.add('letters with a fixed size')
        } else if (each === 'voffset') own.raised += Math.abs(size) * own.size
        else if (size < 0) back -= size * own.size
        if (Math.abs(size) * own.size > (each === 'width' ? 1 : 0.1)) isThin = false
        // With a + it is larger than what is in it. Without, nobody knows.
        if (name === 'mspace' && each === 'width' && own.narrow && (own.narrow.count += 2 * size) > 40)
          faults.add('long words with no width')
        if (name !== 'mpadded' || value.startsWith('+')) continue
        if (each === 'height' || each === 'depth') own.isFlat = true
        if (each === 'width' || unit === 'width') own.narrow ??= { count: 0 }
      }
      if (own.raised > farthest || back > farthest) faults.add('maths that moves too far')
      if (own.size > 5) faults.add('maths that is too large')
      if (values.has('mathbackground') && name !== 'mspace') faults.add('a ground behind maths')
      if (!/^[0-3]?$/.test(values.get('scriptlevel') ?? '')) faults.add('a wrong scriptlevel')
      if (!own.isHidden && (((own.isFlat || own.narrow) && isInk && !isThin) || (own.isFlat && name === 'mtable')))
        faults.add('paint in a box with no size')
      if (!own.isHidden && (isInk || shapes.has(name))) isEmpty = false
    }
    if (open.length > deepest || own.fractions > deepestFraction) faults.add('too many tags in each other')
    if (!closed && name !== 'br') open.push(own)
  }
  if (open.length > 1) faults.add(`a tag that is not closed: ${open.at(-1)!.name}`)
  if (withoutHarm(row) !== row) faults.add(harm)
  if (marks * inMarkers > mostMarks) faults.add('markers with too many parts')
  if (dashes > mostDashes || layers > mostLayers) faults.add('a drawing that is slow to draw')
  return { faults: [...faults], isEmpty }
}

/** What is not allowed in the HTML of a drawing: a list of short descriptions, and an empty list when it is good. With "formula", it can stand in a paragraph too. */
export const notAllowed = (text: string, kind?: Kind): string[] => inspect(text, kind).faults

/** The number of tags in HTML that `notAllowed` accepts. */
export const partsOf = (text: string): number => text.match(/<[A-Za-z]/g)?.length ?? 0
