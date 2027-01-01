// What must never come out of the Markdown reader. It is written from the rules on paper, and never from src/markdown.ts or src/markdown/, so a mistake in
// the reader is not a mistake here too. It uses no DOM and nothing of Node: the server's HTML and the nodes of a page are both checked by it.
import type { ProseOptions } from '../../src/types.ts'

/** A tag with its attributes and what is in it. Text is a string. */
export type Tree = { tag: string; attrs: Record<string, string>; kids: (Tree | string)[] }
export type Options = Omit<ProseOptions, 'heading' | 'from'> & { heading?: unknown; from?: unknown }
/** An app can give anything. What is not a list is one with nothing in it. */
export const listOf = <T>(value: T[] | undefined): T[] => (Array.isArray(value) ? value : [])
/** `kind` stays the same while a text is made shorter, so a short text shows the fault that the long one had. */
export type Fault = { kind: string; what: string }

/** Each limit of the reader, once, and the only place for it in this tool. The texts are made from the same numbers. `letters` is for a text and its sources together. */
export const limits = {
  letters: 50_000,
  parts: 5000,
  signs: 4000,
  /** A row of any characters with no place to break. Rows of one writing only can be longer, and so can a plain formula. */
  row: 64,
  phrases: 200,
  noSpaces: 1000,
  formula: 1000,
  time: 1500,
  timeOther: 3000,
  /** What each thing costs of the parts. A sign and a Chinese or Japanese letter cost it once in each style. */
  price: { mark: 8, broken: 3, sign: 0.5, quick: 0.125 },
  title: 300,
  by: 200,
  page: 40,
  quote: 500,
  places: 200,
}
class Broken extends Error {
  kind: string
  constructor(kind: string, what: string) {
    super(what)
    this.kind = kind
  }
}
const stop = (kind: string, what: string): never => {
  throw new Broken(kind, what)
}
const show = (value: unknown) => (JSON.stringify(value) ?? String(value)).slice(0, 300)

/** Runs one check. A fault comes back as a value. */
export function faultOf(run: () => void): Fault | null {
  try {
    run()
    return null
  } catch (error) {
    if (error instanceof Broken) return { kind: error.kind, what: error.message }
    return {
      kind: 'error',
      what: String((error as Error)?.stack ?? error)
        .replace(/data:[^\s:)]+/g, 'node.js')
        .slice(0, 600),
    }
  }
}

/** What nobody can see. U+2800 is a letter of braille with no dots, U+1D159 is a note with no head, U+13441 and U+13442 are blank, and U+FFFC stands for a thing that is not there. */
const hidden =
  /[\p{Cc}\p{Cf}\p{Co}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u2800\ufffc\u{1d159}\u{13441}\u{13442}]/u
/** Marks that stand on a letter, and those that Unicode calls letters but a browser draws like marks. */
const accent = String.raw`\p{M}\ufe70\ufe72\ufe74\ufe76\ufe78\ufe7a\ufe7c\ufe7e\u0e33\u0eb3`
const everyAccent = new RegExp(`[${accent}]`, 'gu')
const everyHidden = new RegExp(hidden, 'gu')
const has = (part: Tree | string, tag: string): boolean =>
  typeof part !== 'string' && (part.tag === tag || part.kids.some((kid) => has(kid, tag)))
export const wordsIn = (part: Tree | string): string =>
  typeof part === 'string' ? part : part.kids.map(wordsIn).join('')

// ---- An address ----

