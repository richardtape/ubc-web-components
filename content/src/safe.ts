// What keeps a page safe from a source that a model or a student wrote. It runs on a server and in a browser, and uses neither.
//
// There are two walls. The first is `clean` and `cleanSource`: every word that a person wrote goes through one of them, and then
// through `escape`. The second is `notAllowed`: it reads the finished HTML of a renderer, and `draw` shows the source when it finds
// anything. After any change here, a reviewer who did not write it must try to break it.

export { numberOf } from './settings.ts'

export type Kind = 'formula' | 'molecule' | 'diagram'
export const kinds: readonly Kind[] = ['formula', 'molecule', 'diagram']

/** The most characters of a source, looked at before a renderer runs. A page cannot stop a drawing that has begun. */
export const limits: Readonly<Record<Kind, number>> = { formula: 2000, molecule: 300, diagram: 10_000 }
/** The most tags that a drawing can have. A short source can make many, and a browser needs a time for each. */
export const mostParts: Readonly<Record<Kind, number>> = { formula: 5000, molecule: 5000, diagram: 10_000 }
/** The most characters of a name, and of an author's words about a drawing. */
export const longestName = 200
export const longestWords = 2000

const codes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
/** Words as HTML. It is right for the content of a tag, and for a value between double quotes. */
export const escape = (text: string): string => text.replace(/[&<>"']/g, (each) => codes[each]!)

const marks: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }
/** The opposite of `escape`. It reads each code once, so `&amp;lt;` is the four characters `&lt;`. */
export const unescape = (html: string): string => html.replace(/&(amp|lt|gt|quot|#39);/g, (_, code: string) => marks[code]!)

// ---- Words that people wrote

/** A value as text. Only a text and a number are: any other can throw when it becomes one, or say "[object Object]". */
export const textOf = (value: unknown): string => (typeof value === 'string' ? value : typeof value === 'number' && value === value ? String(value) : '')
/** The first characters. It never cuts a character in two. */
const cut = (text: string, most: number) => (text.length > most ? text.slice(0, most).replace(/[\ud800-\udbff]$/, '') : text)
/** What `clean` can read of a very long text. An expression can throw for millions of characters, and what comes after the limit does not show. */
const room = 500

/** They turn a line round, have no ink but take part in a line (Chromium prints words over other words after U+FFFC), or control something. */
const harmful = /[\0-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufff9-\ufffc\u{1d159}\u{1d173}-\u{1d17a}]/gu
/** Letters that only a machine reads. After a black flag they are the flag of a country. */
const tagLetters = /(\u{1f3f4}[\u{e0030}-\u{e0039}\u{e0061}-\u{e007a}]{3,6}\u{e007f})|[\u{e0000}-\u{e007f}]/gu
const unseen = '\\p{Cf}\\p{Default_Ignorable_Code_Point}\\u2800'
/** Unicode calls all but the first ones letters, but a browser draws them over or under the letter before: Arabic, Thai, Lao and Korean. */
const accent = '\\p{M}\\u0e33\\u0eb3\\u1160-\\u11ff\\ufe70\\ufe72\\ufe74\\ufe76\\ufe78\\ufe7a\\ufe7c\\ufe7e'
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
const withoutHarm = (text: string) => text.replace(/[\ud800-\udfff]/gu, '\ufffd').replace(/\r\n?/g, '\n')
  .replace(harmful, '').replace(tagLetters, '$1').replace(pile, lowerPile)

const harm = 'characters that turn words round, or a pile of accents'

/** Spaces, and characters that look like them. */
const blank = '\\s\\u2800\\u3164\\u115f\\u1160\\uffa0'
const isBlank = new RegExp(`[${blank}]`, 'u')
const run = new RegExp(`[${blank}${unseen}]+`, 'gu')
/** Something that a person can see. */
const hasLetter = new RegExp(`[^${blank}${unseen}]`, 'u')
/** Makes each gap shorter. An invisible character with no space beside it joins two letters or two emoji, and stays. */
const shorten = (text: string, short: (gap: string) => string) => text.replace(run, (all) => (isBlank.test(all) ? short(all) : all))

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
  }).replace(/^\n+/, '').trimEnd()
}

// ---- The message for a source that we cannot draw

/** The reason as a whole sentence. */
export const sentence = (reason: string, line?: number): string =>
  !reason ? 'It has a mistake.' : line ? `Line ${line}: ${reason}.` : `${reason[0]!.toUpperCase()}${reason.slice(1)}.`

