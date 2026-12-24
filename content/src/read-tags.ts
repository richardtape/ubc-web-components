// Reads HTML from the first letter to the last, as the tokenizer of the HTML standard does. `drawIn` uses it to know what is text, what is
// a tag, and what only looks like one: in the value of an attribute, in a comment, in a script. An expression that searches cannot know.

/** A tag. `name` and the names of the attributes have small letters. A value is as it was written, with its codes. Of two with one name, the first counts. */
export type Tag = { start: number; end: number; name: string; isEnd: boolean; attributes: Map<string, string> }

const space = /[\t\n\f\r ]/
/** A browser reads no tag inside these. */
const onlyWords = new Set(['script', 'style', 'textarea', 'title', 'xmp', 'iframe', 'noembed', 'noframes', 'noscript'])

/** The place after a comment that starts at `at`, or -1 when nothing ends it. */
function afterComment(html: string, at: number): number {
  if (!html.startsWith('<!--', at)) {
    const end = html.indexOf('>', at)
    return end < 0 ? -1 : end + 1
  }
  const short = /^<!---?>/.exec(html.slice(at, at + 6)) // `<!-->` and `<!--->` are whole comments
  if (short) return at + short[0].length
  const end = html.indexOf('-->', at + 4)
  // `--!>` ends it too. The search stops at the end that is found already, so many comments cost no more than their length.
  const other = html.slice(at + 4, end < 0 ? undefined : end).indexOf('--!>')
  return other >= 0 ? at + 8 + other : end < 0 ? -1 : end + 3
}

/** Reads the tag that starts at `start`. Nothing comes back when the text ends inside it. */
function readTag(html: string, start: number): Tag | undefined {
  const isEnd = html[start + 1] === '/'
  let at = start + (isEnd ? 2 : 1)
  const from = at
  while (at < html.length && !space.test(html[at]!) && html[at] !== '/' && html[at] !== '>') at++
  const name = html.slice(from, at).toLowerCase()
  const attributes = new Map<string, string>()
  while (at < html.length) {
    if (html[at] === '>') return { start, end: at + 1, name, isEnd, attributes }
    if (space.test(html[at]!) || html[at] === '/') { at++; continue }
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

/**
 * The tags of `html`, in order. It starts as text, and it stops where a browser can read the rest in two ways, or where nothing ends a tag
 * or a comment. `isWhole` is false then: what comes after can be the inside of a value, so nobody writes there.
 * `isUnsure` is for a part that a browser reads as words or as tags. Then it also stops at a tag that hides words.
 */
export function readTags(html: string, isUnsure = false): { tags: Tag[]; isWhole: boolean; end: number } {
  const tags: Tag[] = []
  /** How many `svg` and `math` are open. In them, a browser reads tags also in a `title` or a `style`. */
  const open = { svg: 0, math: 0 }
  let at = 0
  const stop = (end: number) => ({ tags, isWhole: false, end })
  for (;;) {
    const start = html.indexOf('<', at)
    if (start < 0) return { tags, isWhole: true, end: html.length }
    const next = html.slice(start + 1, start + 3)
    if (!/^\/?[a-z]/i.test(next)) {
      if ((open.svg || open.math || isUnsure) && html.startsWith('<![CDATA[', start)) return stop(start)
      at = /^[!?/]/.test(next) && next !== '/' ? afterComment(html, start) : start + 1
      if (at < 0) return stop(start)
      continue
    }
    const tag = readTag(html, start)
    if (!tag) return stop(start)
    tags.push(tag)
    at = tag.end
    const { name, isEnd } = tag
    if (name === 'svg' || name === 'math') open[name] = Math.max(0, open[name] + (isEnd ? -1 : 1))
    if (isEnd) continue
    if (name === 'plaintext') return stop(at)
    if (!onlyWords.has(name)) continue
    if (isUnsure) return stop(at)
    const ends = new RegExp(`</${name}(?=[\\t\\n\\f\\r />])`, 'gi')
    ends.lastIndex = at
    const close = ends.exec(html)
    if (!close) return stop(at)
    // Here a browser reads words or tags: it depends on what is around, and for `noscript` on the person. Both ways must end in text.
    if ((open.svg || open.math || name === 'noscript') && !readTags(html.slice(at, close.index), true).isWhole) return stop(at)
    at = close.index
  }
}

const marks: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' }
/** The words that a browser reads in `html`, for each number of a character and for the names that an escape writes. It reads each code once. */
export const decode = (html: string): string => html.replace(/&(?:#(?:x([\da-f]{1,8})|(\d{1,8}));?|(amp|lt|gt|quot|apos|nbsp);)/gi, (_, hex?: string, decimal?: string, name?: string) => {
  if (name) return marks[name.toLowerCase()]!
  const code = hex ? parseInt(hex, 16) : Number(decimal)
  return code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff) ? String.fromCodePoint(code) : '\ufffd'
})
