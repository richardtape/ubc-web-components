// Reads HTML from the first letter to the last, as the tokenizer of the HTML standard does. `drawIn` uses it to know what is text, what is
// a tag, and what only looks like one: in the value of an attribute, in a comment, in a script. An expression that searches cannot know.

/** A tag. `name` and the names of the attributes have small letters. A value is as it was written, with its codes. Of two with one name, the first counts.
 * `inside` is there when a browser shows no drawing at this place: directly in a picture, in maths or in a list of choices.
 * `isInNoscript` says that only a browser with no scripts has this tag. */
export type Tag = {
  start: number
  end: number
  name: string
  isEnd: boolean
  attributes: Map<string, string>
  inside?: string | undefined
  isInNoscript?: boolean
}

const space = /[\t\n\f\r ]/
/** A browser reads no tag inside these. */
const onlyWords = new Set(['script', 'style', 'textarea', 'title', 'xmp', 'iframe', 'noembed', 'noframes', 'noscript'])
/** In these, a browser reads a `title` or a `style` as tags, or it did some years ago. */
const others = ['svg', 'math', 'select'] as const
/** Ordinary HTML can stand in these, inside the ones above. Then an end tag of an `svg` can count for nothing. */
const holders = new Set([
  'foreignobject',
  'desc',
  'title',
  'annotation-xml',
  'mi',
  'mo',
  'mn',
  'ms',
  'mtext',
  'template',
])

/** The place after a comment that starts at `at`, or -1 when nothing ends it. */
function afterComment(html: string, at: number): number {
  if (!html.startsWith('<!--', at)) return html.indexOf('>', at) + 1 || -1
  const short = /^<!---?>/.exec(html.slice(at, at + 6)) // `<!-->` and `<!--->` are whole comments
  if (short) return at + short[0].length
  const mark = /--!?>/g
  mark.lastIndex = at + 4
  return mark.exec(html) ? mark.lastIndex : -1
}

/** Reads the tag that starts at `start`. Nothing comes back when the text ends inside it. `isClosed` says that it ends with `/>`. */
function readTag(html: string, start: number): (Tag & { isClosed: boolean }) | undefined {
  const isEnd = html[start + 1] === '/'
  let at = start + (isEnd ? 2 : 1)
  const from = at
  while (at < html.length && !space.test(html[at]!) && html[at] !== '/' && html[at] !== '>') at++
  const name = html.slice(from, at).toLowerCase()
  const attributes = new Map<string, string>()
  let isClosed = false
  while (at < html.length) {
    if (html[at] === '>') return { start, end: at + 1, name, isEnd, attributes, isClosed }
    isClosed = html[at] === '/'
    if (isClosed || space.test(html[at]!)) {
      at++
      continue
    }
    const nameFrom = at++ // a "=" here is a letter of the name
    while (at < html.length && !space.test(html[at]!) && !'/>='.includes(html[at]!)) at++
    const each = html.slice(nameFrom, at).toLowerCase()
    while (at < html.length && space.test(html[at]!)) at++
    let value = ''
    if (html[at] === '=') {
      at++
      while (at < html.length && space.test(html[at]!)) at++
      const mark = html[at]
      if (mark === '"' || mark === "'") {
        const end = html.indexOf(mark, at + 1)
        if (end < 0) return
        value = html.slice(at + 1, end)
        at = end + 1
      } else {
        const valueFrom = at
        while (at < html.length && !space.test(html[at]!) && html[at] !== '>') at++
        value = html.slice(valueFrom, at)
      }
    }
    if (!attributes.has(each)) attributes.set(each, value)
  }
  return
}

/** The place where the reader stopped, and why, as the end of a sentence. */
export type Stop = { at: number; why: string }

/**
 * The tags of `html`, in order. It starts as text. It stops where a browser can read the rest in two ways, or where nothing ends a tag or a
 * comment: what comes after can be the inside of a value, so nobody writes there.
 * `isUnsure` is for a part that a browser reads as words or as tags. Then both ways must end in text.
 */