const verbs: Record<Kind, string> = { formula: 'read this maths', molecule: 'draw this molecule', diagram: 'draw this diagram' }

/**
 * The HTML for a source that we cannot draw: one sentence, the reason, and what was written. `reason` is a sentence in our own words,
 * with no full stop, or empty. Maths can stand in a paragraph, where a `<div>` or a `<pre>` ends the paragraph. So this has only spans.
 */
export function problem(kind: Kind, source: string, reason: string, { line, isInLine }: { line?: number | undefined; isInLine?: boolean | undefined } = {}): string {
  const text = textOf(source)
  const near = cut(text, limits[kind] + room)
  const all = isInLine ? clean(near) : cleanSource(near)
  const isCut = near !== text || all.length > limits[kind]
  const start = escape(cut(all, limits[kind])) + (isCut && all ? '…' : '')
  const code = start && ` <code class="ubc-source${isInLine ? '' : ' ubc-alone'}" dir="${kind === 'diagram' ? 'auto' : 'ltr'}">${start}</code>`
  const before = !code ? '' : isCut ? ' Here is how it starts:' : ' Here is what was written:'
  const words = kind === 'formula' && isInLine ? `We could not read this maths${code ? ':' : '.'}`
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
  '': list(`${blocks} div h3 h4 h5 h6`), div: list(`${blocks} div h3 h4 h5 h6`), details: list(`${blocks} summary`),
  li: list(blocks), dd: list(blocks), ol: list('li'), ul: list('li'), dl: list('dt dd'),
}
const inLine = list(inline)
/** Maths can stand in a paragraph, a heading or a label, so it has no more than this around it. */
const aroundMaths = list('span math')
/** The tags of a drawing, with the exact letters. What can hold HTML, ask for a file, run, move, or paint itself many times is not here:
 * `foreignObject`, `annotation-xml`, `style`, `script`, `a`, `image`, `use`, `animate`, `pattern`, `mask` and `filter`. */
const svg = list('circle defs desc ellipse g line marker path polygon polyline rect text title tspan')
const math = list(`annotation menclose merror mfrac mi mmultiscripts mn mo mover mpadded mphantom mprescripts mroot mrow ms mspace msqrt mstyle
  msub msubsup msup mtable mtd mtext mtr munder munderover none semantics`)
/** A browser reads a tag inside these as HTML, or as words. */
const onlyWords = list('annotation title desc mi mo mn ms mtext')
/** The attributes that Temml writes for maths. */
const ofMath = list(`accent accentunder columnalign depth display displaystyle encoding fence form height largeop linebreak linethickness lspace
  mathbackground mathsize mathvariant maxsize minsize movablelimits notation rowspacing rspace scriptlevel separator stretchy symmetric voffset width`)
/** The place, the size and the paint of a shape. A name of another library, such as `hx-get`, is in none of these lists. */
const ofSvg = list(`cx cy d dominant-baseline dx dy fill fill-opacity fill-rule font-size font-style font-weight height id marker-end marker-start
  markerHeight markerUnits markerWidth opacity orient points preserveAspectRatio r refX refY rx ry stroke stroke-dasharray stroke-linecap
  stroke-linejoin stroke-opacity stroke-width text-anchor transform viewBox width x x1 x2 y y1 y2`)
const namespaces: Record<string, string> = { math: 'http://www.w3.org/1998/Math/MathML', svg: 'http://www.w3.org/2000/svg' }
const shapes = list('circle ellipse line path polygon polyline rect menclose mfrac mroot msqrt')

