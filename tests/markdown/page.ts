// What a test does in the page: it reads one text in both ways, and compares.
import { define } from '../../src/base.ts'
import { UbcProse } from '../../src/elements/prose.ts'
import { UbcSources } from '../../src/elements/sources.ts'
import { change, GrowingProse, sourceNodes } from '../../src/markdown-dom.ts'
import { markdownToHtml, notesToHtml, type ProseOptions } from '../../src/markdown.ts'
import { wrong } from './allowed.ts'
import { piecesOf, random } from './random.ts'

/** The HTML of the server, read by the browser: the text, or our words about it. */
const fromServer = (text: string, options: ProseOptions, make = markdownToHtml) => {
  const template = document.createElement('template')
  template.innerHTML = make(text, options)
  return template.content
}
const boxOf = (...nodes: Node[]) => {
  const box = document.createElement('div')
  box.append(...nodes)
  return box
}
const notesOf = (prose: GrowingProse) => {
  const box = document.createElement('div')
  change(box, [], prose.notes)
  return box
}
/** What is wrong with a complete text, and with our words about it, against the HTML of the server. */
function compare(
  text: string,
  options: ProseOptions,
  prose: GrowingProse,
  place: Element,
  isAllowed: (address: string) => boolean,
): string[] {
  const whole = boxOf(fromServer(text, options)),
    notes = boxOf(fromServer(text, options, notesToHtml)),
    ours = notesOf(prose)
  // Any address of a source that the app knows can be a link in our words, so there each test looks for itself.
  const found = [
    ...wrong(whole, isAllowed, kindOf(options)),
    ...wrong(notes, () => true, 'notes'),
    ...wrong(ours, () => true, 'notes'),
  ]
  if (!whole.isEqualNode(place)) found.push(`not the same:\n  ${whole.innerHTML}\n  ${place.innerHTML}`)
  if (!notes.isEqualNode(ours)) found.push(`the notes are not the same:\n  ${notes.innerHTML}\n  ${ours.innerHTML}`)
  return found
}
const kindOf = ({ from }: ProseOptions) => (from === 'person' ? 'person' : 'model')

const htmlOf = (text: string) => {
  const template = document.createElement('template')
  template.innerHTML = markdownToHtml(text)
  return template.innerHTML
}

/** What is wrong with a text: whole and in these pieces. It looks at the page after each piece. */
function check(text: string, pieces: string[], options: ProseOptions = {}, listed: string[] = []) {
  const isAllowed = (address: string) => listed.includes(address)
  const kind = kindOf(options)
  const found: string[] = []
  const place = document.createElement('div')
  const prose = new GrowingProse(place, options)
  for (const piece of pieces) {
    prose.add(piece)
    prose.draw(true)
    // The tree of a text that still arrives has the same limits.
    found.push(...wrong(place, isAllowed, kind).map((each) => `arriving: ${each}`))
  }
  prose.draw(false)
  found.push(
    ...wrong(place, isAllowed, kind).map((each) => `complete: ${each}`),
    ...compare(text, options, prose, place, isAllowed),
  )
  return [...new Set(found)]
}

define(UbcProse, UbcSources)

const reader = {
  GrowingProse,
  sourceNodes,
  markdownToHtml,
  notesToHtml,
  notesOf,
  check,
  wrong,
  fromServer,
  /** Short texts of the marks that start a block, one character at a time. A short text reaches states that a long one hides. */
  short(seed: number, count: number) {
    const next = random(seed)
    const letters = [
      '-',
      '-',
      '|',
      '|',
      '\n',
      '\n',
      '\n',
      ' ',
      ' ',
      'a',
      '1',
      '.',
      ':',
      ';',
      '>',
      '#',
      '`',
      '~',
      '*',
      '_',
      '$',
      '\\',
      '[',
      ']',
      '(',
      ')',
      '^',
      '=',
    ]
    const found: string[] = []
    for (let i = 0; i < count && found.length < 3; i++) {
      const text = Array.from(
        { length: 3 + Math.floor(next() * 14) },
        () => letters[Math.floor(next() * letters.length)]!,
      ).join('')
      const place = document.createElement('div')
      const prose = new GrowingProse(place, {})
      for (const letter of text) {
        prose.add(letter)
        prose.draw(true)
      }
      prose.draw(false)
      if (place.innerHTML !== htmlOf(text)) found.push(text)
    }
    return found
  },
  /** Reads `count` random texts in random pieces. It stops at the first that is wrong. */
  many(seed: number, count: number, options: ProseOptions, isAllowed: (address: string) => boolean) {
    const next = random(seed)
    for (let i = 0; i < count; i++) {
      const text = piecesOf(next)
      const place = document.createElement('div')
      const prose = new GrowingProse(place, options)
      for (let at = 0; at < text.length; ) {
        const size = 1 + Math.floor(next() * (next() < 0.5 ? 3 : 25))
        prose.add(text.slice(at, at + size))
        at += size
        if (next() < 0.7) prose.draw(next() < 0.95) // an app can also say that it is complete, and then add more
        const bad = wrong(place, isAllowed, kindOf(options))
        if (bad.length) return { i, text, bad }
      }
      prose.draw(false)
      const bad = compare(text, options, prose, place, isAllowed)
      if (bad.length) return { i, text, bad }
    }
    return undefined
  },
}
export type Reader = typeof reader
Object.assign(window, { reader })
