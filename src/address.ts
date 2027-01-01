// The rule for a link. An address that is not a link is words.
import {
  directionOf,
  el,
  hidden,
  isBlank,
  kidsOf,
  tagOf,
  withoutAccents,
  withoutHidden,
  wordsOf,
  type Part,
} from './part.ts'

export type Address = { site: string; path: string; href: string }

/** A longer address is no link. Nothing makes one shorter, because then it goes to a place that nobody wrote. */
export const mostAddress = 2000

/**
 * Reads an address that a link may have, or nothing. It must start with a site, `https://ubc.ca`, or with one `/`. The path has no step up,
 * no empty step, and no code for a character that a server could read as a part of a path. So the address that we compare is the one that
 * the browser asks for, and the one that the server gets.
 */
export function readAddress(address: unknown): Address | undefined {
  if (
    typeof address !== 'string' ||
    address.length > mostAddress ||
    /[\s\\"<>^`{|}[\]]/.test(address) ||
    address !== withoutHidden(address)
  )
    return
  const [, site, path = ''] = /^(https?:\/\/[a-z\d.:-]+)?([^?#]*)/i.exec(address)!
  if (site ? path && path[0] !== '/' : path[0] !== '/') return
  if (/\/\/|\/\.{1,2}(?!\w)|%(?:[01]|2[ef5]|5c|7f)/i.test(path)) return
  try {
    const url = new URL(address, 'https://site.invalid')
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.pathname.startsWith('//')) return
    return {
      site: site ? url.origin : '',
      path: url.pathname,
      href: site ? url.href : url.pathname + url.search + url.hash,
    }
  } catch {
    /* it is not an address */
  }
  return
}

/** A listed address is only a site and a path. One that is wrong lets nothing through. */
export const readLinks = (links: unknown): Address[] =>
  (Array.isArray(links) ? links : []).flatMap((link) =>
    typeof link !== 'string' || /[?#]/.test(link) ? [] : (readAddress(link) ?? []),
  )

/** The address to write in a link, when it is a listed one or below it. */
export function listedAddress(address: string, links: Address[]): string | undefined {
  const found = readAddress(address)
  return found &&
    links.some(
      ({ site, path }) =>
        site === found.site && (path === found.path || found.path.startsWith(path.endsWith('/') ? path : `${path}/`)),
    )
    ? found.href
    : undefined
}

/** An address as words. A person sees each character of it. */
export function shownAddress(address: string): string {
  const [start] = /^[^]{0,200}/u.exec(address)!
  return (start + (start === address ? '' : '…')).replace(
    hidden,
    (each) => `U+${each.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`,
  )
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
const dots = /[\u0660\u06d4\u06f0\u0701\u0702\ua4f8\ua60e\u{10a50}]/gu

/** Words as a person reads an address in them: no hidden character, no accent (also none that NFKD would make a space), no thin space, and one dot for all that look like it. The
 * full stop of Chinese and Japanese is a dot only between plain letters, because no space stands after it in ordinary text. */
const plainly = (text: string) =>
  withoutAccents(withoutAccents(withoutHidden(text).replace(thin, '')).normalize('NFKD'))
    .replace(dots, '.')
    .replace(/(?<=[a-z\d])。(?=[a-z\d])/gi, '.')

/** Whether words show an address: a path at their start, a scheme, a name with a dot or with a port, or a number with dots. A name of a file
 * is not an address. The words of a link and the run around it have this one test. */
const showsAddress = (plain: string) =>
  /^[\s("'“‘«[<*_~]*\/\S|:\/\/|www\.|\p{L}:\d|\d(\.\d+){3}|[\p{L}\p{N}-]\.(?!(?:pdf|docx?|pptx?|xlsx?|csv|txt|html?|js|json|ipynb)(?![\p{L}\p{N}.-]))\p{L}{2}/iu.test(
    plain,
  )

/** Whether these words can be a link: they have ink, no maths, and they do not plainly show an address. */
function canBeLink(words: Part[]): boolean {
  const said = plainly(wordsOf(words))
  return !isBlank(wordsOf(words)) && !hasMaths(words) && !showsAddress(said)
}

export const linkAttrs = (href: string, attrs?: Record<string, string>) => ({
  href,
  rel: 'noopener noreferrer nofollow',
  ...attrs,
})
export const anchor = (href: string, kids: Part[], attrs?: Record<string, string>) =>
  el('a', kids, linkAttrs(href, attrs))

/**
 * Words, and our address in brackets after them. Both are in one part with its own direction, so nothing around it can put the address beside
 * other words. The address is in a `small`, which a text cannot make: brackets that a writer types look different.
 */
export const beside = (words: Part[], address: string): Part[] =>
  address
    ? [el('bdi', [...words, ' ', el('small', [`(${address})`], { dir: 'ltr' })], { dir: directionOf(words) })]
    : words

/** The site of a link, or nothing for a path of this app. */
export const siteOf = (href: string) => /^https?:\/\/([^/]+)/.exec(href)?.[1] ?? ''

/**
 * The parts for a link, and the address that stands after it. After a link to another site stands its site, so a person sees where it goes,
 * whatever its words say. When it cannot be a link, its words stay, and its whole address stands after them.
 */
export function link(
  words: Part[],
  address: string,
  href: string | undefined,
): { parts: Part[]; shown: string; isOwn: boolean } {
  const isOwn = isOwnAddress(words, address)
  if (!href || (!isOwn && !canBeLink(words))) return { parts: words, shown: shownAddress(address), isOwn: false }
  return { parts: [anchor(href, words, isOwn ? { dir: 'ltr' } : undefined)], shown: isOwn ? '' : siteOf(href), isOwn }
}

// ---- What stands beside a link

/** A text without the marks of a sentence around it. An expression for the end would try again from each mark of a long row. */
function withoutMarks(text: string): string {
  let [start, end] = [0, text.length]
  while (start < end && /[("'“‘«[<*_~]/.test(text[start]!)) start++
  while (end > start && /[.,;:!?"'”’»)\]…>*_~]/.test(text[end - 1]!)) end--
  return text.slice(start, end)
}

/** Stands in a run where maths starts or ends, and where LaTeX has a command. `tidy` takes this character out of each text, so no text has it. */
const mathsSign = '\0'
/**
 * What a maths sign can look like. Nobody knows what a command draws without drawing it: a letter, or nothing. So we read each run two
 * times: with this in the place of each sign, and with nothing there. It is two letters, because the end of a site has two or more.
 * Any two letters outside of a to z do: between those, a Chinese full stop is no dot.
 */
const unknownSign = 'жж'
/** A Chinese full stop between two formulas ends a sentence, as in `$x = y$。$AB = CD$`. Maths that draws only a space does not count. */
const sentenceEnd = /(?<=[^\0]\0)。(?=\0[^\0])/g

/**
 * What a person can read of an address in maths: its letters, digits, dots, colons, slashes and lines. The braces and the other signs of
 * LaTeX do not show, and a space there does not show either. We keep too much before too little: the name of a colour counts as letters.
 */
function drawnBy(source: string): string {
  const drawn = plainly(source)
    // These can make any sign, also a dot. So they count as an address.
    .replace(/\\[a-z]*(?:char|def|let|command)/gi, `${mathsSign}.${mathsSign}`)
    .replace(/\\ldotp|。/g, '.')
    .replace(/\\[a-z]*(?:colon|ratio)[a-z]*/gi, ':')
    .replace(/\\(?:[a-z]+|[^])|%.*/gi, mathsSign)
    .replace(/[^\p{L}\p{N}.:/\0-]/gu, '')
  return mathsSign + drawn.replace(/^\0+|\0+$/g, '') + mathsSign
}

/** A link with no words of ours after it. `touched` shows when it is a part of another address, and `waiting` while nobody can know.
 * `address` is the address that its words show, when they are its own. */
export type Bare = { touched: Part[]; waiting: Part[]; address: string | undefined }

/**
 * The links that show other parts, because a person reads another address there. `[evil](/a).example` and `[evil.](/a)[example](/b)` read as
 * one, and nothing after a link to a path of this app says where it goes. So we read the whole run of words around a link, from space to
 * space. Links that touch are in one run. A run that shows an address other than the one of its link makes it no link. With `open`, more
 * words will come, so a run at the end waits, but not when it is very long: some languages have no spaces.
 */
export function linksInstead(kids: Part[], bare: Map<Part, Bare>, open: boolean): Map<Part, Part[]> {
  const instead = new Map<Part, Part[]>()
  if (!bare.size) return instead
  type Run = { words: string; links: Part[]; size: number }
  const runs: Run[] = [{ words: '', links: [], size: 0 }]
  const walk = (parts: Part[]) => {
    for (const part of parts) {
      if (typeof part === 'string')
        // A thin space does not show, so it does not end a run.
        part
          .replace(thin, '')
          .split(/\s+/)
          .forEach((words, n) => {
            if (n) runs.push({ words, links: [], size: 0 })
            else runs.at(-1)!.words += words
            if (runs.at(-1)!.links[0]) runs.at(-1)!.size += words.length
          })
      else if (part.tag === 'a') {
        // The words of a link can have spaces in them. They are one thing.
        runs.at(-1)!.words += wordsOf(part.kids)
        runs.at(-1)!.links.push(part)
        // The run waits for so many letters after its last link.
        runs.at(-1)!.size = 0
      } else if (part.tag === 'ubc-formula') {
        // Maths with a box stands on a line of its own, so what comes after it starts a line.
        const maths = drawnBy(wordsOf(part.kids)) + (part.attrs?.block === undefined ? '' : '\n')
        runs.at(-1)!.words += maths
        if (runs.at(-1)!.links[0]) runs.at(-1)!.size += maths.length
      } else if (part.tag === 'br' || part.tag === 'ubc-cite') runs.push({ words: '', links: [], size: 0 })
      else walk(part.kids)
    }
  }
  walk(kids)
  runs.forEach(({ words, links, size }, n) => {
    if (!links[0]) return
    const all = plainly(words.replaceAll(mathsSign, unknownSign))
    // With nothing there, a sign before a colon still counts as a letter: `$\alpha:\,3000$` reads as a name with a port.
    const lines = words
      .replace(sentenceEnd, ' ')
      .replace(/\0(?=:)/g, unknownSign)
      .split('\n')
    const isAddress = showsAddress(all) || lines.some((each) => showsAddress(plainly(each)))
    const isWaiting = open && n === runs.length - 1 && size < 100
    for (const link of links) {
      const other = bare.get(link)
      if (!other) continue
      const { address, touched, waiting } = other
      // Marks around an address belong to the sentence.
      const isOwn = address !== undefined && !links[1] && withoutMarks(all) === withoutMarks(address)
      if (address === undefined ? isAddress : !isOwn) instead.set(link, touched)
      else if (isWaiting) instead.set(link, waiting)
    }
  })
  return instead
}