export function readTags(html: string, isUnsure = false): { tags: Tag[]; stop?: Stop } {
  const tags: Tag[] = []
  const open = { svg: 0, math: 0, select: 0, foreignobject: 0 }
  /** From here on, we do not know what is open. */
  let isLost = isUnsure
  let at = 0
  const stop = (at: number, why: string) => ({ tags, stop: { at, why } })
  for (;;) {
    const start = html.indexOf('<', at)
    if (start < 0) return { tags }
    const next = html.slice(start + 1, start + 3)
    const isIn = others.some((each) => open[each])
    const inside = open.foreignobject ? undefined : others.find((each) => open[each])
    if (!/^\/?[a-z]/i.test(next)) {
      at = /^[!?/]/.test(next) && next !== '/' ? afterComment(html, start) : start + 1
      if (at < 0) return stop(start, 'a comment has no end')
      // In a picture, only `]]>` ends this. Outside, the first `>` does.
      if ((inside || isLost) && html.startsWith('<![CDATA[', start) && !html.startsWith(']]>', at - 3))
        return stop(start, 'a CDATA part holds a ">"')
      continue
    }
    const tag = readTag(html, start)
    if (!tag) return stop(start, 'a tag has no end')
    const { name, isEnd, isClosed } = tag
    tags.push({ start, end: tag.end, name, isEnd, attributes: tag.attributes, inside })
    at = tag.end
    // Outside a picture this one is nothing special, and an app that writes it there has an odd page.
    const isLoose = name === 'foreignobject' && !isEnd && !open.svg
    if (isLoose) isLost = true
    else if (name in open && !(isClosed && name !== 'select'))
      open[name as keyof typeof open] = Math.max(0, open[name as keyof typeof open] + (isEnd ? -1 : 1))
    // Most pictures have a title with only words, and that is clear.
    if (isIn && holders.has(name) && name !== 'title') isLost = true
    if (isEnd) continue
    if (name === 'plaintext') return stop(at, 'a <plaintext> has no end')
    if (!onlyWords.has(name)) continue
    const ends = new RegExp(`</${name}(?=[\\t\\n\\f\\r />])`, 'gi')
    ends.lastIndex = at
    const close = ends.exec(html)
    if (!close) return stop(at, `a <${name}> has no end tag`)
    const words = html.slice(at, close.index)
    const comment = name === 'script' ? words.indexOf('<!--') : -1
    if (comment >= 0 && /<script/i.test(words.slice(comment))) return stop(at, 'a script holds "<!--" and "<script"')
    if (words.includes('<') && (isIn || open.foreignobject || isLost || name === 'noscript')) {
      const own = readTags(words, true)
      if (own.stop) return stop(at + own.stop.at, `a browser can read this <${name}> in two ways`)
      if (isIn && own.tags.length) isLost = true
      if (name === 'noscript') {
        // Without scripts, a browser shows what is in here.
        for (const each of own.tags)
          tags.push({
            ...each,
            start: each.start + at,
            end: each.end + at,
            inside: each.inside ?? inside,
            isInNoscript: true,
          })
        if (own.tags.some((each) => others.some((other) => each.name === other))) isLost = true
      }
    }
    at = close.index
  }
}

/** The words between two tags, as a browser reads them: with no comments, and with each code read. */
export function wordsIn(html: string): string {
  let words = ''
  for (let at = 0; ; ) {
    const start = html.indexOf('<', at)
    if (start < 0) return words + decode(html.slice(at))
    const end = /^[!?/]/.test(html.slice(start + 1, start + 2)) ? afterComment(html, start) : start + 1
    words += decode(html.slice(at, end === start + 1 ? end : start))
    if (end < 0) return words
    at = end
  }
}

const marks: Record<string, string> = {
  amp: '&',
  AMP: '&',
  lt: '<',
  LT: '<',
  gt: '>',
  GT: '>',
  quot: '"',
  QUOT: '"',
  apos: "'",
  nbsp: '\u00a0',
}
/** What a browser reads for the numbers 128 to 159: the characters of old Windows. */
const windows =
  '\u20ac\u0081\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\u008d\u017d\u008f\u0090\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\u009d\u017e\u0178'
/** The words that a browser reads in `html`, for each number of a character and for the names that an escape writes. It reads each code once. */
export const decode = (html: string): string =>
  html.replace(
    /&(?:#(?:[xX]0*([\da-fA-F]{1,7})(?![\da-fA-F])|0*(\d{1,8})(?!\d));?|(amp|AMP|lt|LT|gt|GT|quot|QUOT)(?:;|(?![\w=]))|(apos|nbsp);)/g,
    (_, hex?: string, decimal?: string, name?: string, other?: string) => {
      if (name || other) return marks[(name ?? other)!]!
      const code = hex ? parseInt(hex, 16) : Number(decimal)
      if (code >= 128 && code < 160) return windows[code - 128]!
      return code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff) ? String.fromCodePoint(code) : '\ufffd'
    },
  )
/** A code with a name that `decode` does not know, such as `&le;`. */
export const unknownCode = (html: string): string | undefined =>
  /&(?!(?:amp|AMP|lt|LT|gt|GT|quot|QUOT|apos|nbsp);)[a-zA-Z][\da-zA-Z]{1,30};/.exec(html)?.[0]
