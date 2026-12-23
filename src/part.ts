// The tree that the reader makes, and the characters in it.

export type Part = string | { tag: string; attrs?: Record<string, string>; kids: Part[] }

export const el = (tag: string, kids: Part[] = [], attrs?: Record<string, string>): Part => (attrs ? { tag, attrs, kids } : { tag, kids })

/** The name of an element, and nothing for words. */
export const tagOf = (part: Part | undefined) => (typeof part === 'object' ? part.tag : undefined)
export const kidsOf = (part: Part | undefined) => (typeof part === 'object' ? part.kids : [])
export const wordsOf = (kids: Part[]): string => kids.map((kid) => (typeof kid === 'string' ? kid : wordsOf(kid.kids))).join('')

/** Adds parts. Two texts side by side become one, because a browser that reads HTML makes one of them.
 * It takes a list, and never one argument for each part: a text can make a list that is longer than the most arguments of a function. */
export function push(kids: Part[], parts: Part[]): void {
  for (const part of parts)
    if (typeof part === 'string' && typeof kids.at(-1) === 'string') kids[kids.length - 1] += part
    else if (part) kids.push(part)
}

/** The parts as they show. */
export function finish(kids: Part[]): Part[] {
  const done: Part[] = []
  for (const kid of kids) push(done, [typeof kid === 'string' ? shown(kid) : kid])
  return done
}

/** Control, direction and invisible characters, and two that have no ink. */
export const hidden = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u2800\u{1d159}]/gu
export const withoutHidden = (text: string) => text.replace(hidden, '')
export const isBlank = (text: string) => !withoutHidden(text).trim()

/** The server and the browser must see the same characters. A browser drops a zero byte in HTML, and half of a two-part character cannot be sent. */
export const tidy = (text: string) => text.replace(/[\ud800-\udfff]/gu, '\ufffd').replace(/\r\n?/g, '\n').replaceAll('\0', '')

/** Words as they show. Characters that turn a line round could make an address look like another one. A tall pile of accents covers the
 * lines above, so a letter has at most eight. Invisible characters between the accents do not start the count again. */
export const shown = (text: string) =>
  text.replace(/[\u202a-\u202e\u2066-\u2069]/g, '').replace(/[\p{M}\p{Cf}\p{Default_Ignorable_Code_Point}]{9,}/gu, (pile) => {
    let count = 0
    return pile.replace(/\p{M}/gu, (mark) => (++count > 8 ? '' : mark))
  })

/** The first characters of a text. It never cuts a character in two. */
export const cut = (text: string, most: number) => (text.length > most ? text.slice(0, most).replace(/[\ud800-\udbff]$/, '') : text)

/** Plain words in one line, for a name or a source. */
export function clean(text: string, most: number, end = ''): string {
  const words = shown(withoutHidden(tidy(text).replace(/\s+/g, ' '))).replace(/ +/g, ' ').trim()
  return words.length > most ? cut(words, most).trim() + end : words
}

/** The direction of the first letter that has one, or nothing. */
function firstDirection(kids: Part[]): string | undefined {
  for (const kid of kids) {
    const [letter] = typeof kid === 'string' ? /[\p{L}\u200e\u200f\u061c]/u.exec(kid) ?? [] : []
    const found = letter ? (/[\u0590-\u08ff\u200f\ufb1d-\ufdff\ufe70-\ufeff\u{10800}-\u{10fff}\u{1e800}-\u{1efff}]/u.test(letter) ? 'rtl' : 'ltr') : firstDirection(kidsOf(kid))
    if (found) return found
  }
  return
}
/** What `dir="auto"` gives. We do not write "auto", because a browser then looks through a block again for each part that it adds. */
export const directionOf = (kids: Part[]) => firstDirection(kids) ?? 'ltr'
