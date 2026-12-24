// What keeps a page safe from a source that a model or a student wrote. It runs on a server and in a browser, and uses neither.
//
// There are two walls. The first is `clean` and `cleanSource`: every word that a person wrote goes through one of them, and then
// through `escape`. The second is `notAllowed`: it reads the finished HTML of a renderer, and `draw` shows the source when it finds
// anything. After any change here, a reviewer who did not write it must try to break it.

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

// ---- Words that people wrote

/** They turn a line round, have no ink but take part in a line (Chromium prints words over other words after U+FFFC), or control something. */
const harmful = /[\0-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufff9-\ufffc\u{1d159}\u{1d173}-\u{1d17a}]/gu
/** Letters that only a machine reads. After a black flag they are the flag of a country. */
const tagLetters = /(\u{1f3f4}[\u{e0030}-\u{e0039}\u{e0061}-\u{e007a}]{3,6}\u{e007f})|[\u{e0000}-\u{e007f}]/gu
const unseen = '\\p{Cf}\\p{Default_Ignorable_Code_Point}\\u2800'
/** Unicode calls the last ones letters, but a browser draws an accent. */
const accent = '\\p{M}\\ufe70\\ufe72\\ufe74\\ufe76\\ufe78\\ufe7a\\ufe7c\\ufe7e'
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
const withoutHarm = (text: unknown) => String(text ?? '').replace(/[\ud800-\udfff]/gu, '\ufffd').replace(/\r\n?/g, '\n')
  .replace(harmful, '').replace(tagLetters, '$1').replace(pile, lowerPile)

/** Spaces, and characters that look like them. */
const blank = '\\s\\u2800\\u3164\\u115f\\u1160\\uffa0'
const isBlank = new RegExp(`[${blank}]`, 'u')
const run = new RegExp(`[${blank}${unseen}]+`, 'gu')
/** Makes each gap shorter. An invisible character with no space beside it joins two letters or two emoji, and stays. */
const shorten = (text: string, short: (gap: string) => string) => text.replace(run, (all) => (isBlank.test(all) ? short(all) : all))

/** Words in one line: a name, or an author's words about a drawing. With `most`, it cuts them, and `…` says so. */
export function clean(text: unknown, most = Infinity): string {
  const words = shorten(withoutHarm(text), () => ' ').trim()
  return words.length > most ? `${words.slice(0, most).replace(/[\ud800-\udbff]$/, '').trim()}…` : words
}

