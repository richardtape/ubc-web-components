// What a test does in the page: it reads one text in both ways, and compares.
import { define } from '../../src/base.ts'
import { UbcProse } from '../../src/elements/prose.ts'
import { GrowingProse, sourceNodes } from '../../src/markdown-dom.ts'
import { markdownToHtml, type ProseOptions } from '../../src/markdown.ts'
import { wrong } from './allowed.ts'
import { piecesOf, random } from './random.ts'

/** The HTML of the server, read by the browser. */
const fromServer = (text: string, options: ProseOptions) => {
  const template = document.createElement('template')
  template.innerHTML = markdownToHtml(text, options)
  return template.content
}

/** What is wrong with a text: whole and in these pieces. It looks at the page after each piece. */
function check(text: string, pieces: string[], options: ProseOptions = {}, listed: string[] = []) {
  const isAllowed = (address: string) => listed.includes(address)
  const server = fromServer(text, options)
  const found = wrong(server, isAllowed).map((each) => `server: ${each}`)
  const place = document.createElement('div')
  const prose = new GrowingProse(place, options)
  for (const piece of pieces) {
    prose.add(piece)
    prose.draw(true)
    // The tree of a text that still arrives has the same limits.
    found.push(...wrong(place, isAllowed).map((each) => `arriving: ${each}`))
  }
  prose.draw(false)
  found.push(...wrong(place, isAllowed).map((each) => `complete: ${each}`))
  const whole = document.createElement('div')
  whole.append(server)
  if (!whole.isEqualNode(place)) found.push(`not the same:\n  ${whole.innerHTML}\n  ${place.innerHTML}`)
  return [...new Set(found)]
}

define(UbcProse)

const reader = {
  GrowingProse, sourceNodes, markdownToHtml, check, wrong, fromServer,
  /** Reads `count` random texts in random pieces. It stops at the first that is wrong. */
  many(seed: number, count: number, options: ProseOptions, isAllowed: (address: string) => boolean) {
    const next = random(seed)
    for (let i = 0; i < count; i++) {
      const text = piecesOf(next)
      const place = document.createElement('div')
      const prose = new GrowingProse(place, options)
      for (let at = 0; at < text.length;) {
        const size = 1 + Math.floor(next() * (next() < 0.5 ? 3 : 25))
        prose.add(text.slice(at, at + size))
        at += size
        if (next() < 0.7) prose.draw(next() < 0.95) // an app can also say that it is complete, and then add more
        const bad = wrong(place, isAllowed)
        if (bad.length) return { i, text, bad }
      }
      prose.draw(false)
      const whole = document.createElement('div')
      whole.append(fromServer(text, options))
      const bad = wrong(whole, isAllowed)
      if (bad.length) return { i, text, bad }
      if (!whole.isEqualNode(place)) return { i, text, bad: ['not the same', whole.innerHTML, place.innerHTML] }
    }
    return undefined
  },
}
export type Reader = typeof reader
Object.assign(window, { reader })
