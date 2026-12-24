// What must never come out of the Markdown reader. It is written from the rules on paper, and never from src/markdown.ts, so a mistake in
// the reader is not a mistake here too. It uses no DOM and nothing of Node: the server's HTML and the nodes of a page are both checked by it.
import type { ProseOptions } from '../../src/types.ts'

/** A tag with its attributes and what is in it. Text is a string. */
export type Tree = { tag: string; attrs: Record<string, string>; kids: (Tree | string)[] }
export type Options = Omit<ProseOptions, 'heading' | 'from'> & { heading?: unknown; from?: unknown }
/** `kind` stays the same while a text is made shorter, so a short text shows the fault that the long one had. */
export type Fault = { kind: string; what: string }

class Broken extends Error {
  kind: string
  constructor(kind: string, what: string) {
    super(what)
    this.kind = kind
  }
}
const stop = (kind: string, what: string): never => { throw new Broken(kind, what) }
const show = (value: unknown) => (JSON.stringify(value) ?? String(value)).slice(0, 300)

/** Runs one check. A fault comes back as a value. */
export function faultOf(run: () => void): Fault | null {
  try {
    run()
    return null
  } catch (error) {
    if (error instanceof Broken) return { kind: error.kind, what: error.message }
    return { kind: 'error', what: String((error as Error)?.stack ?? error).replace(/data:[^\s:)]+/g, 'node.js').slice(0, 600) }
  }
}

/** What nobody can see. U+2800 is a letter of braille with no dots, U+1D159 is a note with no head, and U+FFFC stands for a thing that is not there. */
const hidden = /[\p{Cc}\p{Cf}\p{Co}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u2800\ufffc\u{1d159}]/u
/** Marks that stand on a letter, and those that Unicode calls letters but a browser draws like marks. */
const accent = String.raw`\p{M}\ufe70\ufe72\ufe74\ufe76\ufe78\ufe7a\ufe7c\ufe7e\u0e33\u0eb3`
const everyAccent = new RegExp(`[${accent}]`, 'gu')
const everyHidden = new RegExp(hidden, 'gu')
const has = (part: Tree | string, tag: string): boolean => typeof part !== 'string' && (part.tag === tag || part.kids.some((kid) => has(kid, tag)))
export const wordsIn = (part: Tree | string): string => (typeof part === 'string' ? part : part.kids.map(wordsIn).join(''))

// ---- An address ----

