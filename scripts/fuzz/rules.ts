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

/** What nobody can see. U+2800 is a letter of braille with no dots. */
const hidden = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u2800]/u
const everyHidden = new RegExp(hidden, 'gu')
const has = (part: Tree | string, tag: string): boolean => typeof part !== 'string' && (part.tag === tag || part.kids.some((kid) => has(kid, tag)))
export const wordsIn = (part: Tree | string): string => (typeof part === 'string' ? part : part.kids.map(wordsIn).join(''))

// ---- An address ----

const base = 'https://site.invalid'
const notInAddress = /[\s\\"<>^{|}[\]`\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}\u2800]/u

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
/** Rule 7. It returns whether the words are the link's own address. If they are not, our words after the link say its site. */
function checkWords(link: Tree, href: string) {
  const words = wordsIn(link)
  const clean = words.normalize('NFKC').replace(everyHidden, '').trim()
  if ([words.replace(everyHidden, '').trim(), clean].some((each) => isOwnAddress(each, href))) return true
  if (!/[^\s\p{M}]/u.test(clean)) stop('words', `nobody can see the words ${show(words)} of the link to ${show(href)}`)
  if (has(link, 'ubc-formula')) stop('words', `there is maths in the words of the link to ${show(href)}`)
  const names = clean.match(/[\p{L}\p{N}\p{M}_-]+(?:\.[\p{L}\p{N}\p{M}_-]+)+/gu) ?? []
  if (/:\/\/|www\./i.test(clean) || /(?<!\d)\d{1,3}(?:\.\d{1,3}){3}(?!\d)/.test(clean) || names.some(isName) || /^\/\w/.test(clean))
    stop('words', `the words ${show(words)} show another address than ${show(href)}`)
  return false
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
  p: [none, dir, lang, { class: /^ubc-trust$/, ...lang }], ul: [none, dir], blockquote: [none, dir],
  ol: [none, dir, { start: /^(?:0|[1-9]\d{0,8})$/ }, { ...dir, start: /^(?:0|[1-9]\d{0,8})$/ }], li: [none, { id: new RegExp(`^source-${key}-[1-9]\\d*$`) }],
  ...Object.fromEntries('br hr strong em del code table thead tbody tr td bdi'.split(' ').map((tag) => [tag, [none]])),
  th: [{ scope: /^col$/ }], pre: [none, { 'data-language': /^[\w+#.-]{1,40}$/ }], span: [lang],
  div: [
    ...[none, dir].map((more) => ({ ...more, class: /^table-scroll$/, role: /^region$/, tabindex: /^0$/, 'aria-label': /^Table$/ })),
    { class: /^ubc-place$/, 'data-place': /^[1-9]\d{0,2}$/ },
  ],
  a: [
    { href: /^/, rel: isRel }, { href: /^/, rel: isRel, target: /^_blank$/ },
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
  pre: 'code', table: 'thead tbody', thead: 'tr', tbody: 'tr', tr: 'th td', ul: 'li', ol: 'li', 'div table-scroll': 'table', 'div ubc-place': 'p blockquote', section: 'h1 h2 h3 h4 h5 h6 ol',
  code: '', 'ubc-formula': '', 'ubc-diagram': '', 'ubc-molecule': '', br: '', hr: '', 'ubc-cite': 'a', span: '', bdi: '',
}
/** Tags with the letters of the line around them. Bold, italic and code have others, and no browser puts an accent on a letter of another font. */
const inLine = new Set('a del span bdi'.split(' '))
/** The words of a line. What is no part of it, such as maths or a new line, ends a run of letters. */
const lineOf = (part: Tree | string): string => (typeof part === 'string' ? part : inLine.has(part.tag) ? part.kids.map(lineOf).join('') : '\n')
const noText = new Set('table thead tbody tr ul ol div br hr section pre'.split(' '))
const block = /^(?:h[1-6]|p|ul|ol|blockquote|pre|div|hr|section|ubc-(?:diagram|molecule))$/

const most = 200_000
const tooLong = 'This text is too long to show whole.'
/** Letters that go from right to left. */
const isRight = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff\u{10800}-\u{10fff}\u{1e800}-\u{1efff}]/u
/** The direction of the first letter that has one. A mark that has a direction and is no letter can count or not. */
function checkDirection(part: Tree) {
  const words = wordsIn(part)
  const first = /\p{L}/u.exec(words)
  const real = first && isRight.test(first[0]) ? 'rtl' : 'ltr'
  if (part.attrs.dir !== real && !/[\u200e\u200f\u061c]|[^\p{L}\p{ASCII}]/u.test(words.slice(0, first?.index))) stop('direction', `<${part.tag} dir=${show(part.attrs.dir)}> starts with ${show(words.slice(0, 80))}`)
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
  // The reader takes a zero byte away before it reads.
  const plain = text.replaceAll('\0', '')

  const link = (node: Tree, above: Tree | null, at: number, place: Place) => {
    const inSources = place.sources
    const { href = '', target } = node.attrs
    const words = wordsIn(node)
    const url = readAddress(href)
    if (!url || hrefOf(href, url) !== href) stop('address', `the address ${show(href)} breaks the rule for a link`)
    if (!checkWords(node, href) && !href.startsWith('/')) {
      const next = above?.kids[at + 1]
      const after = typeof next === 'string' ? next.replace(/^”/, inSources ? '' : '”') : ''
      if (!after.startsWith(` (${url!.host})`)) stop('site', `after the link ${show(words)} to ${show(href)} stands ${show(after.slice(0, 80))}, and not its site`)
    }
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
    if (attrs.dir) {
      if (place.nested && !place.sources) stop('attribute', `a nested <${tag}> has dir`)
      checkDirection(part)
    } else if (!above && !card && !attrs.lang && /^(?:h[1-6]|p|ul|ol|blockquote|div)$/.test(tag)) stop('attribute', `the outer <${tag}> has no dir`)
    if (/^h[1-6]$/.test(tag)) {
      if (Number(tag[1]) < least) stop('tag', `<${tag}> is above the first level, ${least}`)
      if (attrs.lang && (above?.tag !== 'section' || wordsIn(part) !== 'Sources')) stop('ours', `our heading says ${show(wordsIn(part))}`)
    }
    const isOurs = tag === 'span' || tag === 'bdi' || attrs.class === 'ubc-trust' || attrs.class === 'ubc-place' || (tag === 'li' && attrs.id) || (tag === 'a' && attrs.lang)
    if (isOurs && !place.sources) stop('ours', `<${tag}> outside the list of sources has ${show(attrs)}: ${show(wordsIn(part))}`)
    if (tag === 'section' && (above || at !== parts.length - 1)) stop('ours', 'the list of sources is not the last thing')
    if (tag === 'p' && attrs.lang && !attrs.class) {
      const after = parts[at + 1]
      if (above || wordsIn(part) !== tooLong || (after && (after as Tree).tag !== 'section')) stop('ours', `<p lang="en"> says ${show(wordsIn(part))}`)
      saysTooLong = true
    }
    if (attrs.class === 'ubc-trust') {
      if (kids.some((kid) => typeof kid !== 'string')) stop('ours', 'our words on trust have a tag in them')
      checkTrust(wordsIn(part), place.id, place.place, options)
    }
    if (tag === 'span' && !['By', 'Page', '(opens in a new tab)'].includes(wordsIn(part))) stop('ours', `our word is ${show(wordsIn(part))}`)
    if (tag === 'bdi') {
      const words = wordsIn(part)
      const before = above!.kids.slice(0, at).map(wordsIn).join('').trim()
      if (before === 'By' ? !isQuoted(words) || words.length > 203 : before !== 'Page') stop('page', `after ${show(before)} stands ${show(words)}`)
      if (before === 'Page') {
        const page = words.replace(/^“|”$/g, '')
        if (page !== words ? !isQuoted(words) : words.length > 12 || !/\p{N}/u.test(words)) stop('page', `the page ${show(words)} is not in quotation marks`)
        if (page.length > 41 || !/^[\p{L}\p{M}\p{N}\s\-–,.;:]*…?$/u.test(page)) stop('page', `the page is ${show(words)}`)
      }
    }
    if (tag === 'p' && place.sources && attrs.dir) {
      const mine = sources.filter((source) => source?.id === place.id)
      const isNote = options.from === 'person' && mine.some(({ by, href, places }) => !by && !href && !places?.length)
      // The words, and then our site or the address that is no link, and our words on the new tab.
      if (!isNote && !/^“[^“”]*”(?: \(.*\))?(?: \(opens in a new tab\))?$/s.test(wordsIn(part))) stop('title', `the title is not in quotation marks, or something can end them: ${show(wordsIn(part))}`)
      if (wordsIn(part).length > 1300) stop('ours', 'a title is too long')
    }
    if (tag === 'li' && above?.tag === 'ol' && place.sources && options.from !== 'person' && !JSON.stringify(part).includes('"ubc-trust"')) stop('ours', `nothing says who checked the source ${show(wordsIn(part))}`)
    if (tag === 'ubc-diagram' || tag === 'ubc-molecule') {
      const { name } = attrs
      if (name != null && (!name || [...name].length > 200 || hidden.test(name) || /[\r\n]/.test(name))) stop('attribute', `the name ${show(name)}`)
    }
    // Firefox puts the accents in a <del> on top of the ones before it, so they count together.
    if (!inLine.has(tag) && /\p{Mn}{9}/u.test(kids.map(lineOf).join(''))) stop('accents', 'more than eight accents on one letter')
    if (tag === 'tr' && kids.length > 30) stop('long', `a table has ${kids.length} columns`)
    const levels = place.levels + (/^(?:ul|ol|blockquote)$/.test(tag) ? 1 : 0)
    if (levels > 8 && !place.sources) stop('long', `${levels} levels`)
    // A mark can come from nothing but its own signs.
    if (tag === 'strong' && !plain.includes('**')) stop('signs', '<strong> comes from a text with no **')
    if (tag === 'em' && !/[*_]/.test(plain)) stop('signs', '<em> comes from a text with no * or _')
    if (tag === 'br' && above && /^t[dh]$/.test(above.tag) && !/<br ?\/?>/.test(plain)) stop('signs', 'a cell has a <br> that nobody wrote')
    if (tag === 'br' && !/^t[dh]$/.test(above?.tag ?? '') && !/[\r\n]/.test(plain)) stop('signs', 'a <br> outside a cell comes from a text with one line')
    if (tag === 'br' && above) {
      if ([1, 2].every((more) => (above.kids[at + more] as Tree | undefined)?.tag === 'br')) stop('long', 'three <br> side by side')
    }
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
  parts.forEach((part, at) => walk(part, null, at, { a: false, sources: card != null, nested: false, levels: 0, ...card }))
  if (card) {
    if (ids.size || targets.length) stop('ours', 'a card has ids')
    return
  }
  // The rule does not say if a letter in two parts, or the two signs at the end of a line, count as one.
  const sizes = [plain.length, [...plain].length, plain.replace(/\r\n/g, '\n').length, [...plain.replace(/\r\n/g, '\n')].length]
  if (sizes.every((size) => (size > most) !== saysTooLong)) stop('long', `a text of ${plain.length} letters ${saysTooLong ? 'says' : 'does not say'} that it is too long`)
  if (parts.some((part) => typeof part === 'string' && part.trim())) stop('tag', 'words that are in no block')

  if (arriving) {
    // Rule 9: more letters can still come, and then it is another address.
    const last = lastLink(parts)
    if (last && plain.length < most && plain.endsWith(wordsIn(last)) && /^https?:\/\//i.test(wordsIn(last))) stop('arriving', `the address ${show(wordsIn(last))} is a link and touches the end`)
    // Half of a link waits, and does not show as signs that become a link a moment later.
    const [half] = /(?<!\S)\[[a-z]+\]\((?:https?:\/\/[a-z./]{0,99})?$/.exec(plain) ?? []
    if (half && plain.indexOf('[') === plain.length - half.length && !/[`~$\\]/.test(plain) && parts.map(wordsIn).join('').endsWith(half)) stop('arriving', `half of a link shows: ${show(half)}`)
  } else for (const target of targets) if (!ids.has(target)) stop('ours', `a link goes to #${target}, which is not there`)

  if (!arriving) {
    checkOneLink(plain, parts, links)
    checkUnderscores(plain, parts)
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
  if (words == null || address == null || address.length > 2000) return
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
    .replace(/(\p{M}{8})\p{M}+/gu, '$1')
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
      if (tag !== 'br' && tag !== 'hr') open.push(node)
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