// One plain space before a name: a browser reads a no-break space as a letter of the name, and then the quotation marks mean something else.
const tag = /<(\/?)([A-Za-z][A-Za-z0-9]*)((?: [A-Za-z][\w-]*="[^"<]*")*)(\/?)>/y
const attribute = / ([\w-]+)="([^"]*)"/g
/** No quotation mark, colon, semicolon, `&` or `\`. So no value is an address, and none has a hidden form. */
const plainValue = /^[\w#%.,()+/ \n-]*$/
/** The functions of a colour, and of `transform`. Another one can ask for a file. */
const functions = /^(?:(?:var|calc|rgba?|hsla?|light-dark|color-mix|translate|scale|rotate|matrix|skew[XY])\(|[^(])*$/

/** The deepest that tags can stand in each other, and fractions. Safari needs twice the time for each fraction in a fraction: 20 equations
 * took 28 ms with 8, 391 ms with 12, and 6.4 s with 16. Firefox is slow with brackets in brackets: 0.8 s with 38, and 1.8 s with 58 (2026-12-23). */
const deepest = 40
const deepestFraction = 8
/** The most that maths can move up or down, and go back, in em. Or it paints over the words around it. A move in a move is higher, so those
 * count together. Each step back takes the maths after it along, so all of a drawing count together. */
const farthest = 2
const em: Record<string, number> = { em: 1, ex: 0.5, px: 1 / 16, pt: 1 / 12, mu: 1 / 18, cm: 2.4, mm: 0.24, in: 6, pc: 1, bp: 1 / 12 }
const lengths = list('depth height linethickness lspace mathsize maxsize minsize rowspacing rspace voffset width')

type Open = {
  name: string
  /** What is around it, itself too. */
  fractions: number; size: number; raised: number
  /** Nobody sees what is in it. */
  isHidden: boolean
  /** Its height or its width can be less than what is in it, so that can stand over the words around it. `stacked` counts what makes it higher. */
  isFlat: boolean; isNarrow: boolean; stacked: number
  isMarker: boolean
}
const outside: Open = { name: '', fractions: 0, size: 1, raised: 0, isHidden: false, isFlat: false, isNarrow: false, stacked: 0, isMarker: false }

/**
 * Reads the HTML of a drawing. `faults` says what is not allowed in it, and `isEmpty` that nobody would see anything.
 * It is not a reader of any HTML. It knows the small and strict form that our renderers write, and everything else is a fault. So a
 * browser cannot read the HTML in another way than this function does.
 */
export function inspect(text: string, kind?: Kind): { faults: string[]; isEmpty: boolean } {
  const faults = new Set<string>()
  const open: Open[] = [outside]
  /** The `svg` or `math` that the reader is in, and the number of tags that were open before it. */
  let drawing: { tags: Set<string>; attributes: Set<string>; before: number } | undefined
  let isEmpty = true
  let back = 0
  let inNarrow = 0
  let inMarkers = 0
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
      const isAlone = /^(?:annotation|title|desc)$/.test(inside.name)
      const words = checkWords(between, isAlone)
      if (!isAlone) row += words
      if (!inside.isHidden && hasLetter.test(words)) isEmpty = false
      if (inside.isNarrow && (inNarrow += words.length) > 40) faults.add('long words with no width')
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
      if (written || closed || open.length < 2 || open.pop()!.name !== name) faults.add(`an end tag in the wrong place: ${name}`)
      if (drawing && open.length <= drawing.before) drawing = undefined
      continue
    }
    if (onlyWords.has(inside.name)) faults.add(`a tag in ${inside.name}`)
    const isRoot = name === 'svg' || name === 'math'
    if (!(drawing ? drawing.tags : kind === 'formula' ? aroundMaths : holds[inside.name] ?? inLine).has(name)) faults.add(`the tag ${name} in ${inside.name || 'this place'}`)
    if (isRoot && !drawing) drawing = name === 'svg' ? { tags: svg, attributes: ofSvg, before: open.length } : { tags: math, attributes: ofMath, before: open.length }
    if (closed && (!drawing || isRoot || onlyWords.has(name))) faults.add(`${name} that closes itself`)

    const values = new Map<string, string>()
    for (const [, each = '', value = ''] of written.matchAll(attribute)) {
      if (values.has(each)) faults.add(`the attribute ${each} twice`)
      values.set(each, value)
      const isOurs = !drawing && name !== 'br' && (each === 'lang' ? /^[\w-]*$/.test(value) : each === 'dir' ? /^(?:ltr|auto)$/.test(value)
        // `draw` gives a drawing its name. Nothing else has a role or a name for a screen reader.
        : name === 'div' && values.get('class') === 'ubc-drawing' && (each === 'aria-label' || (each === 'role' && value === 'img')))
      if (each === 'aria-label') checkWords(value, true)
      const isGood = each === 'class' ? value.split(' ').every((one) => /^ubc-[\w-]+$/.test(one) || (drawing?.tags === math && /^tml-[\w-]+$/.test(one)))
        : each === 'xmlns' ? isRoot && value === namespaces[name]
        : each === 'encoding' ? value === 'application/x-tex'
        : each === 'id' ? !!drawing?.attributes.has(each) && /^ubc-[\w-]+$/.test(value)
        : isOurs || (!!drawing?.attributes.has(each) && plainValue.test(value) && functions.test(value.replace(/url\(#ubc-[\w-]+\)/g, '')))
      if (!isGood) faults.add(`the attribute ${each}="${value.slice(0, 40)}"`)
      if (inside.isMarker && value.includes('url(')) faults.add('a marker in a marker')
    }

    const isInk = /(?:^| )ubc-m-ink(?: |$)/.test(values.get('class') ?? '') || (name === 'mspace' && values.has('mathbackground'))
    const own: Open = { ...inside, name }
    if (name === 'mfrac') own.fractions++
    if (/^(?:mphantom|annotation|title|desc|defs|marker)$/.test(name)) own.isHidden = true
    if (name === 'marker') own.isMarker = true
    if (inside.isMarker && ++inMarkers > 50) faults.add('markers with too many parts')
    if (name === 'svg') for (const each of ['width', 'height']) if (!/^(?:\d{1,4}(?:\.\d+)?(?:px)?|100%|)$/.test(values.get(each) ?? '')) faults.add(`the ${each} of svg`)
    if (drawing?.tags === math) {
      /** A line of a chemical bond stands in a box with no width. A thin one hides nothing. */
      let isThin = values.has('width') && values.has('height')
      for (const [each, value] of values) {
        if (!lengths.has(each)) continue
        const [, count = '', unit = ''] = /^([+-]?(?:\d+\.?\d*|\.\d+))([a-z%]*)$/.exec(value) ?? []
        const size = Number(count) * (em[unit] ?? 1)
        if (!count || (unit && !(unit in em) && unit !== '%' && !(unit === 'width' && Math.abs(size) <= 1)) || Math.abs(size) > (unit === '%' ? 100 : 20)) faults.add(`the size ${each}="${value.slice(0, 40)}"`)
        if (each === 'voffset') own.raised += Math.abs(size)
        else if (size < 0 && unit !== 'width') back -= size
        if (Math.abs(size) > (each === 'width' ? 1 : 0.1)) isThin = false
        if (each === 'mathsize') own.size *= unit === '%' ? size / 100 : size
        if (name === 'mspace' && each === 'width' && own.isNarrow && (inNarrow += 2 * size) > 40) faults.add('long words with no width')
        if (name !== 'mpadded') continue
        // With a + it is larger than what is in it. Without, it can be smaller.
        if (size < 3 && !value.startsWith('+') && (each === 'height' || each === 'depth')) own.isFlat = true
        if (unit === 'width' || (size < 3 && !value.startsWith('+') && each === 'width')) own.isNarrow = true
      }
      if (own.raised > farthest || back > farthest) faults.add('maths that moves too far')
      if (own.size > 5) faults.add('maths that is too large')
      if (values.has('mathbackground') && name !== 'mspace') faults.add('a ground behind maths')
      if (!/^[0-3]?$/.test(values.get('scriptlevel') ?? '')) faults.add('a wrong scriptlevel')
      if (/^(?:mfrac|m(?:under|over|underover|sub|sup|subsup|multiscripts))$/.test(name) && own.isFlat) own.stacked++
      if (!own.isHidden && (((own.isFlat || own.isNarrow) && isInk && !isThin) || (own.isFlat && (name === 'mtable' || own.stacked > 4)))) faults.add('paint in a box with no size')
    }
    if (!own.isHidden && (isInk || shapes.has(name))) isEmpty = false
    if (open.length > deepest || own.fractions > deepestFraction) faults.add('too many tags in each other')
    if (!closed && name !== 'br') open.push(own)
  }
  if (open.length > 1) faults.add(`a tag that is not closed: ${open.at(-1)!.name}`)
  if (withoutHarm(row) !== row) faults.add(harm)
  return { faults: [...faults], isEmpty }
}

/** What is not allowed in the HTML of a drawing: a list of short descriptions, and an empty list when it is good. With "formula", it can stand in a paragraph too. */
export const notAllowed = (text: string, kind?: Kind): string[] => inspect(text, kind).faults

/** The number of tags in HTML that `notAllowed` accepts. */
export const partsOf = (text: string): number => text.match(/<[A-Za-z]/g)?.length ?? 0