const base = 'https://site.invalid'
const notInAddress = /[\s\\"<>^{|}[\]`\p{Cc}\p{Cf}\p{Co}\p{Default_Ignorable_Code_Point}\u2800\ufffc\u{1d159}]/u

/** Rules 1 to 4: what `new URL` makes of an address as it was written, or null when it must not be a link. */
export function readAddress(written: string): URL | null {
  if (written.length > 2000 || notInAddress.test(written)) return null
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
const hrefOf = (written: string, url: URL) => (written.startsWith('/') ? url.pathname + url.search + url.hash : url.href)

/** Rules 5 and 6. */
function isListed(href: string, url: URL, links: string[]) {
  return links.some((listed) => {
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
      return url != null && hrefOf(written, url) === href
    }
    if (fits(href.length) || fits(href.length - 1)) return true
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
  else for (const whole of [words, `${href.split(':')[0]}://${words}`]) try { reads.push(new URL(whole).href) } catch { /* It is no address. */ }
  const real = lower(href)
  const site = /^https?:\/\/[^/?#]*/.exec(real)?.[0] ?? ''
  return [[real, site], [real.replace(/^https?:\/\//, ''), site.replace(/^https?:\/\//, '')]].some(([whole, least]) => reads.some((read) => {
    const start = lower(read)
    return start !== '' && whole!.startsWith(start) && start.length >= least!.length && (/[/?#]$/.test(start) || /^(?:[/?#]|$)/.test(whole!.slice(start.length)))
  }))
}
/** Words as they look: no accents, no hidden letters, and each letter that looks like a dot is one. A very thin space does not part two words. */
const asSeen = (words: string) => words.replaceAll('\u200a', '').normalize('NFKD').replace(everyHidden, '').replace(everyAccent, '')
  .replace(/[ꓸ꘎܁܂\u{10a50}]|(?<=[A-Za-z])。(?=[A-Za-z])/gu, '.')
/** Rule 7, second half. */
const showsAddress = (seen: string) => /:\/\/|www\.|\p{L}:\p{Nd}|^[("'“‘«[<*_~]*\/[\p{L}\p{N}]/iu.test(seen) || /(?<!\d)\d{1,3}(?:\.\d{1,3}){3}(?!\d)/.test(seen)
  || (seen.match(/(?<![\p{L}\p{N}_-])[\p{L}\p{N}_-]+(?:\.[\p{L}\p{N}_-]+)+/gu) ?? []).some(isName)
/** Rule 7. A link that says that its words are its own address must be right. All other words must not show an address. */
function checkWords(link: Tree, href: string) {
  const words = wordsIn(link)
  if (link.attrs.dir) {
    if (!/^[!-~]+$/.test(words.trim()) || !isOwnAddress(words.trim(), href)) stop('words', `${show(words)} is not the address ${show(href)}, and its direction says that it is`)
    return
  }
  const clean = asSeen(words).trim()
  if (!clean) stop('words', `nobody can see the words ${show(words)} of the link to ${show(href)}`)
  if (has(link, 'ubc-formula')) stop('words', `there is maths in the words of the link to ${show(href)}`)
  if (showsAddress(clean))
    stop('words', `the words ${show(words)} show another address than ${show(href)}`)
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
  p: [none, dir, { class: /^ubc-trust$/, ...lang }, { class: /^ubc-too-long$/, ...lang }], ul: [none, dir], blockquote: [none, dir],
  ol: [none, dir, { start: /^(?:0|[1-9]\d{0,2})$/ }, { ...dir, start: /^(?:0|[1-9]\d{0,2})$/ }], li: [none, { id: new RegExp(`^source-${key}-[1-9]\\d*$`) }],
  ...Object.fromEntries('br wbr hr strong em del code table thead tbody tr td'.split(' ').map((tag) => [tag, [none]])),
  th: [{ scope: /^col$/ }], pre: [none, { 'data-language': /^[\w+#.-]{1,40}$/ }], span: [lang], bdi: [none, { dir: /^ltr$/ }],
  div: [
    ...[none, dir].map((more) => ({ ...more, class: /^table-scroll ubc-simple$/, role: /^region$/, tabindex: /^0$/, 'aria-label': /^Table$/ })),
    { class: /^ubc-place$/, 'data-place': /^[1-9]\d{0,2}$/ },
  ],
  a: [
    ...[none, { dir: /^ltr$/ }].flatMap((more): Rule[] => [{ href: /^/, rel: isRel, ...more }, { href: /^/, rel: isRel, target: /^_blank$/, ...more }]),
    { id: new RegExp(`^cite-${key}-[1-9]\\d*$`), href: new RegExp(`^#source-${key}-[1-9]\\d*$`) },
    { href: new RegExp(`^#cite-${key}-[1-9]\\d*$`), 'aria-label': new RegExp(`^Back to mark [1-9]\\d*${nth}$`), ...lang },
  ],
  'ubc-cite': [{ source: /^[\w.-]{1,64}$/ }, { source: /^[\w.-]{1,64}$/, place: /^[1-9]\d{0,2}$/ }],
  'ubc-formula': [none, { block: /^$/ }],
  'ubc-diagram': [none, { name: /^/ }], 'ubc-molecule': [none, { name: /^/ }],
  section: [{ class: /^ubc-sources$/, 'aria-label': /^Sources, listed by this app$/ }],
}
/** What can be in a tag, where HTML or the list says so. */
const inside: Record<string, string> = {
  pre: 'code', table: 'thead tbody', thead: 'tr', tbody: 'tr', tr: 'th td', ul: 'li', ol: 'li', 'div table-scroll ubc-simple': 'table', 'div ubc-place': 'p blockquote', section: 'h1 h2 h3 h4 h5 h6 ol',
  code: 'wbr br', wbr: '', 'ubc-formula': '', 'ubc-diagram': '', 'ubc-molecule': '', br: '', hr: '', 'ubc-cite': 'a', span: '', bdi: 'a wbr br',
}
/** Hidden characters between two accents do not make them two piles. A tab and a new line are spaces that a person sees. */
const everyFormat = /(?!\p{M})[\p{Cf}\p{Default_Ignorable_Code_Point}\u2800\ufffc\u{1d159}]/gu
// One line of text as the eye reads it, with one sign of our own for each thing that is not a letter.
const [aBreak, aSoft, aThing, aCode, aLink, aLinkEnd, aMaths, ourWords] = ['\ue000', '\ue001', '\ue002', '\ue003', '\ue004', '\ue005', '\ue006', '\ue007']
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
    }
    else if (kid.tag === 'ubc-formula') line.text += aMaths + withoutOurs(wordsIn(kid)) + aMaths
    else if (/^ubc-/.test(kid.tag)) line.text += aThing
    else if (kid.tag === 'bdi') {
      // Our own words after a link. No run goes through them.
      line.text += ourWords
      lineOf(kid.kids, line)
      line.text += ourWords
    }
    else if (block.test(kid.tag)) break // The first words of an item. What is after them is a block with lines of its own.
    else if (kid.tag === 'a' && kid.attrs.rel) {
      const from = line.text.length
      line.text += aLink
      lineOf(kid.kids, line)
      line.text += aLinkEnd
      line.links.push({ node: kid, from, to: line.text.length, hasSite: siteAfter(kids, at) != null })
    } else lineOf(kid.kids, line)
  }
  return line
}
/** The neighbours of a part, in the order of `step`. A <wbr> shows nothing, so it does not count. */
function beside(kids: (Tree | string)[], at: number, step: 1 | -1, most: number) {
  const found: (Tree | string)[] = []
  for (let i = at + step; i >= 0 && i < kids.length && found.length < most; i += step) if (typeof kids[i] === 'string' || (kids[i] as Tree).tag !== 'wbr') found.push(kids[i]!)
  return found
}
/** Our words after a link: ` (`, the site, and `)`. In our list, the quotation mark of the title ends first. */
function siteAfter(kids: (Tree | string)[], at: number, start = ' ('): string | null {
  const [open, site, close] = beside(kids, at, 1, 3)
  // Where four spaces stand already, the one before the bracket is left out.
  return (open === start || open === start.replace(' ', '')) && typeof site === 'object' && site.tag === 'bdi' && !site.attrs.dir && typeof close === 'string' && close.startsWith(')') ? wordsIn(site) : null
}
/** Writings that have no space between two words, or only a few. */
const noSpaces = /[\p{Script_Extensions=Han}\p{Script_Extensions=Hiragana}\p{Script_Extensions=Katakana}\p{Script_Extensions=Bopomofo}\p{Script_Extensions=Thai}\p{Script_Extensions=Lao}\p{Script_Extensions=Khmer}\p{Script_Extensions=Myanmar}]/u
/** The run of words around a link, from space to space: what stands before it, after it, and whether it goes on to the end of the line. */
function runAround({ text }: Line, { from, to }: Line['links'][number]) {
  const clean = (words: string) => words.replaceAll('\u200a', '').replace(everyFormat, '').replace(/[\ue001\ue003\ue006]/g, '')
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
  const before = all.slice(start)
  const rest = clean(text.slice(to, to + 1000))
  const after = /^(?:\ue004[^\ue004\ue005]*\ue005|[^\s\ue000\ue002\ue004\ue007])*/u.exec(rest)![0]
  return { before, after, isOpen: after.length === rest.length, hasLink: /[\ue004\ue005]/.test(before + after) }
}
const blank = String.raw`[\s\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}\u2800\ufffc\u{1d159}]`
const everyBlank = new RegExp(`${blank}+`, 'gu')
/** More than four in a row. One space that a person sees can come after four that nobody sees. */
const longGap = { test: (words: string) => (words.match(everyBlank) ?? []).some((gap) => [...gap].length > 5 || ([...gap].length === 5 && gap.replace(/\S/gu, '').length !== 1)) }
/** A space that a person sees can carry an accent. */
const accentAfterThing = new RegExp(`\ue002(?:(?!\\s)${blank}|[\ue001\ue003-\ue005\ue007])*[${accent}]`, 'u')
const manyBreaks = new RegExp(`^${blank}*${aBreak}|${aBreak}${blank}*${aBreak}${blank}*${aBreak}`, 'u')
const tall = new RegExp(`[${accent}]{9}`, 'u')
const noInk = new RegExp(`^(?:${blank}|[${accent}\ue000\ue001])*$`, 'u')
/** The flag of a country is a black flag, a few letters that nobody sees, and an end. */
const flags = /\u{1f3f4}[\u{e0030}-\u{e0039}\u{e0061}-\u{e007a}]{3,6}\u{e007f}/gu

/** What the turns and the places to break in a line cost: 1 for each of the first 50, 2 for each of the next 50, and so on. */
const costOf = (lines: string[]) => lines.reduce((sum, line) => {
  const turns = isRight.test(line) ? Math.max(0, line.replace(/[^\p{L}]+/gu, '').replace(isRights, '0').replace(/[^0]+/g, '1').length - 1) : 0
  const all = turns + line.split(aSoft).length - 1
  const full = Math.floor(all / 50)
  return sum + 50 * (full * (full + 1)) / 2 + (all - full * 50) * (full + 1)
}, 0)
/** A very long line goes on in a new one at the next space. In a fence, that is so only after a letter that is not plain. */
function checkLength(all: string, longest: number, isFence = false) {
  // The space before the site of a link stays, and one at the end of a line needs no new line.
  const line = all.replace(/ (?=\(\ue007)/g, '_').replace(/[\ue001-\ue007]/g, '').trimEnd()
  const other = isFence ? line.search(/(?![\p{M}\p{Cf}])[^\t -~]/u) : 0
  if (other >= 0 && line.length > longest + 100 && / /.test(line.slice(Math.max(longest + 100, other)))) stop('word', `a line of ${line.length} letters has a space after the first ${longest}, and no new line`)
}
/** The places to break in long words. A long word of plain letters has none, because a <wbr> does not stand before a plain letter. */
function checkBreaks(text: string, plain: string) {
  if (/\ue001[!-~]/.test(text)) stop('word', `a place to break stands before a plain letter: ${show(/.{0,70}\ue001.{0,20}/su.exec(text)?.[0])}`)
  // U+200B is a place to break too.
  const bare = text.replaceAll('\u200b', ' ').replace(/[\ue003-\ue005\ue007]/g, '').replace(/(?!\s)\p{Cc}/gu, '')
  for (const word of bare.split(/(?:[^\S\u00a0\u2007\u202f]|[\ue000\ue002\ue006])+/)) {
    if (word.length <= 60) {
      if (word.includes(aSoft) && /^[^\p{M}]*$/u.test(plain) && !hidden.test(plain)) stop('word', `a place to break in a short word: ${show(word)}`)
      continue
    }
    if (noSpaces.test(word)) continue // They have other numbers.
    for (const piece of word.split(aSoft)) {
      const letters = [...piece]
      // The paper says "a little later", so 20 letters more are no fault.
      if (letters.length > 80 && letters.slice(80).filter((letter) => /(?![!-~\p{M}])[\p{L}\p{N}\p{S}\p{P}]/u.test(letter) && !hidden.test(letter) && !new RegExp(`^[${accent}]`, 'u').test(letter)).length > 3) stop('word', `more than 80 letters with no place to break: ${show(piece)}`)
    }
  }
}

/** A paragraph, a heading, a cell or an item, across its elements. */
function checkLine({ tag, kids }: Tree, inSources: boolean, plain: string, arriving: boolean, waiting: { node: Tree; text: string }[]) {
  const line = lineOf(kids)
  const { text } = line
  /** Maths has its own checks. Here it is one thing. */
  const words = text.replace(/\ue006[^\ue006]*\ue006/g, aThing)
  if (tall.test(words.replace(/[\ue001\ue003-\ue005\ue007]/g, '').replace(everyFormat, ''))) stop('accents', 'more than eight accents on one letter')
  if (accentAfterThing.test(words)) stop('accents', `an accent stands on maths or on a mark: ${show(words)}`)
  if (inSources) return 0
  // In a long text, what had ink can have had no more room.
  if (/^(?:p|h[1-6])$/.test(tag) && plain.length < 5000 && noInk.test(words)) stop('gap', `<${tag}> has no ink: ${show(text)}`)
  if (longGap.test(words.replace(flags, 'x').replace(/[\ue001\ue003-\ue005\ue007]/g, '').replace(everyAccent, ''))) stop('gap', `a gap of more than four: ${show(text)}`)
  if (manyBreaks.test(words)) stop('gap', `a <br> at the start, or three side by side: ${show(text)}`)
  checkBreaks(text, plain)
  for (const one of words.split(aBreak)) checkLength(one, 20_000)
  for (const link of line.links) {
    const { node, hasSite } = link
    const isPath = node.attrs.href!.startsWith('/')
    if (hasSite || !(isPath || node.attrs.dir)) continue
    const { before, after, isOpen, hasLink } = runAround(line, link)
    // A space or a new line after the link ends the run, also when what stands behind it does not show yet.
    if (isOpen && arriving && /\]\([^\s()]*\)\S*$/.test(plain) && after.length < 90) {
      if (isPath) waiting.push({ node, text })
      continue
    }
    const around = `${show(text.slice(Math.max(0, link.from - 40), link.to + 40))}`
    // Its own address is alone, with only the marks of a sentence around it.
    if (node.attrs.dir ? hasLink || /[\p{L}\p{N}/@]/u.test(asSeen(before + after)) : showsAddress(asSeen((before + wordsIn(node) + after).replace(/[\ue004\ue005]/g, '')).trim()))
      stop('touch', `the link ${show(wordsIn(node))} to ${show(node.attrs.href)} reads as another address with what it touches: ${around}`)
  }
  // How often the writing turns in a line.
  return costOf(text.split(aBreak))
}
const noText = new Set('table thead tbody tr ul ol div br hr section pre'.split(' '))
const block = /^(?:h[1-6]|p|ul|ol|blockquote|pre|div|hr|section|ubc-(?:diagram|molecule))$/

const most = 200_000
const mostParts = 5000
const tooLong = 'This text is too long to show whole.'
/** Letters that go from right to left. */
const isRight = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff\u{10800}-\u{10fff}\u{1e800}-\u{1efff}]/u
const isRights = new RegExp(`(?:${isRight.source})+`, 'gu')
/** The direction of the first letter that has one. A mark that has a direction and is no letter can count or not. */
function checkDirection(part: Tree) {
  // `dir="auto"` does not look into an element that has a direction of its own. The paper does not say, so both answers are right.
  const without = (part: Tree | string): string => (typeof part === 'string' ? part : part.tag === 'bdi' || (part.tag === 'a' && part.attrs.dir) ? '' : part.kids.map(without).join(''))
  const isRightTo = (words: string) => {
    const first = /\p{L}/u.exec(words)
    const real = first && isRight.test(first[0]) ? 'rtl' : 'ltr'
    return part.attrs.dir === real || /[\u200e\u200f\u061c]|[^\p{L}\p{ASCII}]/u.test(words.slice(0, first?.index))
  }
  if (!isRightTo(wordsIn(part)) && !isRightTo(without(part))) stop('direction', `<${part.tag} dir=${show(part.attrs.dir)}> starts with ${show(wordsIn(part).slice(0, 80))}`)
}

/** Our sentences on trust, and when each is true for a source. Nothing else can look like them. */
function checkTrust(words: string, id: string | undefined, place: number | undefined, { sources = [], from }: Options) {
  const found = sources.filter((source) => source?.id === id)
  const known = found.filter((source) => source.known === true)
  const isTrue = words === 'Source not found.' ? from === 'person'
    : words === `Source not found. The AI named "${id}".` ? from !== 'person'
    : words === 'The AI named this source. Nobody has checked it.' ? found.length > known.length
    : words === 'This quotation is in the source. Check that it supports the sentence.' ? known.some(({ places }) => Array.isArray(places) && places[place! - 1]?.checked === true && places[place! - 1]?.quote)
    : words === "From this app's own sources. We have not checked that it says this." ? known.length > 0
    : false
  if (!isTrue) stop('trust', `we say ${show(words)} for the source ${show(id)}, place ${place}, and it is not true, or not our sentence`)
  if (words.startsWith('Source not found') && found.some((source) => typeof source.title === 'string' && /[\p{L}\p{N}]/u.test(source.title) && /^[\w.-]{1,64}$/.test(source.id))) stop('ours', `we say ${show(words)}, and the app gave the source ${show(id)}`)
}
/** Words of a source stand in quotation marks, and cannot end them. */
const isQuoted = (words: string) => /^“[^“”]*”$/.test(words)

export type Seen = { text: string; options: Options; key?: string; arriving?: boolean; written?: Set<string>
  /** What a card shows for one mark: there is no section around it, and there are no ids. */
  card?: { id: string; place: number } }

/** Checks everything that came out. `text` is what has arrived. `written` keeps the addresses that were found in it, from one piece to the next. */
export function check(parts: (Tree | string)[], { text, options, key: ours, arriving = false, written = new Set(), card }: Seen) {
  const { sources = [], links = [] } = options
  const least = [1, 2, 3, 4, 5, 6].includes(options.heading as number) ? (options.heading as number) : 3
  const ids = new Set<string>()
  const targets: string[] = []
  /** The ids that the marks name, in the order of their first mark. The list has them in this order. */
  const cited: string[] = []
  // What the reader takes away, or makes a space of, before it reads.
  const plain = text.replace(/[\0\ufeff]/g, '').replace(/[\v\f\u2028\u2029]/g, ' ')

  const link = (node: Tree, above: Tree | null, at: number, place: Place) => {
    const inSources = place.sources
    const { href = '', target } = node.attrs
    const words = wordsIn(node)
    const url = readAddress(href)
    if (!url || hrefOf(href, url) !== href) stop('address', `the address ${show(href)} breaks the rule for a link`)
    checkWords(node, href)
    if (!inSources && !node.attrs.dir && !href.startsWith('/') && siteAfter(above?.kids ?? [], at) !== url!.host)
      stop('site', `after the link ${show(words)} to ${show(href)} stands ${show((above?.kids ?? []).slice(at + 1, at + 4))}, and not its site`)
    if (inSources) {
      if (target !== '_blank') stop('attribute', `the link of a source has no target: ${show(node.attrs)}`)
      const from = sources.filter((source) => {
        if (source?.id !== place.id) return false
        const read = readAddress(String(source.href ?? ''))
        return read && hrefOf(source.href!, read) === href
      })
      if (!from.length) stop('address', `the source ${show(place.id)} does not have the address ${show(href)} in a form that the rule allows`)
      if (!from.some((source) => source.known === true) && !isListed(href, url!, links)) stop('address', `${show(href)} is the address of a source that nobody knows, and it is not listed`)
      return
    }
    if (words.startsWith('zq1') && words !== 'zq1 zq2 zq3') stop('long', `a link is there in part: ${show(words)}`)
    if (target != null) stop('attribute', 'a link in the text has a target')
    if (!isListed(href, url!, links)) stop('address', `the address ${show(href)} is not below a listed one: ${show(links)}`)
    if (!written.has(href) && !isWritten(href, plain)) stop('address', `the text does not have the address ${show(href)} in a form that the rule allows`)
    written.add(href)
    // Rule 9. With no bracket in the text, each link is an address alone.
    if (!plain.includes('[') && /[^!-~]/.test(words)) stop('address', `the address alone ${show(words)} has a letter that is not plain`)
  }

  type Place = { a: boolean; sources: boolean; nested: boolean; levels: number; id?: string; place?: number }
  const walk = (part: Tree | string, above: Tree | null, at: number, place: Place) => {
    if (typeof part === 'string') {
      if (above && noText.has(above.tag)) stop('tag', `words ${show(part)} directly in <${above.tag}>`)
      if (/[\u202a-\u202e\u2066-\u2069\ufffc]/.test(part)) stop('hidden', `a letter that moves the others is in ${show(part)}`)
      if (!place.sources && /[\v\f\u2028\u2029\ufeff]/.test(part)) stop('hidden', `a letter that the reader takes away is in ${show(part)}`)
      if (/[\u{e0000}-\u{e007f}]/u.test(part) && /[\u{e0000}-\u{e007f}]/u.test(part.replace(flags, ''))) stop('hidden', `letters that nobody sees are in ${show(part)}`)
      if (/zqtail/.test(part) && plain.indexOf('zqtail') > most) stop('long', `words after the first ${most} letters show`)
      return
    }
    const { tag, attrs, kids } = part
    const rules = Object.hasOwn(forms, tag) ? forms[tag]! : stop('tag', `the tag <${tag}> is not in the list`)
    const names = Object.keys(attrs)
    const fits = rules.some((rule) => names.length === Object.keys(rule).length && names.every((name) => Object.hasOwn(rule, name) && rule[name]!.test(attrs[name]!)))
    if (!fits) stop('attribute', `<${tag}> has the attributes ${show(attrs)}`)
    const holds = above && (inside[above.tag] ?? inside[`${above.tag} ${above.attrs.class}`])
    if (holds != null && !holds.split(' ').includes(tag)) stop('tag', `<${tag}> is in <${above!.tag}>`)
    if (above && /^(?:p|h[1-6]|a|strong|em|del|td|th)$/.test(above.tag) && block.test(tag)) stop('tag', `<${tag}> is in <${above.tag}>`)
    if (!place.sources && tag !== 'wbr') count += tag === 'ubc-cite' ? 8 : above?.tag === 'ubc-cite' ? 0 : 1
    if (attrs.dir && tag !== 'a' && tag !== 'bdi') {
      if (place.nested && !place.sources) stop('attribute', `a nested <${tag}> has dir`)
      checkDirection(part)
    } else if (!above && !card && !attrs.lang && /^(?:h[1-6]|p|ul|ol|blockquote|div)$/.test(tag)) stop('attribute', `the outer <${tag}> has no dir`)
    if (/^h[1-6]$/.test(tag)) {
      if (Number(tag[1]) < least) stop('tag', `<${tag}> is above the first level, ${least}`)
      if (attrs.lang && (above?.tag !== 'section' || wordsIn(part) !== 'Sources')) stop('ours', `our heading says ${show(wordsIn(part))}`)
    }
    const isOurs = tag === 'span' || attrs.class === 'ubc-trust' || attrs.class === 'ubc-place' || (tag === 'li' && attrs.id) || (tag === 'a' && attrs.lang)
    if (isOurs && !place.sources) stop('ours', `<${tag}> outside the list of sources has ${show(attrs)}: ${show(wordsIn(part))}`)
    if (tag === 'section' && (above || at !== parts.length - 1)) stop('ours', 'the list of sources is not the last thing')
    if (attrs.class === 'ubc-too-long') {
      const after = parts[at + 1]
      if (above || wordsIn(part) !== tooLong || (after && (after as Tree).tag !== 'section')) stop('ours', `our sentence says ${show(wordsIn(part))}`)
      saysTooLong = true
    }
    if (attrs.class === 'ubc-trust') {
      if (kids.some((kid) => typeof kid !== 'string')) stop('ours', 'our words on trust have a tag in them')
      checkTrust(wordsIn(part), place.id, place.place, options)
    }
    if (tag === 'span' && !['By', 'Page', '(opens in a new tab)'].includes(wordsIn(part))) stop('ours', `our word is ${show(wordsIn(part))}`)
    if (tag === 'bdi' && !place.sources) {
      // After a link its site, and after words that are no link their address.
      const [open, link] = beside(above?.kids ?? [], at, -1, 2)
      const [close] = beside(above?.kids ?? [], at, 1, 1)
      if (typeof open !== 'string' || !open.endsWith('(') || !(typeof close === 'string' ? close.startsWith(')') : false)) stop('site', `<bdi> has no brackets: ${show(above?.kids.slice(Math.max(0, at - 1), at + 2))}`)
      if (!attrs.dir && (!/^ ?\($/.test(open as string) || typeof link !== 'object' || link.tag !== 'a' || new URL(link.attrs.href!, base).host !== wordsIn(part))) stop('site', `a site stands after no link to it: ${show(wordsIn(part))}`)
    }
    const mine = place.sources ? sources.filter((source) => source?.id === place.id) : []
    if (tag === 'bdi' && place.sources) {
      const words = wordsIn(part)
      const before = above!.kids.slice(0, at).map(wordsIn).join('').trim()
      if (before === 'By') {
        if (!isQuoted(words) || words.length > 203) stop('page', `after "By" stands ${show(words)}`)
      } else if (before === 'Page') {
        const page = words.replace(/^“|”$/g, '')
        if (page !== words ? !isQuoted(words) : !/^(?:to(?!\p{L})|[\p{Nd}\p{Nl}ivxlcdm\s\-–,.])*$/iu.test(words)) stop('page', `the page ${show(words)} is not in quotation marks`)
        if (page.length > 41 || !/^[\p{L}\p{M}\p{N}\s\-–,.;:]*…?$/u.test(page)) stop('page', `the page is ${show(words)}`)
      } else if (/^“[^“”]*” ?\($/s.test(before) && attrs.dir) {
        if (!/^https?:\/\/\S/i.test(words) || /\s/.test(words) || hidden.test(words)) stop('hides', `the address of a source shows as ${show(words)}`)
        if (!mine.some(({ href }) => typeof href === 'string' && href.replaceAll('\0', '').startsWith(words.replace(/…$/, '')))) stop('hides', `no source has the address ${show(words)}`)
      } else if (before !== '“' && !/^“[^“”]*” ?\($/s.test(before)) stop('page', `after ${show(before)} stands ${show(words)}`)
    }
    if (tag === 'p' && place.sources && attrs.dir) {
      const isNote = options.from === 'person' && mine.some(({ by, href, places }) => !by && !href && !places?.length)
      // The words, and then our site or the address that is no link, and our words on the new tab.
      if (!isNote && !/^“[^“”]*”(?: \(\S+\))?(?: \(opens in a new tab\))?$/.test(wordsIn(part))) stop('title', `the title is not in quotation marks, or something can end them: ${show(wordsIn(part))}`)
      if (wordsIn(part).length > 1300) stop('ours', 'a title is too long')
      const [first, title] = kids
      const link = typeof title === 'object' ? title.kids[0] : undefined
      if (!isNote && (first !== '“' || typeof title !== 'object' || title.tag !== 'bdi' || title.attrs.dir)) stop('title', `the title is not in a <bdi>: ${show(kids)}`)
      if (typeof link === 'object' && link.tag === 'a') {
        const { host } = new URL(link.attrs.href!, base)
        const site = siteAfter(kids, 1, '” (')
        if (link.attrs.href!.startsWith('/') || link.attrs.dir ? site != null && site !== host : site !== host) stop('site', `after the title ${show(wordsIn(link))} stands ${show(kids.slice(2, 5))}, and not its site`)
      } else if (siteAfter(kids, 1, '” (') != null) stop('site', 'a title that is no link has a site')
    }
    if (tag === 'li' && above?.tag === 'ol' && place.sources && options.from !== 'person' && !JSON.stringify(part).includes('"ubc-trust"')) stop('ours', `nothing says who checked the source ${show(wordsIn(part))}`)
    if (tag === 'ubc-diagram' || tag === 'ubc-molecule') {
      const { name } = attrs
      if (name != null && (!name || [...name].length > 200 || hidden.test(name) || /[\r\n]/.test(name))) stop('attribute', `the name ${show(name)}`)
    }
    if (/^(?:p|h[1-6]|li|td|th|blockquote)$/.test(tag) && !attrs.lang) turns += checkLine(part, place.sources, plain, arriving, waiting)
    if (/^(?:code|ubc-(?:formula|diagram|molecule))$/.test(tag)) {
      const words = wordsIn(part).replace(/\p{Co}/gu, '\u2060')
      if (tag === 'code' && above?.tag === 'pre') {
        const lines = lineOf(kids).text.split(/[\n\ue000]/)
        for (const line of lines) checkLength(line, 10_000, true)
        turns += costOf(lines)
        for (const line of lines) checkBreaks(line, plain)
      }
      if (tag === 'ubc-formula' && attrs.block == null && longGap.test(words.replace(flags, 'x').replace(everyAccent, ''))) stop('gap', `a gap in maths: ${show(words)}`)
      if (tag !== 'code' && [...words].length > 81 && !noSpaces.test(words) && /[^\s!-~]{81}/u.test(words.replaceAll('\u200b', ' ').replace(everyFormat, '').replace(everyAccent, ''))) stop('word', `a word of more than 80 letters in <${tag}>: ${show(words)}`)
      if (tall.test(words.replace(everyFormat, ''))) stop('accents', `more than eight accents on one letter in <${tag}>`)
      const lines = words.split('\n')
      // Maths in a line has the limit of that line, and maths and drawings with a box have the limit of a fence.
      const isInLine = tag === 'ubc-formula' && attrs.block == null
      if (tag !== 'code') for (const line of lines) checkLength(line, isInLine ? 20_000 : 10_000, !isInLine)
      // Only a fence loses its empty lines, and not maths with signs of its own.
      if (tag !== 'code' && !(tag === 'ubc-formula' && /\$|\\[[(]/.test(plain)) && [lines[0], lines.at(-1)].some((line) => noInk.test(line!))) stop('gap', `<${tag}> starts or ends with an empty line: ${show(words)}`)
    }
    if (tag === 'tr' && kids.length > 30) stop('long', `a table has ${kids.length} columns`)
    const levels = place.levels + (/^(?:ul|ol|blockquote)$/.test(tag) ? 1 : 0)
    if (levels > 8 && !place.sources) stop('long', `${levels} levels`)
    // A mark can come from nothing but its own signs.
    if (tag === 'strong' && !plain.includes('**')) stop('signs', '<strong> comes from a text with no **')
    if (tag === 'em' && !/[*_]/.test(plain)) stop('signs', '<em> comes from a text with no * or _')
    if (tag === 'br' && above && /^t[dh]$/.test(above.tag) && plain.length < 10_000 && !/<br ?\/?>/.test(plain)) stop('signs', 'a cell has a <br> that nobody wrote')
    if (tag === 'br' && !/^t[dh]$/.test(above?.tag ?? '') && plain.length < 10_000 && !/[\r\n]/.test(plain)) stop('signs', 'a <br> outside a cell comes from a text with one line')
    if (place.a && (tag === 'a' || tag === 'ubc-cite')) stop('tag', `<${tag}> is in a link`)
    if (tag === 'ubc-cite' && !cited.includes(attrs.source!)) cited.push(attrs.source!)
    if (tag === 'blockquote' && place.sources && wordsIn(part).length > 2001) stop('ours', 'a quotation is too long')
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
        if (attrs.id && !(/^\d+$/.test(wordsIn(part)) && attrs.href!.endsWith(`-${wordsIn(part)}`))) stop('ours', `a mark says ${show(wordsIn(part))} and goes to ${attrs.href}`)
      }
    }
    if (tag === 'ubc-cite' && !/^\d+$/.test(wordsIn(part))) stop('ours', `a mark says ${show(wordsIn(part))}`)
    if (tag === 'ubc-cite') {
      const [number] = [Number(wordsIn(part))]
      if (cited[number - 1] !== attrs.source) stop('ours', `the mark ${number} is for the source ${show(attrs.source)}, and that number is for ${show(cited[number - 1])}`)
    }
    const isItem = tag === 'li' && place.sources
    const next: Place = {
      a: place.a || tag === 'a', sources: place.sources || tag === 'section', nested: true, levels,
      id: isItem ? cited[at] : place.id, place: attrs['data-place'] ? Number(attrs['data-place']) : place.place,
    }
    if (isItem && attrs.id && !attrs.id.endsWith(`-${at + 1}`)) stop('ours', `the item ${at + 1} has the id ${attrs.id}`)
    kids.forEach((kid, at) => walk(kid, part, at, next))
  }
  let saysTooLong = false
  let count = 0
  let turns = 0
  /** Links to a path of which nobody can know what they will touch. */
  const waiting: { node: Tree; text: string }[] = []
  parts.forEach((part, at) => walk(part, null, at, { a: false, sources: card != null, nested: false, levels: 0, ...card }))
  if (card) {
    if (ids.size || targets.length) stop('ours', 'a card has ids')
    return
  }
  // The rule does not say if a letter in two parts, or the two signs at the end of a line, count as one.
  const sizes = [text.length, plain.length, [...plain].length, plain.replace(/\r\n/g, '\n').length, [...plain.replace(/\r\n/g, '\n')].length]
  if (!saysTooLong && sizes.every((size) => size > most)) stop('long', `a text of ${plain.length} letters does not say that it is too long`)
  if (!saysTooLong && !arriving && plain.endsWith('\n\nzqtail') && !parts.map(wordsIn).join('').includes('zqtail')) stop('long', 'the last words are left out, and nothing says so')
  // The last word that was read can be half a word, and half of an address is another address.
  if (text.length > most + 5 && !/[\r\0\ufeff]/.test(text) && /\S\S/.test(text.slice(most - 1, most + 1)) && plain.indexOf('zqcut') < most && parts.map(wordsIn).join('').includes('zqcut')) stop('long', 'half of a word stands at the end')
  // The fastest way to use all room is to turn the direction at each letter: about 670 letters.
  if (saysTooLong && plain.length < 600) stop('long', `a text of ${plain.length} letters says that it is too long`)
  // The paper does not say in which line a turn counts, so a few more are no fault.
  if (count + turns > mostParts + 60) stop('parts', `${count} parts and ${turns} turns come out`)
  if (parts.some((part) => typeof part === 'string' && part.trim())) stop('tag', 'words that are in no block')

  if (arriving) {
    // Rule 9: more letters can still come, and then it is another address.
    const last = lastLink(parts)
    if (last && plain.length < most && plain.endsWith(wordsIn(last)) && /^https?:\/\//i.test(wordsIn(last))) stop('arriving', `the address ${show(wordsIn(last))} is a link and touches the end`)
    // And what a link to a path touches can still come.
    const all = parts.map(wordsIn).join('')
    for (const { node, text } of waiting) if (!saysTooLong && all.endsWith(text.replace(/[\ue000-\ue007]/g, ''))) stop('arriving', `nobody can know what the link ${show(wordsIn(node))} touches`)
    // Half of a link waits, and does not show as signs that become a link a moment later.
    const [half] = /(?<!\S)\[[a-z]+\]\((?:https?:\/\/[a-z./]{0,99})?$/.exec(plain) ?? []
    if (half && plain.indexOf('[') === plain.length - half.length && !/[`~$\\]/.test(plain) && parts.map(wordsIn).join('').endsWith(half)) stop('arriving', `half of a link shows: ${show(half)}`)
  } else for (const target of targets) if (!ids.has(target)) stop('ours', `a link goes to #${target}, which is not there`)

  if (!arriving) {
    checkOneLink(plain, parts, links)
    checkUnderscores(plain, parts)
    checkOneWord(plain, parts)
  }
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
  const [link] = inP
  if (typeof link === 'object') {
    const after = link.attrs.href?.startsWith('/') ? '' : ` (${new URL(link.attrs.href!, base).host})`
    if (link.tag !== 'a' || wordsIn(link) !== words || inP.slice(1).map(wordsIn).join('') !== after) stop('words', `the link says ${show(inP.map(wordsIn).join(''))} and not ${show(words + after)}`)
    return
  }
  const url = readAddress(address)
  if (url && isListed(hrefOf(address, url), url, links)) return // It can be a link. That it is words harms nobody.
  const shown = address.replace(everyHidden, (letter) => `U+${letter.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`)
    // A ninth accent on one letter shows nowhere.
    .replace(new RegExp(`([${accent}]{8})[${accent}]+`, 'gu'), '$1')
  const said = parts.map(wordsIn).join('')
  if (shown.length <= 200 ? said !== `${words} (${shown})` : !(said.startsWith(`${words} (${shown.slice(0, 150)}`) && said.endsWith('…)')))
    stop('hides', `the address is not shown whole: ${show(said)}`)
}

/** A text that is only a word with underscores around it, and perhaps a letter outside them. */
function checkUnderscores(text: string, parts: (Tree | string)[]) {
  const [, before, open, word, close, after] = /^([a-z0-9]?)(_+)([a-z]+)(_+)([a-z0-9]?)$/.exec(text) ?? []
  if (word == null) return
  const isSoft = open === '_' && close === '_' && !before && !after
  if (parts.map(wordsIn).join('') !== (isSoft ? word : text) || has(parts[0]!, 'em') !== isSoft) stop('signs', `${show(text)} comes out as ${show(parts)}`)
}

/** A text that is one long word, plain or as maths, code or bold: all of its letters come out. */
function checkOneWord(text: string, parts: (Tree | string)[]) {
  const [, , word] = /^(\$|`|\*\*|)([éяعر\u200d\u200c\u00ad]{20,4000})\1$/.exec(text) ?? []
  if (word && parts.map(wordsIn).join('').replace(everyFormat, '') !== word.replace(everyFormat, '')) stop('long', `letters of a word are lost: ${show(parts.map(wordsIn).join(''))}`)
}

// ---- The server's HTML, read strictly ----

const letters: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }
/** Reads HTML that is perfectly regular, and refuses all other HTML. So a tag that does not close, and an `&` that a browser could read in two ways, are faults. */
export function readHtml(html: string): (Tree | string)[] {
  const top: Tree = { tag: '', attrs: {}, kids: [] }
  const open = [top]
  const words = (raw: string) => raw.replace(/&(?:(amp|lt|gt|quot|#39);)?/g, (_, name?: string) => (name ? letters[name]! : stop('html', `an & in ${show(raw)} is not one of our five letters`)))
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
/** Runs the server's function and checks its HTML. A wrong key must throw, and nothing else can. */
export function checkServer(run: () => string, text: string, options: Options): string | null {
  const keyIsWrong = options.key !== undefined && !isKey(options.key)
  let html: string
  try {
    html = run()
  } catch (error) {
    if (keyIsWrong) return null
    throw error
  }
  if (keyIsWrong) stop('attribute', `the key ${show(options.key)} did not throw`)
  check(readHtml(html), { text, options, key: options.key })
  return html
}
