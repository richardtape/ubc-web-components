// The words that a screen reader gets in place of maths, in the name of a label, a button or the head of a column.
import { tagOf } from './holder.ts'
import type { Host } from './host.ts'
import { span } from './span.ts'

/** Our own words have this mark. Others are those of draw.ts. */
const mark = 'data-ubc-voice'

/** The words of one element. Only `ubc-formula` uses it. */
export class Voice {
  readonly #host: Host
  #described: string | undefined

  constructor(host: Host) {
    this.#host = host
  }

  /** Chrome gives maths no words in the name of a label, a button or the head of a column, and other browsers read its signs one by one. So there a screen reader
   * gets only words: the author's, or else the LaTeX. A new `describe` also comes to a drawing of the server, which nobody draws again. */
  sayInHolder(root: Element, holder: Element | undefined): void {
    const { element } = this.#host
    const describe = element.getAttribute('describe')?.trim() ?? ''
    const isNew = root === element && this.#described !== undefined && this.#described !== describe
    this.#described = describe
    // What stands in another element of ours, inside this one, is its own. Two would change it in turn, for ever.
    const own = (what: string) =>
      [...root.querySelectorAll(what)].find((each) => (each.closest('ubc-formula') ?? element) === element)
    const math = own('math')
    if (!math) return
    const voice = own('.ubc-voice')
    if (!voice || voice.hasAttribute(mark) || isNew) write(root, voice, this.#wordsOf(math, describe, holder))
    if (holder) math.setAttribute('aria-hidden', 'true')
    else math.removeAttribute('aria-hidden')
  }

  /** They are empty where maths speaks for itself. */
  #wordsOf(math: Element, describe: string, holder: Element | undefined): string {
    if (holder && !describe)
      this.#host.warn(
        `has no describe, and stands in a ${tagOf(holder)}. A screen reader then hears only the LaTeX. Write describe="…".`,
      )
    return describe || (holder ? math.querySelector('annotation')?.textContent || this.#host.source() : '')
  }
}

/** It changes only what is wrong. In a drawing of the server, each change of the content calls `sayInHolder` again. */
function write(root: Element, voice: Element | undefined, words: string): void {
  if (!words) voice?.remove()
  else if (voice?.textContent !== words) {
    const made = span('ubc-voice', words)
    made.setAttribute(mark, '')
    if (voice) voice.replaceWith(made)
    else root.append(made)
  }
}