const base = 'https://site.invalid'
const notInAddress =
  /[\s\\"<>^{|}[\]`\p{Cc}\p{Cf}\p{Co}\p{Default_Ignorable_Code_Point}\u2800\ufffc\u{1d159}\u{13441}\u{13442}]/u

/** Rules 1 to 4: what `new URL` makes of an address as it was written, or null when it must not be a link. */
export function readAddress(written: string, longest = 2000): URL | null {
  if (written.length > longest || notInAddress.test(written)) return null
  const site = /^https?:\/\/[A-Za-z0-9.:-]+(?=[/?#]|$)/i.exec(written)
  if (!site && !/^\/(?!\/)/.test(written)) return null
  const path = written.slice(site?.[0].length ?? 0).replace(/[?#].*$/s, '')
  if (path.includes('//') || /%(?:2e|2f|25|5c|7f|[01][0-9a-f])/i.test(path)) return null
  if (path.split('/').some((step) => /^\.\.?(?![A-Za-z0-9_])/.test(step))) return null
  try {
    const url = new URL(written, base)
    return url.username || url.password || !/^https?:$/.test(url.protocol) ? null : url
  } catch {
    return null
  }
}
/** The `href` for an address: a page of this site has no site in it. */
const hrefOf = (written: string, url: URL) =>
  written.startsWith('/') ? url.pathname + url.search + url.hash : url.href

/** Rules 5 and 6. */
function isListed(href: string, url: URL, links: string[]) {
  return links.some((listed) => {
    if (typeof listed !== 'string') return false
    const from = /[?#]/.test(listed) ? null : readAddress(listed)
    if (!from || listed.startsWith('/') !== href.startsWith('/') || from.origin !== url.origin) return false
    return url.pathname === from.pathname || url.pathname.startsWith(from.pathname.replace(/\/?$/, '/'))
  })
}

/** Whether the text holds this address, written in a way that rules 1 to 4 allow. `/a/../b` comes out as `/b`, and only this sees it. */
function isWritten(href: string, text: string) {
  for (const { index } of text.matchAll(/(?<![\p{L}\p{N}/.:%@&=?#+\\-])(?:https?:\/\/|\/)/giu)) {
    const rest = text.slice(index, index + 2001)
    const run = rest.slice(0, notInAddress.exec(rest)?.index)
    const fits = (length: number) => {
      const written = run.slice(0, length)
      const url = readAddress(written)
      // It is whole: a link to the start of an address leads to another page than the text says.
      return (
        url != null &&
        hrefOf(written, url) === href &&
        !/^[=&?#]*[a-z\d/%]/i.test(text.slice(index + written.length, index + written.length + 9))
      )
    }
    // 2130706433 is 127.0.0.1, `:443` goes, and a `/` can come. So a long address can be a little longer or shorter than it was written.
    // And one letter outside of plain ones is up to twelve in the address.
    const letters = href.replace(/(?:%[89a-f][\da-f])+/gi, (codes) => {
      try {
        return decodeURIComponent(codes)
      } catch {
        return codes
      }
    }).length
    for (const size of new Set([href.length, letters]))
      for (let more = 0; more <= 12; more++) if (fits(size + more) || fits(size - more)) return true
    if (run.slice(0, 5).toLowerCase() !== href.slice(0, 5).toLowerCase() && !href.startsWith('/')) continue
    for (let length = Math.min(run.length, 400); length > 0; length--) if (fits(length)) return true
  }
  return false
}

const files = new Set('pdf doc docx ppt pptx xls xlsx csv txt htm html js json ipynb'.split(' '))
const isName = (name: string) => {
  const end = name.split('.').at(-1)!.toLowerCase()
  return /^(?:[\p{L}\p{M}]{2,}|xn--.+)$/u.test(end) && !files.has(end)
}
/** Rule 7, first half: the words are the address itself, or its start with the whole site. */
function isOwnAddress(words: string, href: string) {
  // A name can be in capitals. A path cannot, because it is then another page.
  const lower = (address: string) => address.replace(/^(?:https?:\/\/)?[^/?#]*/i, (site) => site.toLowerCase())
  const reads = [words]
  if (words.startsWith('/')) {
    const page = readAddress(words)
    if (page) reads.push(hrefOf(words, page))
  }
  // `ubc.test:/a` and `ubc.test/a` are one address, and the link has the second.
  else
    for (const whole of [words, `${href.split(':')[0]}://${words}`])
      try {
        reads.push(new URL(whole).href)
      } catch {
        /* It is no address. */
      }
  const real = lower(href)
  const site = /^https?:\/\/[^/?#]*/.exec(real)?.[0] ?? ''
  return [
    [real, site],
    [real.replace(/^https?:\/\//, ''), site.replace(/^https?:\/\//, '')],
  ].some(([whole, least]) =>
    reads.some((read) => {
      const start = lower(read)
      return (
        start !== '' &&
        whole!.startsWith(start) &&
        start.length >= least!.length &&
        (/[/?#]$/.test(start) || /^(?:[/?#]|$)/.test(whole!.slice(start.length)))
      )
    }),
  )
}
/** Words as they look: no accents, no hidden letters, and each letter that looks like a dot is one. A very thin space does not part two words. */
const asSeen = (words: string) =>
  words
    .replaceAll('\u200a', '')
    .normalize('NFKD')
    .replace(everyHidden, '')
    .replace(everyAccent, '')
    .replace(/[ꓸ꘎܁܂\u{10a50}]|(?<=[A-Za-z])。(?=[A-Za-z])/gu, '.')
/** Rule 7, second half. */
const showsAddress = (seen: string) =>
  /:\/\/|www\.|\p{L}:\p{Nd}|^[("'“‘«[<*_~]*\/[\p{L}\p{N}]/iu.test(seen) ||
  /(?<!\d)\d{1,3}(?:\.\d{1,3}){3}(?!\d)/.test(seen) ||
  (seen.match(/(?<![\p{L}\p{N}_-])[\p{L}\p{N}_-]+(?:\.[\p{L}\p{N}_-]+)+/gu) ?? []).some(isName)
/** Rule 7. A link that says that its words are its own address must be right. All other words must not show an address. */
function checkWords(link: Tree, href: string) {
  const words = wordsIn(link)
  if (link.attrs.dir) {
    if (!/^[!-~]+$/.test(words.trim()) || !isOwnAddress(words.trim(), href))
      stop('words', `${show(words)} is not the address ${show(href)}, and its direction says that it is`)
    return
  }
  const clean = asSeen(words).trim()
  // A sign that takes a place of its own has ink, also when Unicode calls it a mark.
  // And ´ alone is seen, but NFKD makes it a space and an accent.
  if (!clean && !words.replace(everyHidden, '').replace(everyAccent, '').trim() && !/\p{Mc}/u.test(words))
    stop('words', `nobody can see the words ${show(words)} of the link to ${show(href)}`)
  if (has(link, 'ubc-formula')) stop('words', `there is maths in the words of the link to ${show(href)}`)
  if (showsAddress(clean)) stop('words', `the words ${show(words)} show another address than ${show(href)}`)
}

// ---- The list of what can come out ----

const none = {}
const dir = { dir: /^(?:ltr|rtl)$/ }
const lang = { lang: /^en$/ }
// The first is the key of an app, and the second is the key that ubc-prose makes.
const key = String.raw`(?:[\w-]{1,64}|prose\.[1-9]\d*)`
const nth = '(?:, (?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth))?'
const isRel = /^noopener noreferrer nofollow$/
type Rule = Record<string, RegExp>
/** The attributes that each tag can have. Where a tag has more than one form, each form is whole: no attribute of one goes with another. */
const forms: Record<string, Rule[]> = {
  ...Object.fromEntries(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map((tag) => [tag, [none, dir, lang]])),
  p: [none, dir, lang, { class: /^ubc-trust$/, ...lang }],
  ul: [none, dir],
  blockquote: [none, dir],
  ol: [none, dir, { start: /^(?:0|[1-9]\d{0,2})$/ }, { ...dir, start: /^(?:0|[1-9]\d{0,2})$/ }],
  li: [
    none,
    { value: /^(?:0|[1-9]\d{0,2})$/ },
    { 'data-source': /^[\w.-]{1,64}$/ },
    { id: new RegExp(`^source-${key}-[1-9]\\d*$`), 'data-source': /^[\w.-]{1,64}$/ },
  ],
  ...Object.fromEntries('br wbr hr strong em del code table thead tbody tr td'.split(' ').map((tag) => [tag, [none]])),
  th: [{ scope: /^col$/ }],
  pre: [none, { 'data-language': /^[\w+#.-]{1,40}$/ }],
  span: [lang],
  bdi: [dir],
  small: [{ dir: /^ltr$/ }],
  div: [
    ...[none, dir].map((more) => ({
      ...more,
      class: /^table-scroll ubc-simple$/,
      role: /^region$/,
      tabindex: /^0$/,
      'aria-label': /^Table$/,
    })),
    { class: /^ubc-place$/, 'data-place': /^[1-9]\d{0,2}$/ },
  ],
  a: [
    ...[none, { dir: /^ltr$/ }].flatMap((more): Rule[] => [
      { href: /^/, rel: isRel, ...more },
      { href: /^/, rel: isRel, target: /^_blank$/, ...more },
    ]),
    { id: new RegExp(`^cite-${key}-[1-9]\\d*$`), href: new RegExp(`^#source-${key}-[1-9]\\d*$`) },
    {
      href: new RegExp(`^#cite-${key}-[1-9]\\d*$`),
      'aria-label': new RegExp(`^Back to mark [1-9]\\d*${nth}$`),
      ...lang,
    },
  ],
  'ubc-cite': [{ source: /^[\w.-]{1,64}$/ }, { source: /^[\w.-]{1,64}$/, place: /^[1-9]\d{0,2}$/ }],
  'ubc-formula': [none, { block: /^$/ }],
  'ubc-diagram': [none, { name: /^/ }],
  'ubc-molecule': [none, { name: /^/ }],
  section: [{ class: /^ubc-notes$/, 'aria-label': /^About this text, from this app$/ }],
}
/** What can be in a tag, where HTML or the list says so. */
const inside: Record<string, string> = {
  pre: 'code',
  table: 'thead tbody',
  thead: 'tr',
  tbody: 'tr',
  tr: 'th td',
  ul: 'li',
  ol: 'li',
  'div table-scroll ubc-simple': 'table',
  'div ubc-place': 'p blockquote',
  section: 'h1 h2 h3 h4 h5 h6 ol p',
  code: 'wbr br',
  wbr: '',
  'ubc-formula': '',
  'ubc-diagram': '',
  'ubc-molecule': '',
  br: '',
  hr: '',
  'ubc-cite': 'a',
  span: '',
  small: 'wbr br',
}
/** Hidden characters between two accents do not make them two piles. A tab and a new line are spaces that a person sees. */
const everyFormat = /(?!\p{M})[\p{Cf}\p{Default_Ignorable_Code_Point}\u2800\ufffc\u{1d159}\u{13441}\u{13442}]/gu
// One line of text as the eye reads it, with one sign of our own for each thing that is not a letter.
const [aBreak, aSoft, aThing, aCode, aLink, aLinkEnd, aMaths, ourWords] = [
  '\ue000',
  '\ue001',
  '\ue002',
  '\ue003',
  '\ue004',
  '\ue005',
  '\ue006',
  '\ue007',
]
/** Our own signs are private letters. Nobody sees those of a text, so each becomes another letter that nobody sees. */
const withoutOurs = (words: string) => words.replace(/\p{Co}/gu, '\u2060')
type Line = { text: string; links: { node: Tree; from: number; to: number; hasSite: boolean }[] }
function lineOf(kids: (Tree | string)[], line: Line = { text: '', links: [] }): Line {
  for (const [at, kid] of kids.entries()) {
    if (typeof kid === 'string') line.text += withoutOurs(kid)
    else if (kid.tag === 'br') line.text += aBreak
    else if (kid.tag === 'wbr') line.text += aSoft
    else if (kid.tag === 'code') {
      line.text += aCode
      lineOf(kid.kids, line)
      line.text += aCode
    } else if (kid.tag === 'ubc-formula') {
      // One with a box stands on a line of its own.
      const end = kid.attrs.block == null ? '' : '\n'
      line.text += end + aMaths + withoutOurs(wordsIn(kid)) + aMaths + end
    } else if (/^ubc-/.test(kid.tag)) line.text += aThing
    else if (kid.tag === 'small') {
      // Our own words after a link, or the address of one that is none. No run goes through them.
      line.text += ourWords
      lineOf(kid.kids, line)
      line.text += ourWords
    } else if (block.test(kid.tag))
      break // The first words of an item. What is after them is a block with lines of its own.
    else if (kid.tag === 'a' && kid.attrs.rel) {
      const from = line.text.length
      line.text += aLink
      lineOf(kid.kids, line)
      line.text += aLinkEnd
      line.links.push({ node: kid, from, to: line.text.length, hasSite: afterLink(kids, at) != null })
    } else lineOf(kid.kids, line)
  }
  return line
}
/** The neighbours of a part, in the order of `step`. A <wbr> shows nothing, so it does not count. */
function beside(kids: (Tree | string)[], at: number, step: 1 | -1, most: number) {
  const found: (Tree | string)[] = []
  for (let i = at + step; i >= 0 && i < kids.length && found.length < most; i += step)
    if (typeof kids[i] === 'string' || (kids[i] as Tree).tag !== 'wbr') found.push(kids[i]!)
  return found
}
/** Our words after a link, in a <small>, which no text can make: the site or the address in brackets. */
function afterLink(kids: (Tree | string)[], at: number): string | null {
  const [gap, next] = beside(kids, at, 1, 2)
  // Where four spaces stand already, the one before our words can be left out.
  const ours = gap === ' ' ? next : gap
  return typeof ours === 'object' && ours.tag === 'small' ? wordsIn(ours) : null
}
/** The letters, digits, dots, colons, slashes and lines that maths draws. The commands and the other signs of LaTeX are no letters of an address. */
const drawnBy = (latex: string) =>
  latex
    .normalize('NFKD')
    .replace(/\\ldotp(?![a-z])/gi, '.')
    .replace(/\\colon(?![a-z])/gi, ':')
    .replace(/\\(?:[a-z]+|[^])/gi, '')
    .replace(/[^\p{L}\p{N}.:/。-]/gu, '')
/**
 * How a person can read a run with maths in it. Maths stands apart a little, so its ends can look like a letter or like nothing. A Chinese
 * full stop between two formulas ends a sentence.
 */
const readsOf = (run: string) =>
  ['ж', ''].map((end) =>
    run
      .replace(/(?<=\ue006)。(?=\ue006)/g, ' ')
      .replace(/\ue006([^\ue006]*)\ue006/g, (_, latex: string) => end + drawnBy(latex) + end),
  )
/** The run of words around a link, from space to space: what stands before it, after it, and whether it goes on to the end of the line. */
function runAround({ text }: Line, { from, to }: Line['links'][number]) {
  // A very thin space does not end a run, so `a` and `/b` with one between them read as `a/b` (Low, written down).
  const clean = (words: string) =>
    words
      .replace(/[\u2004-\u200a\u202f\u205f]/g, '')
      .replace(everyFormat, '')
      .replace(/[\ue001\ue003]/g, '')
  // The words of another link can have spaces in them. They are in the run too, so its marks go last. It goes back letter by letter, because
  // a regular expression would start again at each letter.
  const all = clean(text.slice(Math.max(0, from - 1000), from))
  let start = all.length
  for (let isInLink = false; start > 0; start--) {
    const letter = all[start - 1]!
    if (letter === aLinkEnd) isInLink = true
    else if (letter === aLink) isInLink = false
    else if (!isInLink && /[\s\ue000\ue002\ue007]/.test(letter)) break
  }
  // The run began before these 1,000 letters, so what stands first here is not its start.
  const before = (start === 0 && from > 1000 ? ')' : '') + all.slice(start)
  const rest = clean(text.slice(to, to + 1000))
  const after = /^(?:\ue004[^\ue004\ue005]*\ue005|[^\s\ue000\ue002\ue004\ue007])*/u.exec(rest)![0]
  return { before, after, isOpen: after.length === rest.length, hasLink: /[\ue004\ue005]/.test(before + after) }
}
const blank = String.raw`[\s\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}\u2800\ufffc\u{1d159}\u{13441}\u{13442}]`
const everyBlank = new RegExp(`${blank}+`, 'gu')
/** More than four in a row. One space that a person sees can come after four that nobody sees. */
const longGap = {
  test: (words: string) =>
    (words.match(everyBlank) ?? []).some(
      (gap) => [...gap].length > 5 || ([...gap].length === 5 && gap.replace(/\S/gu, '').length !== 1),
    ),
}
/** A space that a person sees can carry an accent. */
const accentAfterThing = new RegExp(`\ue002(?:(?!\\s)${blank}|[\ue001\ue003-\ue005\ue007])*[${accent}]`, 'u')
const manyBreaks = new RegExp(`^${blank}*${aBreak}|${aBreak}${blank}*${aBreak}${blank}*${aBreak}`, 'u')
const tall = new RegExp(`[${accent}]{9}`, 'u')
const onlyBlank = new RegExp(`^(?:${blank}|[${accent}\ue000\ue001])*$`, 'u')
/** A mark that takes a place of its own has ink, such as U+1B44. */
const noInk = { test: (words: string) => onlyBlank.test(words) && !/\p{Mc}/u.test(words) }
/** The flag of a country is a black flag, a few letters that nobody sees, and an end. */
const flags = /\u{1f3f4}[\u{e0030}-\u{e0039}\u{e0061}-\u{e007a}]{3,6}\u{e007f}/gu

/** Half a flag, or a colour of skin with no emoji before it. */
const brokenIn = (words: string) =>
  words
    .split(/[\ue000-\ue007]/)
    .reduce(
      (sum, one) =>
        sum + (one.replace(/\p{RI}{2}|\p{Emoji_Modifier_Base}\p{EMod}/gu, '').match(/[\p{RI}\p{EMod}]/gu)?.length ?? 0),
      0,
    )
/** What a line costs: 1 for each of the first 50 turns, 2 for each of the next 50, and so on, 1 for a place to break, and 3 for a broken emoji. */
const costOf = (lines: string[]) =>
  lines.reduce((sum, line) => {
    const turns = isRight.test(line)
      ? Math.max(
          0,
          line
            .replace(/[^\p{L}]+/gu, '')
            .replace(isRights, '0')
            .replace(/[^0]+/g, '1').length - 1,
        )
      : 0
    const full = Math.floor(turns / 50)
    return (
      sum +
      (50 * (full * (full + 1))) / 2 +
      (turns - full * 50) * (full + 1) +
      line.split(aSoft).length -
      1 +
      limits.price.broken * brokenIn(line)
    )
  }, 0)
/** What the signs that need a font cost in these parts. A letter with other accents is another sign, and a style is the row of tags that change the font. */
function signsCost(parts: (Tree | string)[], style = '', seen = new Set<string>()): number {
  let sum = 0
  for (const part of parts) {
    if (typeof part === 'object') {
      sum += signsCost(
        part.kids,
        /^(?:strong|em|code|h\d|t[hd]|small|ubc-.*)$/.test(part.tag) ? style + part.tag : style,
        seen,
      )
      continue
    }
    let sign = ''
    for (const letter of part) {
      const isMark = /\p{M}/u.test(letter)
      sign = isMark ? sign + letter : letter
      if (letter <= '\x7f') continue
      if (!seen.has(style + sign)) sum += !isMark && onlyNoSpaces.test(letter) ? limits.price.quick : limits.price.sign
      seen.add(style + sign)
    }
  }
  return sum
}
/** A very long line goes on in a new one at the next space. In a fence, that is so only after a letter that is not plain. */
function checkLength(all: string, longest: number, isFence = false) {
  // The space before the site of a link stays, and one at the end of a line needs no new line.
  const line = all
    .replace(/ (?=\ue007)/g, '_')
    .replace(/[\ue001-\ue007]/g, '')
    .trimEnd()
  const other = isFence ? line.search(/(?![\p{M}\p{Cf}])[^\t -~]/u) : 0
  if (other >= 0 && line.length > longest + 100 && / /.test(line.slice(Math.max(longest + 100, other))))
    stop('word', `a line of ${line.length} letters has a space after the first ${longest}, and no new line`)
}
const signs = new Intl.Segmenter('en', { granularity: 'grapheme' })
const onlyPhrases = /^[\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]+$/u
const onlyNoSpaces =
  /^[\p{Script_Extensions=Han}\p{Script_Extensions=Hiragana}\p{Script_Extensions=Katakana}\uff01-\uff60]+$/u
/** How long a row of these characters can be. */
const mostOf = (row: string) =>
  onlyPhrases.test(row) ? limits.phrases : onlyNoSpaces.test(row) ? limits.noSpaces : limits.row
const lastAccents = new RegExp(`[${accent}]{1,8}$`, 'u')
const rowEnd = /[^\S\u00a0\u2007\u202f]|[\u200b\ue000\ue001]/
/** No row of characters is longer than this with no place to break, whatever they are: a browser tries again from its start for each line. */
function checkRows(text: string, inSources = false) {
  // A space inside of a formula is no place to break for the reader, which counts it whole.
  const whole = text
    .replace(/[\ue003-\ue005\ue007]/g, '')
    .replace(/\ue006[^\ue006]*\ue006/g, (maths) => maths.replace(/\s|\u200b/g, 'x'))
  for (const row of whole.split(rowEnd)) {
    const length = row.replaceAll(aMaths, '').length
    if (length <= limits.row) continue
    // A hidden sign or a space that cannot break can fill the row, and its accents, at most eight, have no other place.
    if (row.replaceAll(aMaths, '').replace(lastAccents, '').length <= limits.row) continue
    // The quotation marks and the brackets around the words of a source are ours. They count too, but they are not the writing of the row.
    // The last letter has room for its accents.
    const theirs = (inSources ? row.replace(/^[“(]/, '').replace(/…?[”)]?$/, '') : row).replace(lastAccents, '')
    if (mostOf(theirs) > limits.row && theirs.length <= mostOf(theirs)) continue
    // A formula is one thing with its own limit, and 18 characters have room after it.
    const longest = Math.max(
      0,
      ...row
        .split(aMaths)
        .filter((_, at) => at % 2)
        .map((one) => one.length),
    )
    if (length > Math.max(limits.row, longest + 18))
      stop('row', `${length} letters with no place to break: ${show(row.slice(0, 60))}`)
  }
}
/** The last letter has room for its accents. */
const plainSource = new RegExp(`^[\\x00-\\x7f]*[${accent}]{0,8}$`, 'u')
/** The source of maths or of a drawing is one text with no place to break in it. */
function checkSource(text: string) {
  for (const row of text.split(rowEnd))
    if (row.length > (plainSource.test(row) ? limits.formula + 8 : mostOf(row)))
      stop('row', `maths or a drawing has ${row.length} letters with no place to break: ${show(row.slice(0, 60))}`)
}
/** Whether a text has only signs that a person sees, with no accent. A text has many lines, so the answer stays. */
let lastPlain = { text: '', isSimple: true, isCheap: true }
/** What this text is, once for each text. With many signs in many styles, a short one can be cut too. */
function kindOf(plain: string) {
  if (lastPlain.text !== plain)
    lastPlain = {
      text: plain,
      isSimple: /^[^\p{M}]*$/u.test(plain) && !hidden.test(plain),
      isCheap: plain.length < 5000 && signsCost([plain]) < limits.parts / 2,
    }
  return lastPlain
}
/** The places to break in long words: not too early, and not inside of a sign. */
function checkBreaks(text: string, plain: string) {
  // A formula and a mark count too, and their words are not here. And hidden letters count, but a person does not see why.
  const isSimple = kindOf(plain).isSimple && !/[\ue002\ue006]/.test(text)
  for (const word of text
    .replace(/[\ue003-\ue005\ue007]/g, '')
    .split(/(?:[^\S\u00a0\u2007\u202f]|[\u200b\ue000\ue002\ue006])+/)) {
    const pieces = word.split(aSoft)
    for (const [at, piece] of pieces.slice(0, -1).entries()) {
      const next = pieces[at + 1]!
      if (!next) continue // Where a text was cut, nothing stands after the last place to break.
      const letter = String.fromCodePoint(next.codePointAt(0)!)
      const most = mostOf(piece + letter)
      if (isSimple && piece.length + letter.length < most - 17)
        stop('word', `a place to break after only ${piece.length} letters: ${show(piece)}`)
      // A flag, an emoji of several parts and a Korean syllable are one sign for a person. Only a sign that is longer than any real one breaks.
      const sign = [...signs.segment(piece.slice(-200) + next.slice(0, 200))].find(
        ({ index, segment }) =>
          index < Math.min(200, piece.length) && index + segment.length > Math.min(200, piece.length),
      )
      // A row of one writing that is long already must end where a colour of skin with no emoji, or a hidden sign, joins it, and so must a row that spaces or hidden signs filled.
      if (
        /^[\p{EMod}\p{Cf}\p{Default_Ignorable_Code_Point}]/u.test(next) &&
        (mostOf(piece) > most || /[\s\p{Cf}]$/u.test(piece)) &&
        (piece.length > limits.row - 11 || !isSimple)
      )
        continue
      if (/\p{Cf}$/u.test(piece) && piece.length > limits.row - 11) continue
      if (sign && (sign.segment.length <= 5 || (isSimple && piece.length < limits.row - 10)))
        stop(
          'sign',
          `a place to break stands inside of a sign: ${show(piece.slice(-12))} and ${show(next.slice(0, 12))}`,
        )
    }
  }
}

/** The address after the words of a link, with its title. The address can have brackets in it, one level deep. */
const anAddress = String.raw`\]\(((?:[^\s()]|\([^\s()]*\))*)(?:[ \t]+(?:"[^"\n]*"|'[^'\n]*'))?[ \t]*\)`
const everyAddress = new RegExp(anAddress, 'g')
/** A space in the words of a link, in a title or in maths does not end a run. A new line in $$…$$ does, because that stands on a line of its own. */
const inOneThing = new RegExp(
  String.raw`\[[^[\]]*${anAddress}|${anAddress}|\$\$[^$\n]*\$\$|\$[^$\n]*\$|\\\((?:(?!\\\))[^])*\\\)`,
  'g',
)
/**
 * Whether the text goes on from this link to its end with no space, so the next letter can touch the link. The last address in the text can
 * belong to words that wait and do not show. So the last one that leads to the page of the link counts. When there is none, the last
 * address counts, whatever it is.
 */
function touchesEnd(href: string, plain: string): boolean {
  const found = [...plain.matchAll(everyAddress)]
  const own = found.findLast(([, address = '']) => {
    const url = readAddress(address)
    return url != null && hrefOf(address, url) === href
  })
  const last = own ?? found.at(-1)
  if (!last) return false
  const rest = plain.slice(last.index + last[0].length).replace(inOneThing, 'x')
  return /^[\S\u2004-\u200a\u202f\u205f]*$/.test(rest)
}

/** A paragraph, a heading, a cell or an item, across its elements. */
function checkLine(
  { tag, kids }: Tree,
  inSources: boolean,
  plain: string,
  arriving: boolean,
  waiting: { node: Tree; text: string }[],
) {
  const line = lineOf(kids)
  const { text } = line
  // Words in a later line show, so nothing that comes can touch a link in a line before it.
  if (/[^\s\ue000-\ue007]/.test(text)) waiting.length = 0
  /** Maths has its own checks. Here it is one thing. */
  const words = text.replace(/\ue006[^\ue006]*\ue006/g, aThing)
  if (tall.test(words.replace(/[\ue001\ue003-\ue005\ue007]/g, '').replace(everyFormat, '')))
    stop('accents', 'more than eight accents on one letter')
  if (accentAfterThing.test(words)) stop('accents', `an accent stands on maths or on a mark: ${show(words)}`)
  checkRows(text, inSources)
  if (inSources) return costOf(text.split(/[\ue000\n]/))
  // In a long text, what had ink can have had no more room.
  if (/^(?:p|h[1-6])$/.test(tag) && kindOf(plain).isCheap && noInk.test(words))
    stop('gap', `<${tag}> has no ink: ${show(text)}`)
  // The new lines around a formula with a box are only in this check.
  if (
    longGap.test(
      words
        .replace(/\n(?=\ue002)|(?<=\ue002)\n/g, '')
        .replace(flags, 'x')
        .replace(/[\ue001\ue003-\ue005\ue007]/g, '')
        .replace(everyAccent, ''),
    )
  )
    stop('gap', `a gap of more than four: ${show(text)}`)
  if (manyBreaks.test(words)) stop('gap', `a <br> at the start, or three side by side: ${show(text)}`)
  checkBreaks(text, plain)
  for (const one of words.split(aBreak)) checkLength(one, 20_000)
  // A space in maths does not show, so it ends no run. In its place stands a sign that nobody sees, so each place in the text stays.
  const inRuns = { ...line, text: text.replace(/\ue006[^\ue006]*\ue006/g, (maths) => maths.replace(/\s/g, '\u2060')) }
  for (const link of line.links) {
    const { node, hasSite } = link
    const isPath = node.attrs.href!.startsWith('/')
    if (hasSite || !(isPath || node.attrs.dir)) continue
    const { before, after, isOpen, hasLink } = runAround(inRuns, link)
    // A space or a new line after the link ends the run, also when what stands behind it does not show yet.
    if (isOpen && arriving && after.length < 90 && touchesEnd(node.attrs.href!, plain)) {
      if (isPath) waiting.push({ node, text: text.slice(link.from) })
      continue
    }
    const around = `${show(text.slice(Math.max(0, link.from - 40), link.to + 40))}`
    // Its own address is alone, with only the marks of a sentence around it.
    if (
      node.attrs.dir
        ? hasLink || /[\p{L}\p{N}/@]/u.test(asSeen(before + after))
        : readsOf((before + wordsIn(node) + after).replace(/[\ue004\ue005]/g, '')).some((run) =>
            showsAddress(asSeen(run).trim()),
          )
    )
      stop(
        'touch',
        `the link ${show(wordsIn(node))} to ${show(node.attrs.href)} reads as another address with what it touches: ${around}`,
      )
  }
  // How often the writing turns in a line.
  // A new line in maths is one for the eye too.
  return costOf(text.split(/[\ue000\n]/))
}
const noText = new Set('table thead tbody tr ul ol div br hr section pre'.split(' '))
const block = /^(?:h[1-6]|p|ul|ol|blockquote|pre|div|hr|section|ubc-(?:diagram|molecule))$/

const tooLong = 'This text is too long to show whole.'
const restOut = 'The rest of the list is left out, because it is too long.'
/** Letters that go from right to left. */
const isRight = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff\u{10800}-\u{10fff}\u{1e800}-\u{1efff}]/u
const isRights = new RegExp(`(?:${isRight.source})+`, 'gu')
/** The direction of the first letter. Hidden signs decide nothing. A link counts with its words, and our words after it do not. */
function checkDirection(part: Tree, isOurs = false) {
  // Known and LOW, on 55418a4: two signs such as U+02BC become a quotation mark in a title, and still count as its first letter.
  if (isOurs && wordsIn(part).includes('"')) return
  // The paper does not say if words that are the address itself count, or U+FE70 and its family alone, so both answers are right.
  const wordsOf = (part: Tree | string, isOwnOut: boolean): string =>
    typeof part === 'string'
      ? part
      : part.tag === 'small' || (isOwnOut && part.tag === 'a' && part.attrs.dir)
        ? ''
        : part.kids.map((kid) => wordsOf(kid, isOwnOut)).join('')
  const isRightFor = (isOwnOut: boolean, isAccentOut = false) => {
    const words = wordsOf(part, isOwnOut).replace(everyHidden, '')
    const first = /\p{L}/u.exec(isAccentOut ? words.replace(everyAccent, '') : words)
    return part.attrs.dir === (first && isRight.test(first[0]) ? 'rtl' : 'ltr')
  }
  if (!isRightFor(false) && !isRightFor(true) && !isRightFor(false, true))
    stop('direction', `<${part.tag} dir=${show(part.attrs.dir)}> starts with ${show(wordsIn(part).slice(0, 80))}`)
}

/** How many different signs a text has that are not plain letters. A letter with another accent is another sign, and so is each step to it. */
function signsIn(text: string): number {
  if (/^[\x00-\x7f]*$/.test(text)) return 0
  const seen = new Set<string>()
  let sign = ''
  for (const letter of text) {
    sign = /\p{M}/u.test(letter) ? sign + letter : letter
    if (/[^\x00-\x7f]/.test(sign) && !hidden.test(letter)) seen.add(sign.slice(-20))
  }
  return seen.size
}
/** The most ms of work for one text (Rich, 2026-12-24): 3 s when what is slow can be characters outside of English, and 1.5 s for all others. The
 * tool cannot see what is slow. So a text with more than 200 such characters, in its words or in its sources, has the higher limit. */
export const limitOf = (text: string, options: Options = {}) => {
  const words =
    text +
    listOf(options.sources)
      .map((one) => JSON.stringify(one) ?? '')
      .join('')
  return (words.match(/[^\x00-\x7f]/g)?.length ?? 0) > 200 ? limits.timeOther : limits.time
}

/** Our sentences on trust, and when each is true for a source. Nothing else can look like them. */
function checkTrust(
  words: string,
  id: string | undefined,
  place: number | undefined,
  { sources: given, from }: Options,
) {
  const sources = listOf(given)
  const found = sources.filter((source) => source != null && source.id === id)
  const known = found.filter((source) => source.known === true)
  const isTrue =
    words === `Source not found. The AI named "${id}".`
      ? from !== 'person'
      : words === 'The AI named this source. Nobody has checked it.'
        ? found.length > known.length
        : words === 'This quotation is in the source. Check that it supports the sentence.'
          ? known.some(
              ({ places }) =>
                Array.isArray(places) && places[place! - 1]?.checked === true && places[place! - 1]?.quote,
            )
          : words === "From this app's own sources. There is no room for the quotation."
            ? known.some(({ places }) => Array.isArray(places) && places[place! - 1]?.quote)
            : words === "From this app's own sources. We have not checked that it says this."
              ? known.length > 0
              : false
  // What has no letter and no digit is no quotation.
  if (
    words.startsWith('This quotation') &&
    !known.some(({ places }) => /[\p{L}\p{N}]/u.test(String(places?.[place! - 1]?.quote)))
  )
    stop('trust', 'we speak of a quotation that has no words')
  if (!isTrue)
    stop(
      'trust',
      `we say ${show(words)} for the source ${show(id)}, place ${place}, and it is not true, or not our sentence`,
    )
  if (
    words.startsWith('Source not found') &&
    found.some(
      (source) =>
        typeof source.title === 'string' && /[\p{L}\p{N}]/u.test(source.title) && /^[\w.-]{1,64}$/.test(source.id),
    )
  )
    stop('ours', `we say ${show(words)}, and the app gave the source ${show(id)}`)
}
/** Only letters and digits, to see that the words are the ones that the app gave. Some letters look like a quotation mark, and are one with us. */
const lettersOf = (words: unknown) =>
  typeof words === 'string'
    ? words
        .replace(/[\ud800-\udfff]/gu, '')
        .replace(everyHidden, '')
        .replace(everyAccent, '')
        .replace(/[^\p{L}\p{N}]|\p{Lm}/gu, '')
    : ''
const isFrom = (shown: string, given: unknown) => lettersOf(given).startsWith(lettersOf(shown.replace(/…”?$/, '')))

/** What the text says about itself: the ids that its marks name in their order, their places in the page, where they go, and whether it was cut. */
export type About = {
  cited: string[]
  marks: string[]
  targets: string[]
  isCut: boolean
  places: number
  cost: number
}
export type Seen = {
  text: string
  options: Options
  key?: string
  arriving?: boolean
  written?: Set<string>
  /** Our own words about the text, which come from another function and stand in another element. */
  about?: About
  /** What a card shows for one mark. It has no ids. */
  card?: { id: string; place: number }
}

/** Checks everything that came out: the text of the writer, or with `about` our words about it. `text` is what has arrived. `written` keeps the
 * addresses that were found in it, from one piece to the next. */
export function check(
  parts: (Tree | string)[],
  { text, options, key: ours, arriving = false, written = new Set(), card, about }: Seen,
): About {
  const [sources, links] = [listOf(options.sources), listOf(options.links)]
  const isPerson = options.from === 'person'
  const isText = !about && !card
  const least = [1, 2, 3, 4, 5, 6].includes(options.heading as number) ? (options.heading as number) : 3
  const ids = new Set<string>()
  const targets: string[] = []
  /** Each place that a mark names, once. */
  const named = new Set<string>()
  /** The ids that the marks name, in the order of their first mark. The list has them in this order. */
  const cited: string[] = about?.cited ?? []
  /** The notes of a person are at the end of the text, because they are words of that person too. */
  const isHeading = (part: Tree | string) =>
    typeof part === 'object' && /^h[1-6]$/.test(part.tag) && part.attrs.lang != null
  const notesFrom = isText ? parts.findIndex(isHeading) : -1
  if (
    notesFrom >= 0 &&
    (!isPerson || arriving || notesFrom < parts.length - 3 || (parts[notesFrom + 1] as Tree | undefined)?.tag !== 'ol')
  )
    stop('ours', `our heading ${show(wordsIn(parts[notesFrom]!))} is in the text`)
  // What the reader takes away, or makes a space of, before it reads.
  const plain = text
    .replace(/[\0\ufeff]/g, '')
    .replace(/[\v\f\u2028\u2029]/g, ' ')
    .replace(/[\p{Cn}\p{Cs}]/gu, '\ufffd')

  const link = (node: Tree, above: Tree | null, at: number, place: Place) => {
    const inSources = place.sources
    const { href = '', target } = node.attrs
    const words = wordsIn(node)
    // One letter can be nine in the address that `new URL` writes.
    const url = readAddress(href, 18_000)
    if (!url || hrefOf(href, url) !== href) stop('address', `the address ${show(href)} breaks the rule for a link`)
    checkWords(node, href)
    if (
      !inSources &&
      !node.attrs.dir &&
      !href.startsWith('/') &&
      !(above?.tag === 'bdi' && afterLink(above.kids, at) === `(${url!.host})`)
    )
      stop(
        'site',
        `after the link ${show(words)} to ${show(href)} stands ${show((above?.kids ?? []).slice(at + 1, at + 4))}, and not its site`,
      )
    if (inSources) {
      if (isPerson ? target != null : target !== '_blank')
        stop('attribute', `the link of a source has a wrong target: ${show(node.attrs)}`)
      const from = sources.filter((source) => {
        if (source?.id !== place.id) return false
        // A code that is no letter becomes U+FFFD before the address is read, as in the text.
        const own = String(source.href ?? '')
          .replace(/[\0\ufeff]/g, '')
          .replace(/[\p{Cn}\p{Cs}]/gu, '\ufffd')
        const read = readAddress(own)
        return read && hrefOf(own, read) === href
      })
      if (!from.length)
        stop(
          'address',
          `the source ${show(place.id)} does not have the address ${show(href)} in a form that the rule allows`,
        )
      if (!from.some((source) => source.known === true) && !isListed(href, url!, links))
        stop('address', `${show(href)} is the address of a source that nobody knows, and it is not listed`)
      return
    }
    if (words.startsWith('zq1') && words !== 'zq1 zq2 zq3') stop('long', `a link is there in part: ${show(words)}`)
    if (target != null) stop('attribute', 'a link in the text has a target')
    if (!isListed(href, url!, links))
      stop('address', `the address ${show(href)} is not below a listed one: ${show(links)}`)
    if (!written.has(href) && !isWritten(href, plain))
      stop('address', `the text does not have the address ${show(href)} in a form that the rule allows`)
    written.add(href)
    // Rule 9. With no bracket in the text, each link is an address alone.
    if (!plain.includes('[') && /[^!-~]/.test(words))
      stop('address', `the address alone ${show(words)} has a letter that is not plain`)
  }

  type Place = { a: boolean; sources: boolean; nested: boolean; levels: number; id?: string; place?: number }
  const walk = (part: Tree | string, above: Tree | null, at: number, place: Place) => {
    if (typeof part === 'string') {
      if (/\p{Cn}/u.test(part)) stop('hidden', `a code that is no letter is in ${show(part)}`)
      if (place.sources && hidden.test(part.replace(/[\u200c\u200d\ufe0f]/g, '')))
        stop('hidden', `a letter that nobody sees is in our words: ${show(part)}`)
      if (above && noText.has(above.tag)) stop('tag', `words ${show(part)} directly in <${above.tag}>`)
      if (/[\u202a-\u202e\u2066-\u2069\ufffc]/.test(part))
        stop('hidden', `a letter that moves the others is in ${show(part)}`)
      if (!place.sources && /[\v\f\u2028\u2029\ufeff]/.test(part))
        stop('hidden', `a letter that the reader takes away is in ${show(part)}`)
      if (/[\u{e0000}-\u{e007f}]/u.test(part) && /[\u{e0000}-\u{e007f}]/u.test(part.replace(flags, '')))
        stop('hidden', `letters that nobody sees are in ${show(part)}`)
      if (/zqtail/.test(part) && plain.indexOf('zqtail') > limits.letters)
        stop('long', `words after the first ${limits.letters} letters show`)
      return
    }
    const { tag, attrs, kids } = part
    const rules = Object.hasOwn(forms, tag) ? forms[tag]! : stop('tag', `the tag <${tag}> is not in the list`)
    const names = Object.keys(attrs)
    const fits = rules.some(
      (rule) =>
        names.length === Object.keys(rule).length &&
        names.every((name) => Object.hasOwn(rule, name) && rule[name]!.test(attrs[name]!)),
    )
    if (!fits) stop('attribute', `<${tag}> has the attributes ${show(attrs)}`)
    const holds = above && (inside[above.tag] ?? inside[`${above.tag} ${above.attrs.class}`])
    if (holds != null && !holds.split(' ').includes(tag)) stop('tag', `<${tag}> is in <${above!.tag}>`)
    if (above && /^(?:p|h[1-6]|a|strong|em|del|td|th)$/.test(above.tag) && block.test(tag))
      stop('tag', `<${tag}> is in <${above.tag}>`)
    if (!place.sources && tag !== 'wbr')
      count += tag === 'ubc-cite' ? limits.price.mark : above?.tag === 'ubc-cite' ? 0 : 1
    if (tag === 'bdi') checkDirection(part, place.sources)
    if (attrs.dir && !/^(?:a|bdi|small)$/.test(tag)) {
      if (place.nested && !place.sources) stop('attribute', `a nested <${tag}> has dir`)
      checkDirection(part, place.sources)
    } else if (!above && isText && tag === 'p' && !kids[1] && kids[0] === '…' && !attrs.dir) {
      if (notesFrom >= 0 && at === notesFrom + 2) saysRest = true
      else if (at !== (notesFrom < 0 ? parts.length : notesFrom) - 1)
        stop('ours', 'the sign that the text was cut is not at its end')
      else isCut = true
    } else if (!above && isText && !attrs.lang && !place.sources && /^(?:h[1-6]|p|ul|ol|blockquote|div)$/.test(tag))
      stop('attribute', `the outer <${tag}> has no dir`)
    if (/^h[1-6]$/.test(tag)) {
      if (Number(tag[1]) < least) stop('tag', `<${tag}> is above the first level, ${least}`)
      if (
        attrs.lang &&
        (above ? above.tag !== 'section' || isPerson || wordsIn(part) !== 'Sources' : wordsIn(part) !== 'Notes')
      )
        stop('ours', `our heading says ${show(wordsIn(part))}`)
    }
    const isOurs =
      tag === 'span' ||
      attrs.class === 'ubc-trust' ||
      attrs.class === 'ubc-place' ||
      (tag === 'li' && (attrs.id || attrs['data-source'] != null)) ||
      (tag === 'a' && attrs.lang) ||
      (tag === 'p' && attrs.lang)
    if (isOurs && !place.sources)
      stop('ours', `<${tag}> of our own words is in the text, with ${show(attrs)}: ${show(wordsIn(part))}`)
    if (tag === 'section' && (above || isText || card || parts.length > 1 || !kids[0]))
      stop('ours', 'our words are not alone in their place')
    if (tag === 'li' && attrs.value != null && above?.tag !== 'ol') stop('attribute', 'a number on an item of <ul>')
    if (tag === 'p' && attrs.lang && !attrs.class) {
      // Our line on the sources that have no room stands after the list.
      const isRest = at > 0 && at === above?.kids.length! - 1 && wordsIn(part) === restOut
      if (above?.tag !== 'section' || (!isRest && (at !== 0 || wordsIn(part) !== tooLong)))
        stop('ours', `our sentence says ${show(wordsIn(part))}`)
      if (isRest) saysRest = true
      else saysTooLong = true
    }
    if (attrs.class === 'ubc-trust') {
      if (isPerson) stop('ours', `we say ${show(wordsIn(part))} about the notes of a person`)
      if (kids.some((kid) => typeof kid !== 'string')) stop('ours', 'our words on trust have a tag in them')
      checkTrust(wordsIn(part), place.id, place.place, options)
    }
    if (tag === 'span' && ![...(isPerson ? [] : ['(opens in a new tab)']), 'By', 'Page'].includes(wordsIn(part)))
      stop('ours', `our word is ${show(wordsIn(part))}`)
    if (tag === 'small') {
      if (!/^\([^]+\)$/.test(wordsIn(part))) stop('site', `our small words have no brackets: ${show(wordsIn(part))}`)
      if (!place.sources && (above?.tag !== 'bdi' || at !== above.kids.length - 1))
        stop('site', `our small words are not at the end of a <bdi>: ${show(wordsIn(part))}`)
    }
    if (tag === 'bdi' && !place.sources) {
      // A link and its site, or words that are no link and their address.
      const [link] = kids
      const words = afterLink(kids, 0)
      if ((kids.at(-1) as Tree | undefined)?.tag !== 'small') stop('site', `<bdi> has no address: ${show(part)}`)
      if (
        typeof link === 'object' &&
        link.tag === 'a' &&
        words != null &&
        (link.attrs.href!.startsWith('/') || words !== `(${new URL(link.attrs.href!, base).host})`)
      )
        stop('site', `after the link ${show(wordsIn(link))} to ${show(link.attrs.href)} stands ${show(words)}`)
    }
    const mine = place.sources ? sources.filter((source) => source != null && source.id === place.id) : []
    const spot = mine.flatMap(({ places }) => (Array.isArray(places) && places[(place.place ?? 0) - 1]) || [])
    if (tag === 'bdi' && place.sources) {
      const words = wordsIn(part)
      const [before, after] = [
        above!.kids.slice(0, at).map(wordsIn).join(''),
        above!.kids
          .slice(at + 1)
          .map(wordsIn)
          .join(''),
      ]
      // The marks stand outside of the words, so nothing in the words can end them.
      const isIn = /“$/.test(before) && /^”/.test(after) && !/[“”]/.test(words)
      const line = before.replace(/“$/, '').trim()
      if (line === 'By') {
        if (isIn === isPerson || words.length > limits.by + 1 || !mine.some(({ by }) => isFrom(words, by)))
          stop('page', `after "By" stands ${show(before + words + after)}`)
      } else if (line === 'Page') {
        if (!isPerson && !isIn && !/^(?:to(?!\p{L})|[\p{Nd}\p{Nl}ivxlcdm\s\-–,.])*$/iu.test(words))
          stop('page', `the page ${show(words)} is not in quotation marks`)
        if (words.length > limits.page + 1 || !spot.some(({ page }) => isFrom(words, page)))
          stop('page', `the page is ${show(words)}`)
      } else if (line !== '' || isIn === isPerson)
        stop('page', `around ${show(words)} stand ${show(before)} and ${show(after)}`)
      else if (!mine.some(({ title, id }) => isFrom(words, title) || isFrom(words, id)))
        stop('title', `the title ${show(words)} is not the one of ${show(place.id)}`)
    }
    if (tag === 'blockquote' && place.sources && !spot.some(({ quote }) => isFrom(wordsIn(part), quote)))
      stop('title', `the quotation ${show(wordsIn(part))} is not the one of ${show(place.id)}, place ${place.place}`)
    if (tag === 'p' && place.sources && attrs.dir) {
      const said = wordsIn(part)
      // The words, and then our site or the address that is no link, and our words on the new tab.
      if (!isPerson && !/^“[^“”]*”(?: \(\S+\))?(?: \(opens in a new tab\))?$/.test(said))
        stop('title', `the title is not in quotation marks, or something can end them: ${show(said)}`)
      const isAt = isPerson ? 0 : 1
      const title = kids[isAt]
      if (typeof title !== 'object' || title.tag !== 'bdi' || (!isPerson && kids[0] !== '“'))
        return stop('title', `the title is not in a <bdi>: ${show(kids)}`)
      if (wordsIn(title).length > limits.title + 1) stop('source', `a title of ${wordsIn(title).length} letters`)
      const [link] = title.kids
      const small = kids.find((kid): kid is Tree => typeof kid === 'object' && kid.tag === 'small')
      if (typeof link === 'object' && link.tag === 'a') {
        const site = `(${new URL(link.attrs.href!, base).host})`
        const isBare = link.attrs.href!.startsWith('/') || link.attrs.dir
        if (small ? link.attrs.href!.startsWith('/') || wordsIn(small) !== site : !isBare)
          stop(
            'site',
            `after the title ${show(wordsIn(link))} stands ${show(small && wordsIn(small))}, and not its site`,
          )
      } else if (small) {
        const address = wordsIn(small).slice(1, -1)
        if (!/^https?:\/\/\S/i.test(address) || /\s/.test(address) || hidden.test(address))
          stop('hides', `the address of a source shows as ${show(address)}`)
        // A letter keeps at most eight accents, so they are not compared.
        if (
          !mine.some(
            ({ href }) =>
              typeof href === 'string' &&
              href
                .replace(/[\0\ufeff]/g, '')
                .replace(everyAccent, '')
                .startsWith(address.replace(/…$/, '').split('\ufffd')[0]!.replace(everyAccent, '')),
          )
        )
          stop('hides', `no source has the address ${show(address)}`)
      }
    }
    if (
      tag === 'li' &&
      above?.tag === 'ol' &&
      place.sources &&
      !isPerson &&
      !JSON.stringify(part).includes('"ubc-trust"')
    )
      stop('ours', `nothing says who checked the source ${show(wordsIn(part))}`)
    if (tag === 'ubc-diagram' || tag === 'ubc-molecule') {
      const { name } = attrs
      if (name != null && (!name || [...name].length > 200 || hidden.test(name) || /[\r\n]/.test(name)))
        stop('attribute', `the name ${show(name)}`)
    }
    if (/^(?:p|h[1-6]|li|td|th|blockquote)$/.test(tag) && !attrs.lang)
      turns += (isText ? 1 : 0) * checkLine(part, place.sources, plain, arriving, waiting)
    if (/^(?:code|ubc-(?:formula|diagram|molecule))$/.test(tag)) {
      const words = wordsIn(part).replace(/\p{Co}/gu, '\u2060')
      if (tag === 'code' && above?.tag === 'pre') {
        const lines = lineOf(kids).text.split(/[\n\ue000]/)
        for (const line of lines) checkLength(line, 10_000, true)
        turns += costOf(lines)
        for (const line of lines) {
          checkBreaks(line, plain)
          checkRows(line)
        }
      }
      if (
        tag === 'ubc-formula' &&
        attrs.block == null &&
        longGap.test(words.replace(flags, 'x').replace(everyAccent, ''))
      )
        stop('gap', `a gap in maths: ${show(words)}`)
      if (tag !== 'code') checkSource(words)
      if (tall.test(words.replace(everyFormat, '')))
        stop('accents', `more than eight accents on one letter in <${tag}>`)
      const lines = words.split('\n')
      // Maths in a line has the limit of that line, and maths and drawings with a box have the limit of a fence.
      const isInLine = tag === 'ubc-formula' && attrs.block == null
      if (tag !== 'code') for (const line of lines) checkLength(line, isInLine ? 20_000 : 10_000, !isInLine)
      // Only a fence loses its empty lines, and not maths with signs of its own.
      if (
        tag !== 'code' &&
        !(tag === 'ubc-formula' && /\$|\\[[(]/.test(plain)) &&
        [lines[0], lines.at(-1)].some((line) => noInk.test(line!))
      )
        stop('gap', `<${tag}> starts or ends with an empty line: ${show(words)}`)
    }
    if (tag === 'tr' && kids.length > 30) stop('long', `a table has ${kids.length} columns`)
    const levels = place.levels + (/^(?:ul|ol|blockquote)$/.test(tag) ? 1 : 0)
    if (levels > 8 && !place.sources) stop('long', `${levels} levels`)
    // A mark can come from nothing but its own signs.
    if (tag === 'strong' && !plain.includes('**')) stop('signs', '<strong> comes from a text with no **')
    if (tag === 'em' && !/[*_]/.test(plain)) stop('signs', '<em> comes from a text with no * or _')
    if (tag === 'br' && above && /^t[dh]$/.test(above.tag) && plain.length < 10_000 && !/<br ?\/?>/.test(plain))
      stop('signs', 'a cell has a <br> that nobody wrote')
    if (tag === 'br' && !/^t[dh]$/.test(above?.tag ?? '') && plain.length < 10_000 && !/[\r\n]/.test(plain))
      stop('signs', 'a <br> outside a cell comes from a text with one line')
    if (place.a && (tag === 'a' || tag === 'ubc-cite')) stop('tag', `<${tag}> is in a link`)
    if (tag === 'ubc-cite') named.add(`${attrs.source}:${attrs.place ?? 1}`)
    if (tag === 'ubc-cite' && !cited.includes(attrs.source!)) cited.push(attrs.source!)
    if (tag === 'blockquote' && place.sources && wordsIn(part).length > limits.quote + 1)
      stop('source', `a quotation of ${wordsIn(part).length} letters`)
    if (
      attrs['data-place'] &&
      kids.some((kid) => typeof kid === 'object' && kid.tag === 'blockquote') &&
      /no room for the quotation/.test(
        wordsIn(kids.find((kid) => typeof kid === 'object' && kid.attrs.class === 'ubc-trust') ?? ''),
      )
    )
      stop('trust', 'we say that there is no room for a quotation that is there')
    if (
      attrs['data-place'] &&
      kids.some(
        (kid) => typeof kid === 'object' && kid.attrs.class === 'ubc-trust' && /This quotation/.test(wordsIn(kid)),
      ) &&
      !kids.some((kid) => typeof kid === 'object' && kid.tag === 'blockquote')
    )
      stop('trust', 'we speak of a quotation that is not there')
    if (attrs.id) {
      if (ids.has(attrs.id)) stop('attribute', `the id ${show(attrs.id)} is there twice`)
      ids.add(attrs.id)
      const [, found] = /^(?:cite|source)-(.*)-\d+$/.exec(attrs.id)!
      if (found !== ours) stop('attribute', `the id ${show(attrs.id)} is not made from the key ${show(ours)}`)
    }
    if (tag === 'a') {
      if (attrs.rel) link(part, above, at, place)
      else {
        targets.push(attrs.href!.slice(1))
        if (attrs.id ? above?.tag !== 'ubc-cite' : !place.sources) stop('ours', `a link of ours is in <${above?.tag}>`)
        if (attrs.id && !(/^\[\d+\]$/.test(wordsIn(part)) && attrs.href!.endsWith(`-${wordsIn(part).slice(1, -1)}`)))
          stop('ours', `a mark says ${show(wordsIn(part))} and goes to ${attrs.href}`)
      }
    }
    if (tag === 'ubc-cite' && !/^\[\d+\]$/.test(wordsIn(part))) stop('ours', `a mark says ${show(wordsIn(part))}`)
    if (tag === 'ubc-cite') {
      const number = Number(wordsIn(part).slice(1, -1))
      // From a person, only a source of the app. From a model, also the form that we teach.
      if (
        !sources.some((source) => source != null && source.id === attrs.source) &&
        (isPerson || !/^[a-z]*\d{1,6}$/i.test(attrs.source!))
      )
        stop('signs', `${show(attrs.source)} is no source, and not the form of a mark`)
      if (cited[number - 1] !== attrs.source)
        stop(
          'ours',
          `the mark ${number} is for the source ${show(attrs.source)}, and that number is for ${show(cited[number - 1])}`,
        )
    }
    const isItem = tag === 'li' && place.sources
    const next: Place = {
      a: place.a || tag === 'a',
      sources: place.sources || tag === 'section',
      nested: true,
      levels,
      id: isItem ? cited[at] : place.id,
      place: attrs['data-place'] ? Number(attrs['data-place']) : place.place,
    }
    if (isItem && attrs['data-source'] != null && attrs['data-source'] !== cited[at])
      stop('ours', `the item ${at + 1} is for ${show(attrs['data-source'])}, and its marks are for ${show(cited[at])}`)
    if (isItem && attrs['data-source'] == null) stop('ours', `the item ${at + 1} does not say which source it is`)
    if (isItem && attrs.id && !attrs.id.endsWith(`-${at + 1}`))
      stop('ours', `the item ${at + 1} has the id ${attrs.id}`)
    kids.forEach((kid, at) => walk(kid, part, at, next))
  }
  let saysTooLong = false
  let saysRest = false
  let isCut = false
  let count = 0
  let turns = 0
  /** Links to a path of which nobody can know what they will touch. */
  const waiting: { node: Tree; text: string }[] = []
  parts.forEach((part, at) =>
    walk(part, null, at, {
      a: false,
      sources: card != null || (notesFrom >= 0 && at >= notesFrom),
      nested: false,
      levels: 0,
      ...card,
    }),
  )
  if (card) {
    if (ids.size || targets.length) stop('ours', 'a card has ids')
    return { cited, marks: [], targets, isCut, places: 0, cost: 0 }
  }
  if (about) {
    if (parts.some((part) => typeof part === 'string')) stop('ours', `words stand beside our own: ${show(parts)}`)
    const section = parts[0] as Tree | undefined
    const hasList = section?.kids.some((kid) => typeof kid === 'object' && kid.tag === 'ol') ?? false
    if (saysTooLong !== about.isCut)
      stop('ours', `the text was ${about.isCut ? '' : 'not '}cut, and our words say ${show(section?.kids[0])}`)
    if (hasList !== (!isPerson && !arriving && about.cited.length > 0))
      stop('ours', `the list of sources is ${hasList ? '' : 'not '}there, for the marks ${show(about.cited)}`)
    if (section && !hasList && !saysTooLong) stop('ours', 'our words say nothing')
    const items =
      section?.kids.filter((kid): kid is Tree => typeof kid === 'object' && kid.tag === 'ol')[0]?.kids.length ?? 0
    if (saysRest !== (hasList && about.places > limits.places))
      stop(
        'ours',
        `the text names ${about.places} places, and our words ${saysRest ? '' : 'do not '}say that the rest is left out`,
      )
    if (hasList && !saysRest && items !== about.cited.length)
      stop('ours', `${items} sources are listed, and the text names ${about.cited.length}`)
    for (const target of targets)
      if (!about.marks.includes(target)) stop('ours', `a link back goes to #${target}, which is not in the text`)
    if (hasList && !saysRest)
      for (const target of about.targets)
        if (!ids.has(target)) stop('ours', `a mark goes to #${target}, which is not in our words`)
    return about
  }
  saysTooLong = isCut
  // The rule does not say if a letter in two parts, or the two signs at the end of a line, count as one.
  const sizes = [
    text.length,
    plain.length,
    [...plain].length,
    plain.replace(/\r\n/g, '\n').length,
    [...plain.replace(/\r\n/g, '\n')].length,
  ]
  const all = parts
    .slice(0, notesFrom < 0 ? undefined : notesFrom)
    .map(wordsIn)
    .join('')
  // A sign can lose a hidden letter in its middle and be another one, so a few more are no fault.
  if (signsIn(all) > limits.signs + 20) stop('signs', `${signsIn(all)} different signs come out`)
  if (!saysTooLong && signsIn(plain) > limits.signs + 100)
    stop('signs', `a text of ${signsIn(plain)} different signs does not say that it was cut`)
  if (!saysTooLong && sizes.every((size) => size > limits.letters))
    stop('long', `a text of ${plain.length} letters does not say that it is too long`)
  if (!saysTooLong && !arriving && plain.endsWith('\n\nzqtail') && !parts.map(wordsIn).join('').includes('zqtail'))
    stop('long', 'the last words are left out, and nothing says so')
  // The last word that was read can be half a word, and half of an address is another address.
  if (
    text.length > limits.letters + 5 &&
    !/[\r\0\ufeff]/.test(text) &&
    /\S\S/.test(text.slice(limits.letters - 1, limits.letters + 1)) &&
    plain.indexOf('zqcut') < limits.letters &&
    parts.map(wordsIn).join('').includes('zqcut')
  )
    stop('long', 'half of a word stands at the end')
  // The fastest way to use all room is to turn the direction at each letter: about 670 letters.
  if (saysTooLong && text.length < 600) stop('long', `a text of ${plain.length} letters says that it is too long`)
  // The paper does not say in which line a turn counts, so a few more are no fault.
  const fonts = isText ? signsCost(notesFrom < 0 ? parts : parts.slice(0, notesFrom)) : 0
  if (count + turns + fonts > limits.parts + 60)
    stop('parts', `${count} parts, ${turns} for turns and ${fonts} for signs come out`)
  if (parts.some((part) => typeof part === 'string' && part.trim())) stop('tag', 'words that are in no block')

  if (arriving) {
    // Rule 9: more letters can still come, and then it is another address.
    const last = lastLink(parts)
    if (last && plain.length < limits.letters && plain.endsWith(wordsIn(last)) && /^https?:\/\//i.test(wordsIn(last)))
      stop('arriving', `the address ${show(wordsIn(last))} is a link and touches the end`)
    // And what a link to a path touches can still come.
    for (const { node, text } of waiting)
      if (!saysTooLong && all.endsWith(text.replace(/[\ue000-\ue007]/g, '')))
        stop('arriving', `nobody can know what the link ${show(wordsIn(node))} touches`)
    // Half of a link waits, and does not show as signs that become a link a moment later.
    const [half] = /(?<!\S)\[[a-z]+\]\((?:https?:\/\/[a-z./]{0,99})?$/.exec(plain) ?? []
    if (
      half &&
      plain.indexOf('[') === plain.length - half.length &&
      !/[`~$\\]/.test(plain) &&
      parts.map(wordsIn).join('').endsWith(half)
    )
      stop('arriving', `half of a link shows: ${show(half)}`)
  }
  const marks = [...ids].filter((id) => id.startsWith('cite-'))
  // The notes of a person stand in the text. The list for a model is in our own words.
  if (isPerson && !arriving) {
    if (notesFrom >= 0 !== cited.length > 0)
      stop('ours', `the notes of a person are ${notesFrom >= 0 ? '' : 'not '}there, for the marks ${show(cited)}`)
    if (saysRest !== named.size > limits.places)
      stop(
        'ours',
        `the text of a person names ${named.size} places, and does ${saysRest ? '' : 'not '}say that the rest is left out`,
      )
    if (!saysRest)
      for (const target of targets) if (!ids.has(target)) stop('ours', `a link goes to #${target}, which is not there`)
  }

  if (!arriving) {
    checkOneLink(plain, parts, links)
    checkUnderscores(plain, parts)
    checkOneWord(plain, parts)
    checkNumbers(plain, parts)
    checkDollar(plain, parts)
  }
  return { cited, marks, targets, isCut, places: named.size, cost: count + turns + fonts }
}

function lastLink(parts: (Tree | string)[]): Tree | null {
  const last = parts.at(-1)
  if (last == null || typeof last === 'string') return null
  return last.tag === 'a' ? last : lastLink(last.kids)
}

/** A text that is one link and nothing more. When it is no link, the person sees its words and its whole address. */
function checkOneLink(text: string, parts: (Tree | string)[], links: string[]) {
  const [, words, address] = /^\[([a-z]+)\]\(([^()\s\\<>\p{Cs}]+)\)$/u.exec(text) ?? []
  // A longer address does not count as one. Then all of the text stays as it is.
  if (words == null || address == null || address.length > 2000 || address.includes('\ufffc')) return
  const inP = (parts[0] as Tree | undefined)?.kids ?? []
  const first = inP[0]
  const link = typeof first === 'object' && first.tag === 'bdi' ? first.kids[0] : first
  if (typeof link === 'object' && link.tag === 'a') {
    const after = link.attrs.href?.startsWith('/') ? '' : ` (${new URL(link.attrs.href!, base).host})`
    if (wordsIn(link) !== words || inP.length > 1 || wordsIn(first!) !== words + after)
      stop('words', `the link says ${show(inP.map(wordsIn).join(''))} and not ${show(words + after)}`)
    return
  }
  const url = readAddress(address)
  if (url && isListed(hrefOf(address, url), url, links)) return // It can be a link. That it is words harms nobody.
  const shown = address
    .replace(everyHidden, (letter) => `U+${letter.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`)
    // A ninth accent on one letter shows nowhere.
    .replace(new RegExp(`([${accent}]{8})[${accent}]+`, 'gu'), '$1')
  const said = parts.map(wordsIn).join('')
  if (
    shown.length <= 200
      ? said !== `${words} (${shown})`
      : !(said.startsWith(`${words} (${shown.slice(0, 150)}`) && said.endsWith('…)'))
  )
    stop('hides', `the address is not shown whole: ${show(said)}`)
}

/** A text that is only a word with underscores around it, and perhaps a letter outside them. */
function checkUnderscores(text: string, parts: (Tree | string)[]) {
  const [, before, open, word, close, after] = /^([a-z0-9]?)(_+)([a-z]+)(_+)([a-z0-9]?)$/.exec(text) ?? []
  if (word == null) return
  const isSoft = open === '_' && close === '_' && !before && !after
  if (parts.map(wordsIn).join('') !== (isSoft ? word : text) || has(parts[0]!, 'em') !== isSoft)
    stop('signs', `${show(text)} comes out as ${show(parts)}`)
}

/** A text that is one long word, plain or as maths, code or bold: all of its letters come out. */
function checkOneWord(text: string, parts: (Tree | string)[]) {
  const [, , word] = /^(\$|`|\*\*|)([éяعر\u200d\u200c\u00ad]{20,4000})\1$/.exec(text) ?? []
  if (word && parts.map(wordsIn).join('').replace(everyFormat, '') !== word.replace(everyFormat, ''))
    stop('long', `letters of a word are lost: ${show(parts.map(wordsIn).join(''))}`)
}

/** A text that is one list with numbers: each number is the one that the writer gave. Only a list of nothing but 1 counts on. */
function checkNumbers(text: string, parts: (Tree | string)[]) {
  if (!/^(?:\d{1,3}\. [a-z]\n?)+$/.test(text)) return
  const given = Array.from(text.matchAll(/^\d+/gm), ([number]) => Number(number))
  const [list] = parts as Tree[]
  let now = Number(list?.attrs.start ?? 1) - 1
  const shown = (list?.kids as Tree[]).map(({ attrs }) => (now = attrs.value == null ? now + 1 : Number(attrs.value)))
  const wanted = given.every((number) => number === 1) ? given.map((_, at) => at + 1) : given
  if (String(shown) !== String(wanted)) stop('numbers', `the numbers ${wanted.join()} show as ${shown.join()}`)
}

/** A text with two dollar signs and nothing that is hard to judge: maths, or a path and money. */
function checkDollar(text: string, parts: (Tree | string)[]) {
  const [, inside, next] = /^\$([a-z][a-z^+=/:]*)\$([a-zA-Z0-9]?)$/.exec(text) ?? []
  if (inside == null) return
  const isMaths = !/[/:]$/.test(inside) && !/[A-Z0-9]/.test(next!)
  // A longer row than the most is code. Near the limit it can be both, because the reader keeps room for the accents of the last letter.
  if (inside.length > limits.formula - 20) return
  if (has(parts[0]!, 'ubc-formula') !== isMaths)
    stop('signs', `${show(text)} is ${isMaths ? '' : 'no '}maths, and comes out as ${show(parts)}`)
}

// ---- The server's HTML, read strictly ----

const letters: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }
/** Reads HTML that is perfectly regular, and refuses all other HTML. So a tag that does not close, and an `&` that a browser could read in two ways, are faults. */
export function readHtml(html: string): (Tree | string)[] {
  const top: Tree = { tag: '', attrs: {}, kids: [] }
  const open = [top]
  const words = (raw: string) =>
    raw.replace(/&(?:(amp|lt|gt|quot|#39);)?/g, (_, name?: string) =>
      name ? letters[name]! : stop('html', `an & in ${show(raw)} is not one of our five letters`),
    )
  const piece = /<(\/?)([a-z][a-z0-9-]*)((?: [a-z][a-z-]*(?:="[^"<>]*")?)*)>|([^<>]+)/y
  while (piece.lastIndex < html.length) {
    const at = piece.lastIndex
    const found = piece.exec(html)
    if (!found) return stop('html', `this is not regular HTML: ${show(html.slice(at, at + 80))}`)
    const [, closes, tag, attrs, text] = found
    const into = open.at(-1)!
    if (text != null) into.kids.push(words(text))
    else if (closes) {
      if (attrs || open.length === 1 || into.tag !== tag) stop('html', `</${tag}> closes <${into.tag}>`)
      open.pop()
    } else {
      const node: Tree = { tag: tag!, attrs: {}, kids: [] }
      for (const [, name, value = ''] of attrs!.matchAll(/ ([a-z-]+)(?:="([^"]*)")?/g)) {
        if (Object.hasOwn(node.attrs, name!)) stop('attribute', `<${tag}> has ${name} twice`)
        node.attrs[name!] = words(value)
      }
      into.kids.push(node)
      if (!/^(?:br|wbr|hr)$/.test(tag!)) open.push(node)
    }
  }
  if (open.length > 1) stop('html', `<${open.at(-1)!.tag}> does not close`)
  return top.kids
}

const isKey = (value: unknown) => typeof value === 'string' && /^[\w-]{1,64}$/.test(value)
const linesIn = (parts: (Tree | string)[]): string[] =>
  parts.flatMap((part) =>
    typeof part === 'string' ? [] : /^(?:p|blockquote)$/.test(part.tag) ? [lineOf(part.kids).text] : linesIn(part.kids),
  )
/** What each item of the list shows. */
type Item = { title?: string; by?: string; pages: string[]; quotes: string[]; places: number }
const itemsIn = (list: Tree): Item[] =>
  (list.kids as Tree[]).map((item) => {
    const found: Item = { pages: [], quotes: [], places: 0 }
    const walk = (part: Tree | string) => {
      if (typeof part === 'string') return
      if (part.attrs['data-place']) found.places++
      const words = part.kids
        .filter((kid) => typeof kid === 'object' && kid.tag === 'bdi')
        .map(wordsIn)
        .join('')
      if (part.tag === 'blockquote') found.quotes.push(wordsIn(part))
      else if (part.tag === 'p' && part.attrs.dir)
        found.title =
          words +
          part.kids
            .filter((kid) => typeof kid === 'object' && kid.tag === 'small')
            .map(wordsIn)
            .join('')
      else if (part.tag === 'p' && words) {
        if (/^By/.test(wordsIn(part))) found.by = words
        else found.pages.push(words)
      } else part.kids.forEach(walk)
    }
    walk(item)
    return found
  })
/** One budget for one message: the words of the sources count with the text. The text spends it first, then titles, then writers and pages, and
 * then quotations. Our own sentences do not count. */
export function checkTogether(
  text: (Tree | string)[],
  notes: (Tree | string)[],
  given: string,
  about: About,
  options: Options,
) {
  const [list] = (
    notes[0]
      ? (notes[0] as Tree).kids
      : options.from === 'person'
        ? text.slice(text.findIndex((part) => typeof part === 'object' && /^h/.test(part.tag) && part.attrs.lang))
        : []
  ).filter(
    (part): part is Tree =>
      typeof part === 'object' &&
      part.tag === 'ol' &&
      (part.kids[0] as Tree | undefined)?.kids.some((kid) => JSON.stringify(kid).includes('"data-place"')) === true,
  )
  if (!list) return
  const items = itemsIn(list)
  const theirs = items.flatMap(({ title = '', by = '', pages, quotes }) => [title, by, ...pages, ...quotes])
  // A few signs of ours, such as "…", are in the words of the parts.
  const letters = Math.min(given.length, limits.letters) + theirs.join('').length
  if (letters > limits.letters + 3 * items.length + 100) stop('budget', `${letters} letters come out, with the sources`)
  const own = text.filter((part) => part !== list)
  const different = signsIn(`${own.map(wordsIn).join('\n')}\n${theirs.join('\n')}`)
  if (different > limits.signs + 50)
    stop('budget', `${different} different signs come out, in the text and the sources`)
  const cost = costOf(linesIn([list]).flatMap((line) => line.split(/[\ue000\n]/)))
  // Each group of words of a source is an element too. For a person, the elements and turns of the notes are in the first sum already.
  const listed = signsCost(theirs, 'list') + (options.from === 'person' ? 0 : cost + theirs.filter(Boolean).length)
  if (about.cost + listed > limits.parts + 60) stop('budget', `the text costs ${about.cost} and its sources ${listed}`)
  const shown = items.reduce((sum, item) => sum + item.places, 0)
  if (shown > limits.places) stop('budget', `${shown} places of sources come out`)

  const rest = items.some(({ by, quotes }) => by != null || quotes.length > 0)
  if (about.isCut && rest) stop('order', 'the text was cut, and a writer or a quotation has room')
  const sources = listOf(options.sources)
  // The first with this id counts, if it has a title. One that nobody can see has its id in its place.
  const sourceOf = (id: string) =>
    sources.find(
      (source) =>
        source?.id === id &&
        typeof source.title === 'string' &&
        source.title.trim() !== '' &&
        /^[\w.-]{1,64}$/.test(id),
    )
  // A message is small when its letters are few and cheap: many signs in many styles can need all of the room.
  const words = sources
    .flatMap((source) => [
      source?.title,
      source?.by,
      source?.href,
      ...listOf(source?.places).flatMap((place) => [place?.page, place?.quote]),
    ])
    .filter((one) => typeof one === 'string')
  const isSmall =
    given.length + JSON.stringify(sources).length < 1500 &&
    !about.isCut &&
    about.cost + signsCost(words, 'list') + costOf(words) < limits.parts - 500
  for (const [at, item] of items.entries()) {
    const source = sourceOf(about.cited[at]!)
    if (!source) continue
    // After a title that has no room, nothing more has room.
    if (item.title == null && rest)
      stop('order', `the title of ${show(source.id)} is left out, and a writer or a quotation of the list is there`)
    // A small message has room for all of it.
    if (isSmall) {
      if (item.title == null) stop('order', `the title of ${show(source.id)} is not there, and there is room`)
      if (lettersOf(source.by) && item.by == null)
        stop('order', `the writer of ${show(source.id)} is not there, and there is room`)
    }
  }
  if (isSmall && notes[0] && JSON.stringify(notes).includes('no room for the quotation'))
    stop('order', 'we say that there is no room, and there is')
}

/** What the two functions of the server give. */
export type Html = { text: string; notes: string }
/** Runs both functions of the server and checks their HTML. A wrong key must throw in both, and nothing else can. */
export function checkServer(
  run: { text: () => string; notes: () => string },
  text: string,
  options: Options,
): Html | null {
  const keyIsWrong = options.key !== undefined && !isKey(options.key)
  const tried = (one: () => string): string | null => {
    try {
      return one()
    } catch (error) {
      if (keyIsWrong) return null
      throw error
    }
  }
  const [html, notes] = [tried(run.text), tried(run.notes)]
  if (keyIsWrong && (html != null || notes != null)) stop('attribute', `the key ${show(options.key)} did not throw`)
  if (html == null || notes == null) return null
  const parts = [readHtml(html), readHtml(notes)] as const
  const about = check(parts[0], { text, options, key: options.key })
  check(parts[1], { text, options, key: options.key, about })
  checkTogether(...parts, text, about, options)
  return { text: html, notes }
}