/** A source, with its lines. A gap is at most one empty line high and 40 spaces wide, or the words after it look like another person's. */
export function cleanSource(text: unknown): string {
  return shorten(withoutHarm(text), (gap) => {
    const lines = gap.split('\n')
    return (lines.length > 2 ? '\n\n' : lines.length > 1 ? '\n' : '') + lines.at(-1)!.slice(0, 40)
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
  const all = isInLine ? clean(source) : cleanSource(source)
  const isCut = all.length > limits[kind]
  const start = escape(all.slice(0, limits[kind]).replace(/[\ud800-\udbff]$/, '')) + (isCut ? '…' : '')
  const code = start && ` <code class="ubc-source${isInLine ? '' : ' ubc-alone'}" dir="${kind === 'diagram' ? 'auto' : 'ltr'}">${start}</code>`
  const before = !code ? '' : isCut ? ' Here is how it starts:' : ' Here is what was written:'
  const words = kind === 'formula' && isInLine ? `We could not read this maths${code ? ':' : '.'}`
    : `<strong>We could not ${verbs[kind]}.</strong> ${escape(sentence(reason, line))}${before}`
  return `<span class="ubc-problem"><span lang="en">${words}</span>${code}</span>`
}

// ---- The search for what is not allowed

const list = (names: string) => new Set(names.split(/\s+/))
// No table: a browser moves or drops the parts of a table that is not whole.
const html = list('b bdi br code dd details div dl dt em h3 h4 h5 h6 i li ol p pre small span strong sub summary sup ul')
/** The tags of a drawing, with the exact letters. What can hold HTML, ask for a file, run or move is not here, and must not come in:
 * `foreignObject`, `annotation-xml`, `style`, `script`, `a`, `image`, `use`, `feImage`, `animate` and `set`. */
const svg = list(`circle clipPath defs desc ellipse feDropShadow filter g line linearGradient marker mask path pattern polygon polyline
  radialGradient rect stop svg symbol text title tspan`)
const math = list(`annotation math menclose merror mfrac mi mmultiscripts mn mo mover mpadded mphantom mprescripts mroot mrow ms mspace msqrt
  mstyle msub msubsup msup mtable mtd mtext mtr munder munderover none semantics`)
/** A browser reads a tag inside these as HTML, or as words. So they hold only words. */
const onlyWords = list('annotation title desc')
const namespaces = list('http://www.w3.org/1998/Math/MathML http://www.w3.org/2000/svg')
/** The value is plain words of a person, and a browser never reads it as an address. */
const plainWords = 'aria-label'
const refused = /^(?:on.*|style|href|src.*|action|formaction|data|ping|poster|background|altimg.*|slot|is|part|name|contenteditable|tabindex|popover.*|command.*|autofocus)$/

const tag = /<(\/?)([A-Za-z][\w-]*)((?:\s+[A-Za-z_][\w.:-]*(?:="[^"<]*")?)*)\s*(\/?)>/y
const attribute = /([A-Za-z_][\w.:-]*)(?:="([^"<]*)")?/g

function badValue(value: string): string | undefined {
  // A browser reads `\75` in a value of SVG as a letter, and `&#117;` in every value.
  if (value.includes('\\')) return 'a backslash'
  if (/&(?!(?:amp|lt|gt|quot|#39);)/.test(value)) return 'an unusual code for a character'
  if (/[\0-\x08\x0b-\x1f\x7f]|\/\*/.test(value)) return 'a hidden character or a comment'
  const all = value.replace(/\s+/g, '').toLowerCase()
  if (/(?:https?|ftp|wss?|file|data|blob|javascript|vbscript):|^\/\//.test(all)) return 'an address'
  if (/image-set|image\(|src\(|@import|expression\(/.test(all)) return 'a file'
  if (all.replace(/url\((?:&quot;|&#39;)?#[\w.:-]+(?:&quot;|&#39;)?\)/g, '').includes('url(')) return 'a file in url()'
  return
}

/**
 * What is not allowed in the HTML of a drawing: a list of short descriptions, and an empty list when it is good.
 * It is not a reader of any HTML. It knows the small and strict form that our renderers write, and everything else is a fault. So a
 * browser cannot read the HTML in another way than this function does.
 */
export function notAllowed(text: string): string[] {
  const found = new Set<string>()
  if (text.includes('\0')) found.add('a zero byte')
  const open: string[] = []
  /** The `svg` or `math` that the reader is in, and the number of tags that were open before it. */
  let drawing: { tags: Set<string>; before: number } | undefined
  let at = 0
  while (found.size < 20) {
    const next = text.indexOf('<', at)
    if (text.slice(at, next < 0 ? undefined : next).includes('>')) found.add('a ">" that is not written as "&gt;"')
    if (next < 0) break
    tag.lastIndex = next
    const read = tag.exec(text)
    if (!read) {
      found.add(`something that is not a tag of ours: ${text.slice(next, next + 30)}`)
      break
    }
    const [all, end, name = '', attributes = '', closed] = read
    at = next + all.length
    if (end) {
      if (attributes || closed || open.pop() !== name) found.add(`an end tag in the wrong place: ${name}`)
      if (drawing && open.length <= drawing.before) drawing = undefined
      continue
    }
    if (onlyWords.has(open.at(-1)!)) found.add(`a tag in ${open.at(-1)}`)
    const isRoot = name === 'svg' || name === 'math'
    if (isRoot && drawing) found.add(`${name} in a drawing`)
    else if (isRoot) drawing = { tags: name === 'svg' ? svg : math, before: open.length }
    if (!(drawing?.tags ?? html).has(name)) found.add(`the tag ${name}`)
    if (closed && (!drawing || isRoot) && name !== 'br') found.add(`${name} that closes itself`)
    if (!closed && name !== 'br') open.push(name)
    const seen = new Set<string>()
    for (const [, written = '', value = ''] of attributes.matchAll(attribute)) {
      const each = written.toLowerCase()
      if (seen.has(each)) found.add(`the attribute ${each} twice`)
      seen.add(each)
      if (each === 'xmlns') {
        if (!namespaces.has(value)) found.add('another namespace')
      } else if (each.includes(':') || refused.test(each)) found.add(`the attribute ${each}`)
      else if (each !== plainWords) {
        const what = badValue(value)
        if (what) found.add(`${what} in the attribute ${each}`)
      }
    }
  }
  if (open.length) found.add(`a tag that is not closed: ${open.at(-1)}`)
  return [...found]
}

/** The number of tags in HTML that `notAllowed` accepts. */
export const partsOf = (text: string): number => text.match(/<[A-Za-z]/g)?.length ?? 0
