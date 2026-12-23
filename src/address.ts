// The rule for a link. An address that is not a link is words.
import { el, hidden, isBlank, kidsOf, tagOf, withoutHidden, wordsOf, type Part } from './part.ts'

export type Address = { site: string; path: string; href: string }

/**
 * Reads an address that a link may have, or nothing. It must start with a site, `https://ubc.ca`, or with one `/`. The path has no step up,
 * no empty step, and no code for a character that a server could read as a part of a path. So the address that we compare is the one that
 * the browser asks for, and the one that the server gets.
 */
export function readAddress(address: unknown): Address | undefined {
  if (typeof address !== 'string' || address.length > 2000 || /[\s\\"<>^`{|}[\]]/.test(address) || address !== withoutHidden(address)) return
  const [, site, path = ''] = /^(https?:\/\/[a-z\d.:-]+)?([^?#]*)/i.exec(address)!
  if (site ? path && path[0] !== '/' : path[0] !== '/') return
  if (/\/\/|\/\.{1,2}(?!\w)|%(?:[01]|2[ef5]|5c|7f)/i.test(path)) return
  try {
    const url = new URL(address, 'https://site.invalid')
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.pathname.startsWith('//')) return
    return { site: site ? url.origin : '', path: url.pathname, href: site ? url.href : url.pathname + url.search + url.hash }
  } catch { /* it is not an address */ }
  return
}

/** A listed address is only a site and a path. One that is wrong lets nothing through. */
export const readLinks = (links: unknown): Address[] =>
  (Array.isArray(links) ? links : []).flatMap((link) => (typeof link !== 'string' || /[?#]/.test(link) ? [] : readAddress(link) ?? []))

/** The address to write in a link, when it is a listed one or below it. */
export function listedAddress(address: string, links: Address[]): string | undefined {
  const found = readAddress(address)
  return found && links.some(({ site, path }) =>
    site === found.site && (path === found.path || found.path.startsWith(path.endsWith('/') ? path : `${path}/`))) ? found.href : undefined
}

/** An address as words. A person sees each character of it. */
export function shownAddress(address: string): string {
  const [start] = /^[^]{0,200}/u.exec(address)!
  return (start + (start === address ? '' : '…')).replace(hidden, (each) => `U+${each.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`)
}

/** An address with its scheme and its site in small letters. The case of a path counts. */
const withSmallSite = (address: string) => address.replace(/^(https?:\/\/)?[^/?#]*/i, (site) => site.toLowerCase())

/** Whether the words of a link are its own address, or the start of it with the whole site. The scheme can be left out. The words have only
 * plain characters, because letters of a language that goes from right to left turn the parts of an address round. */
function isOwnAddress(words: Part[], address: string): boolean {
  const said = withSmallSite(wordsOf(words).trim())
  if (!/^[!-~]+$/.test(said) || said.endsWith('://')) return false
  const real = withSmallSite(address).replace(/^https?:\/\//.test(said) ? '' : /^https?:\/\//, '')
  return real.startsWith(said) && (said.endsWith('/') || /^([/?#]|$)/.test(real.slice(said.length)))
}

const hasMaths = (kids: Part[]): boolean => kids.some((kid) => tagOf(kid) === 'ubc-formula' || hasMaths(kidsOf(kid)))

/** Spaces that are so thin that the words beside them look like one, and characters of other alphabets that look like a dot. */
const thin = /[\u2004-\u200a\u202f\u205f]/g
const dots = /[\u0660\u06d4\u06f0\u0701\u0702\ua4f8\ua60e\u{10a50}。]/gu

/** Whether these words can be a link: they have ink, no maths, and they do not plainly show an address or a path. A name of a file is not an address. */
function canBeLink(words: Part[]): boolean {
  const said = withoutHidden(wordsOf(words)).replace(thin, '').normalize('NFKD').replace(/\p{M}/gu, '').replace(dots, '.').toLowerCase()
  return !isBlank(wordsOf(words)) && !hasMaths(words)
    && !/^\s*\/\S|:\/\/|www\.|\p{L}:\d|\d(\.\d+){3}|[\p{L}\p{N}-]\.(?!(?:pdf|docx?|pptx?|xlsx?|csv|txt|html?|js|json|ipynb)(?![\p{L}\p{N}.-]))\p{L}{2}/u.test(said)
}

export const anchor = (href: string, kids: Part[], attrs?: Record<string, string>) => el('a', kids, { href, rel: 'noopener noreferrer nofollow', ...attrs })

/** Our words after a link: an address or a site. It has its own direction, so the words around it do not turn it round. */
const after = (address: string, attrs?: Record<string, string>): Part[] => [' (', el('bdi', [address], attrs), ')']
/** An address that is no link. */
export const written = (address: string) => after(shownAddress(address), { dir: 'ltr' })
/** The site of a link, or nothing for a path of this app. */
export const siteAfter = (href: string) => {
  const site = /^https?:\/\/([^/]+)/.exec(href)
  return site ? after(site[1]!) : []
}

/**
 * The parts for a link, and our words that stand after it. After a link to another site stands its site, so a person sees where it goes,
 * whatever its words say. When it cannot be a link, its words stay, and its whole address stands after them.
 */
export function link(words: Part[], address: string, href: string | undefined, attrs?: Record<string, string>): { parts: Part[]; after: Part[]; isOwn: boolean } {
  const isOwn = isOwnAddress(words, address)
  if (!href || !isOwn && !canBeLink(words)) return { parts: words, after: written(address), isOwn: false }
  return { parts: [anchor(href, words, { ...attrs, ...(isOwn && { dir: 'ltr' }) })], after: isOwn ? [] : siteAfter(href), isOwn }
}

// ---- What stands beside a link

/** A link with no words of ours after it. `touched` shows when it touches a word, and `waiting` while nobody can know. */
export type Bare = { touched: Part[]; waiting: Part[] }

/** A letter that a word of a language with spaces is made of. In Chinese, Japanese and Thai, a link stands between letters in ordinary text. */
const letter = '(?![\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Thai}\\p{Script=Lao}\\p{Script=Khmer}\\p{Script=Myanmar}])[\\p{L}\\p{N}]'
const touchesBefore = new RegExp(`(?:[./@]|${letter})$`, 'u')
const touchesAfter = new RegExp(`^(?:/|[.:]?${letter})`, 'u')

/**
 * The links that show other parts, because they touch something. `[evil](/a).example` and `[evil.](/a)[example](/b)` read as another
 * address, and a link to a path of this app has nothing after it that says where it goes. With `open`, more words will come.
 */
export function linksInstead(kids: Part[], bare: Map<Part, Bare>, open: boolean): Map<Part, Part[]> {
  const instead = new Map<Part, Part[]>()
  if (!bare.size) return instead
  /** Words and links in their order. A person sees no hidden character and no thin space, so they are out. */
  const row: (string | { link: Part; words: string })[] = []
  const plain = (text: string) => withoutHidden(text).replace(thin, '').normalize('NFKC').replace(/\p{M}/gu, '').replace(dots, '.')
  const walk = (parts: Part[]) => {
    for (const part of parts) {
      if (typeof part === 'string') row.push(plain(part))
      else if (part.tag === 'a') row.push({ link: part, words: plain(wordsOf(part.kids)) })
      else if (part.tag === 'br' || part.tag === 'ubc-cite') row.push('\n')
      else walk(part.kids)
    }
  }
  walk(kids)
  row.forEach((each, n) => {
    const other = typeof each === 'object' && bare.get(each.link)
    if (!other) return
    let left = n - 1
    while (row[left] === '') left--
    let right = n + 1
    while (row[right] === '') right++
    const [before, next] = [row[left], row[right]]
    let words = typeof next === 'string' ? next : ''
    // After one dot, what comes next decides.
    if (/^[.:]$/.test(words)) {
      for (right++; row[right] === '';) right++
      const more = row[right]
      words += typeof more === 'object' ? 'a' : more ?? ''
    }
    if (typeof before === 'object' || typeof next === 'object' || touchesBefore.test(before ?? '') || touchesAfter.test(words)) instead.set(each.link, other.touched)
    else if (open && /^[.:]?$/.test(words) && right >= row.length) instead.set(each.link, other.waiting)
  })
  return instead
}
