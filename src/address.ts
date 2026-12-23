// The rule for a link. An address that is not a link is words.
import { el, finish, hidden, kidsOf, tagOf, withoutHidden, wordsOf, type Part } from './part.ts'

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

/** Whether the words of a link are its own address, or the start of it with the whole site. The scheme can be left out. */
function isOwnAddress(words: Part[], address: string): boolean {
  const said = withSmallSite(wordsOf(words).trim())
  if (!said || said.endsWith('://')) return false
  const real = withSmallSite(address).replace(/^https?:\/\//.test(said) ? '' : /^https?:\/\//, '')
  return real.startsWith(said) && (said.endsWith('/') || /^([/?#]|$)/.test(real.slice(said.length)))
}

const hasMaths = (kids: Part[]): boolean => kids.some((kid) => tagOf(kid) === 'ubc-formula' || hasMaths(kidsOf(kid)))

/** Whether these words can be a link: they have ink, no maths, and they do not plainly show an address or a path. A name of a file is not an address. */
function canBeLink(words: Part[]): boolean {
  const said = withoutHidden(wordsOf(words)).normalize('NFKC').replaceAll('。', '.').toLowerCase()
  return !!said.replace(/[\p{M}\s]/gu, '') && !hasMaths(words)
    && !/^\s*\/\w|:\/\/|www\.|\d(\.\d+){3}|[\p{L}\p{N}-]\.(?!(?:pdf|docx?|pptx?|xlsx?|csv|txt|html?|js|json|ipynb)(?![\p{L}\p{N}.-]))\p{L}{2}/u.test(said)
}

export const anchor = (href: string, kids: Part[], attrs?: Record<string, string>) => el('a', kids, { href, rel: 'noopener noreferrer nofollow', ...attrs })

/**
 * The parts for a link, and our words that stand after it. After a link to another site stands its site, so a person sees where it goes,
 * whatever its words say. When it cannot be a link, its words stay, and its whole address stands after them.
 */
export function link(words: Part[], address: string, href: string | undefined, attrs?: Record<string, string>): [parts: Part[], after: string] {
  const isOwn = isOwnAddress(words, address)
  if (!href || !isOwn && !canBeLink(words)) return [words, ` (${shownAddress(address)})`]
  const site = !isOwn && /^https?:\/\/([^/]+)/.exec(href)
  return [[anchor(href, finish(words), attrs)], site ? ` (${site[1]})` : '']
}
