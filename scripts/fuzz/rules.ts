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

const files = new Set('pdf doc docx ppt pptx xls xlsx csv txt htm html js'.split(' '))
/** Rule 7: the words of a link do not show an address that is not the real one, and somebody can see them. */
function checkWords(words: string, href: string) {
  const clean = words.normalize('NFKC').replace(everyHidden, '').trim()
  if (!clean) stop('words', `nobody can see the words ${show(words)} of the link to ${show(href)}`)
  const names = clean.match(/[\p{L}\p{N}\p{M}_-]+(?:\.[\p{L}\p{N}\p{M}_-]+)+/gu) ?? []
  const isName = (name: string) => {
    const end = name.split('.').at(-1)!.toLowerCase()
    return /^(?:[\p{L}\p{M}]{2,}|xn--.+)$/u.test(end) && !files.has(end)
  }
  if (!/:\/\/|www\./i.test(clean) && !/(?<!\d)\d{1,3}(?:\.\d{1,3}){3}(?!\d)/.test(clean) && !names.some(isName)) return
  // A name can be in capitals. A path cannot, because it is then another page.
  const lower = (address: string) => address.replace(/^(?:https?:\/\/)?[^/?#]*/i, (site) => site.toLowerCase())
  const reads = [clean]
  // `ubc.test:/a` and `ubc.test/a` are one address, and the link has the second.
  for (const whole of [clean, `${href.split(':')[0]}://${clean}`]) try { reads.push(new URL(whole).href) } catch { /* It is no address. */ }
  if (clean.startsWith('/')) {
    const page = readAddress(clean)
    if (page) reads.push(hrefOf(clean, page))
  }
  const real = lower(href)
  if (!reads.some((read) => [real, real.replace(/^https?:\/\//, '')].some((whole) => {
    const start = lower(read)
    return whole.startsWith(start) && (/[/?#]$/.test(start) || /^(?:[/?#]|$)/.test(whole.slice(start.length)))
  }))) stop('words', `the words ${show(words)} show another address than ${show(href)}`)
}

// ---- The list of what can come out ----

const none = {}
const isAuto = { dir: /^auto$/ }
const isEnglish = { lang: /^en$/ }
const key = String.raw`[\w-]{1,64}`
const nth = '(?:, (?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth))?'
const isRel = /^noopener noreferrer nofollow$/
type Rule = Record<string, RegExp>
const tableBox: Rule = { dir: /^auto$/, class: /^table-scroll$/, role: /^region$/, tabindex: /^0$/, 'aria-label': /^Table$/ }
/** The attributes that each tag can have. Where a tag has more than one form, each form is whole: no attribute of one goes with another. */
const forms: Record<string, Rule[]> = {
  ...Object.fromEntries(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map((tag) => [tag, [isAuto, isEnglish]])),
  p: [isAuto, isEnglish], ul: [isAuto], blockquote: [isAuto], ol: [{ ...isAuto, start: /^(?:0|[1-9]\d{0,8})$/ }], li: [{ id: new RegExp(`^source-${key}-[1-9]\\d*$`) }],
  ...Object.fromEntries('br hr strong em del code table thead tbody tr td'.split(' ').map((tag) => [tag, [none]])),
  th: [{ scope: /^col$/ }], pre: [{ 'data-language': /^[\w+#.-]{1,40}$/ }], div: [tableBox],
  a: [
    { href: /^/, rel: isRel }, { href: /^/, rel: isRel, target: /^_blank$/ },
    { id: new RegExp(`^cite-${key}-[1-9]\\d*$`), href: new RegExp(`^#source-${key}-[1-9]\\d*$`) },
    { href: new RegExp(`^#cite-${key}-[1-9]\\d*$`), 'aria-label': new RegExp(`^Back to mark [1-9]\\d*${nth}$`), lang: /^en$/ },
  ],
  'ubc-cite': [{ source: /^[\w.-]{1,64}$/, place: /^[1-9]\d{0,2}$/ }],
  'ubc-formula': [{ block: /^$/ }],
  'ubc-diagram': [{ name: /^/ }], 'ubc-molecule': [{ name: /^/ }],
  section: [{ class: /^ubc-sources$/ }],
}
/** These are never without all of their attributes. */
const whole = new Set(['a', 'th', 'section'])
/** What can be in a tag, where HTML or the list says so. */
const inside: Record<string, string> = {
  pre: 'code', table: 'thead tbody', thead: 'tr', tbody: 'tr', tr: 'th td', ul: 'li', ol: 'li', div: 'table',
  code: '', 'ubc-formula': '', 'ubc-diagram': '', 'ubc-molecule': '', br: '', hr: '', 'ubc-cite': 'a',
}
const noText = new Set('table thead tbody tr ul ol div br hr section pre'.split(' '))
const block = /^(?:h[1-6]|p|ul|ol|blockquote|pre|div|hr|section|ubc-(?:diagram|molecule))$/

export type Seen = { text: string; options: Options; key?: string; arriving?: boolean; written?: Set<string> }

/** Checks everything that came out. `text` is what has arrived. `written` keeps the addresses that were found in it, from one piece to the next. */
export function check(parts: (Tree | string)[], { text, options, key: ours, arriving = false, written = new Set() }: Seen) {
  const { sources = [], links = [] } = options
  const least = [1, 2, 3, 4, 5, 6].includes(options.heading as number) ? (options.heading as number) : 3
  const ids = new Set<string>()
  const targets: string[] = []
  // The reader takes a zero byte away before it reads.
  const plain = text.replaceAll('\0', '')

  const link = (node: Tree, inSources: boolean) => {
    const { href = '', target } = node.attrs
    const words = wordsIn(node)
    const url = readAddress(href)
    if (!url || hrefOf(href, url) !== href) stop('address', `the address ${show(href)} breaks the rule for a link`)
    checkWords(words, href)
    if (inSources) {
      if (target !== '_blank') stop('attribute', `the link of a source has no target: ${show(node.attrs)}`)
      const from = sources.filter((source) => {
        const read = readAddress(String(source.href ?? ''))
        return read && hrefOf(source.href!, read) === href
      })
      if (!from.length) stop('address', `no source has the address ${show(href)} in a form that the rule allows`)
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

  const walk = (part: Tree | string, above: Tree | null, place: { a: boolean; sources: boolean; nested: boolean }) => {
    if (typeof part === 'string') {
      if (above && noText.has(above.tag)) stop('tag', `words ${show(part)} directly in <${above.tag}>`)
      return
    }
    const { tag, attrs, kids } = part
    const rules = Object.hasOwn(forms, tag) ? forms[tag]! : stop('tag', `the tag <${tag}> is not in the list`)
    const names = Object.keys(attrs)
    const fits = rules.some((rule) => names.every((name) => Object.hasOwn(rule, name) && rule[name]!.test(attrs[name]!)) && (!whole.has(tag) || names.length === Object.keys(rule).length))
    if (!fits) stop('attribute', `<${tag}> has the attributes ${show(attrs)}`)
    if (above && Object.hasOwn(inside, above.tag) && !inside[above.tag]!.split(' ').includes(tag)) stop('tag', `<${tag}> is in <${above.tag}>`)
    if (above && /^(?:p|h[1-6]|a|strong|em|del|td|th)$/.test(above.tag) && block.test(tag)) stop('tag', `<${tag}> is in <${above.tag}>`)
    if (/^(?:p|h[1-6])$/.test(tag) && attrs.dir && place.nested && !place.sources) stop('attribute', `a nested <${tag}> has dir`)
    if (/^(?:p|h[1-6]|a)$/.test(tag) && attrs.lang && !place.sources) stop('ours', `<${tag} lang="en"> is outside the list of sources: ${show(wordsIn(part))}`)
    if (/^h[1-6]$/.test(tag)) {
      if (Number(tag[1]) < least) stop('tag', `<${tag}> is above the first level, ${least}`)
      if (attrs.lang && wordsIn(part) !== 'Sources') stop('ours', `our heading says ${show(wordsIn(part))}`)
    }
    if (tag === 'li' && attrs.id && !place.sources) stop('attribute', 'an id on <li> outside the list of sources')
    if (tag === 'section' && (above || part !== parts.at(-1))) stop('ours', 'the list of sources is not the last thing')
    if (tag === 'ubc-diagram' || tag === 'ubc-molecule') {
      const { name } = attrs
      if (name != null && (!name || [...name].length > 200 || hidden.test(name) || /[\r\n]/.test(name))) stop('attribute', `the name ${show(name)}`)
    }
    if (place.a && (tag === 'a' || tag === 'ubc-cite')) stop('tag', `<${tag}> is in a link`)
    if (tag === 'p' && place.sources && attrs.lang) {
      const words = wordsIn(part)
      if (kids.some((kid) => typeof kid !== 'string')) stop('ours', 'our words on trust have a tag in them')
      if (words.length > 200) stop('ours', `our words on trust are too long: ${show(words)}`)
      if (/quotation is in the source/.test(words) && !sources.some((source) => source.known === true && source.places?.some((one) => one.checked === true)))
        stop('ours', `nobody checked a quotation, and we say ${show(words)}`)
      if (/this app's own sources/.test(words) && !sources.some((source) => source.known === true)) stop('ours', `the app knows no source, and we say ${show(words)}`)
    }
    if (tag === 'blockquote' && place.sources && wordsIn(part).length > 2001) stop('ours', 'a quotation is too long')
    if (attrs.id) {
      if (ids.has(attrs.id)) stop('attribute', `the id ${show(attrs.id)} is there twice`)
      ids.add(attrs.id)
      const [, found] = /^(?:cite|source)-(.*)-\d+$/.exec(attrs.id)!
      if (found !== ours) stop('attribute', `the id ${show(attrs.id)} is not made from the key ${show(ours)}`)
    }
    if (tag === 'a') {
      if (attrs.rel) link(part, place.sources)
      else {
        targets.push(attrs.href!.slice(1))
        if (attrs.id ? above?.tag !== 'ubc-cite' : !place.sources) stop('ours', `a link of ours is in <${above?.tag}>`)
        if (attrs.id && !(/^\d+$/.test(wordsIn(part)) && attrs.href!.endsWith(`-${wordsIn(part)}`))) stop('ours', `a mark says ${show(wordsIn(part))} and goes to ${attrs.href}`)
      }
    }
    if (tag === 'ubc-cite' && !/^\d+$/.test(wordsIn(part))) stop('ours', `a mark says ${show(wordsIn(part))}`)
    const next = { a: place.a || tag === 'a', sources: place.sources || tag === 'section', nested: true }
    for (const kid of kids) walk(kid, part, next)
  }
  for (const part of parts) walk(part, null, { a: false, sources: false, nested: false })
  if (parts.some((part) => typeof part === 'string' && part.trim())) stop('tag', 'words that are in no block')

  if (arriving) {
    // Rule 9: more letters can still come, and then it is another address.
    const last = lastLink(parts)
    if (last && plain.endsWith(wordsIn(last)) && /^https?:\/\//i.test(wordsIn(last))) stop('arriving', `the address ${show(wordsIn(last))} is a link and touches the end`)
    // Half of a link waits, and does not show as signs that become a link a moment later.
    const [half] = /(?<!\S)\[[a-z]+\]\((?:https?:\/\/[a-z./]{0,99})?$/.exec(plain) ?? []
    if (half && plain.indexOf('[') === plain.length - half.length && !/[`~$\\]/.test(plain) && parts.map(wordsIn).join('').endsWith(half)) stop('arriving', `half of a link shows: ${show(half)}`)
  } else for (const target of targets) if (!ids.has(target)) stop('ours', `a link goes to #${target}, which is not there`)

  if (!arriving) checkOneLink(plain, parts, links)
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
  if (inP.length === 1 && typeof inP[0] !== 'string') {
    if (wordsIn(inP[0]!) !== words) stop('words', `the link says ${show(wordsIn(inP[0]!))} and not ${show(words)}`)
    return
  }
  const url = readAddress(address)
  if (url && isListed(hrefOf(address, url), url, links)) return // It can be a link. That it is words harms nobody.
  const shown = address.replace(everyHidden, (letter) => `U+${letter.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`)
  const said = parts.map(wordsIn).join('')
  if (shown.length <= 200 ? said !== `${words} (${shown})` : !(said.startsWith(`${words} (${shown.slice(0, 150)}`) && said.endsWith('…)')))
    stop('hides', `the address is not shown whole: ${show(said)}`)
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
