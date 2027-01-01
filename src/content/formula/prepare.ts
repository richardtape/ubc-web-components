// Changes the source before Temml reads it: it takes the number out, and refuses what Temml would draw wrong.
import { numberOf } from '../settings.ts'
import { hides } from './reasons.ts'

/** A comment, `\verb`, the start and end of what has a number by itself, the place of the lines of `aligned` and `array`, and of the sign over a `\cfrac`, the columns of `bmatrix*` after a matrix with no star, a number, and each other sign after a backslash. */
const parts =
  /(%[^\n]*)|\\verb\*?([^*a-zA-Z\s]).*?\2|\\(begin|end)\s*\{\s*(equation|align|gather|alignat|multline|CD)\s*\}|(\\begin\s*\{\s*(?:aligned|gathered|alignedat|d?array)\s*\}|\\cfrac)\[[tbclr]\]|(\\begin\s*\{\s*(?:[pbBvV]|small)?matrix\s*\})\[([lcr| ]+)\](?!\s*(?:[&^_]|\\\\|\\end))|\\tag(?![a-zA-Z@])\s*\*?\s*\{((?:[^{}\\]|\\[^]|\{[^{}]*\})*)\}|\\[^]/g
/** What can stand after the number: a space, a new line, a label, a comment, and the end of what it is in. */
const last =
  /^(?:\s|~|\\[\\ ,;:]|\\q?quad(?![a-zA-Z@])|\\label\s*\{[^{}]*\}|%[^\n]*(?:\n|$))*(\\end\s*\{(?:equation|align|gather|alignat|multline)\*?\}(?:\s|%[^\n]*(?:\n|$))*)?$/
/** The marks of maths on a page. A model often leaves them around its source. */
const marks = /^\s*(\$\$?|\\\(|\\\[)((?:[^$\\]|\\[^])*)(\$\$?|\\\)|\\\])\s*$/
const closes: Record<string, string> = { $: '$', $$: '$$', '\\(': '\\)', '\\[': '\\]' }

/** What `prepare` learns on its way through one source. */
type Found = { number: string; end: number; hasHidden: boolean; mistake: string; tags: number }

/** Looks at one comment: it can hide maths that nobody meant to hide. */
function checkComment(comment: string, source: string, at: number, found: Found): void {
  const isHiding = !!comment.slice(1).trim()
  if (isHiding) found.hasHidden = true
  // `x% of 80` has lost its backslash. The words are a comment only at the start of a line, and after the end of a row or a number. A line of maths can end in a bare one, but not after the last digit.
  if (
    isHiding
      ? !/(?:^|\\\\(?:\[[^\]]*\])?|\\(?:tag|label)\s*\*?\s*\{[^{}]*\})\s*$/.test(
          source.slice(source.lastIndexOf('\n', at) + 1, at),
        )
      : /\d/.test(source[at - 1] ?? '') && !source.slice(at + comment.length).trim()
  )
    found.mistake = `it ${hides}`
}

/** Takes one number, when only what can stand after it follows. It gives what stays in place of the rest of the source. */
function takeNumber(tag: string, all: string, source: string, at: number, found: Found): string {
  const after = last.exec(source.slice(at + all.length))
  if (!after) return all
  const written = tag
    .replace(/[()$]/g, '')
    .replace(/^\s*eq(?:uation|n)?\b\.?/i, '')
    .replaceAll("'", '′')
    .trim()
  found.number = numberOf(written)
  if (!found.number && tag.trim()) found.mistake ||= 'a number has at most 12 letters and digits, as \\tag{2.2}'
  found.end = at
  return `\0${after[1]?.replace(/\*?\}/, '*}') ?? ''}\0`
}

/** Looks at one match of `parts`, and gives what Temml reads in its place. */
function changePart(match: (string | number | undefined)[], source: string, found: Found): string {
  const [all, comment, , side, name, start, matrix, columns, tag] = match as (string | undefined)[]
  const at = match[9] as number
  if (comment) checkComment(comment, source, at, found)
  if (tag !== undefined && ++found.tags > 1) found.mistake = 'one equation has one number'
  if (at >= found.end) return all!
  if (name === 'CD') found.mistake = 'a CD diagram does not work here'
  if (side) return `\\${side}{${name}*}`
  if (start) return start
  if (matrix) {
    if (columns!.includes('|')) found.mistake = 'a line in a matrix works only in \\begin{array}{c|c}'
    return matrix
  }
  return tag === undefined ? all! : takeNumber(tag, all!, source, at, found)
}

/** Takes the number out, and stops Temml from counting equations. `own` is what Temml reads. */
export function prepare(all: string): { own: string; number: string; hasHidden: boolean; mistake: string } {
  const pair = marks.exec(all)
  const source = pair && closes[pair[1]!] === pair[3] ? pair[2]! : all
  const found: Found = { number: '', end: source.length, hasHidden: false, mistake: '', tags: 0 }
  const own = source
    .replace(parts, (...match: (string | number | undefined)[]) => changePart(match, source, found))
    .replace(/\0([^]*?)\0[^]*/, '$1')
    // The other line over a letter
    .replaceAll('\u0305', '\u0304')
    // Temml loses the prime of `f'²`.
    .replace(/'([⁰¹²³⁴-⁹⁺⁻ⁿ]+)/g, (_, power: string) => `'^{${power.normalize('NFKD')}}`)
  // The space of `\ ` is maths. The end of a source can have lost it.
  return {
    own: own
      .trimStart()
      .replace(/(?<!\\)\s+$/, '')
      .replace(/(?<!\\)(?:\\\\)*\\$/, '$& '),
    number: found.number,
    hasHidden: found.hasHidden,
    mistake: found.mistake,
  }
}
