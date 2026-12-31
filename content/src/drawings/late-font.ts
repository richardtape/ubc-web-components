// Tells a stage when maths has another size, because its font came after the drawing.
import { lateFaces } from './faces.ts'
import { forgetful, forgetGone } from './gone.ts'
import type { Host } from './host.ts'

/** The wait of one element. What is `static` is one for all elements of the page. */
export class LateFont {
  readonly host: Host

  /** The maths that shows before its font, with its size then. The size is empty until the next frame. An element that goes leaves this list. */
  static #waiting = forgetful(new Map<LateFont, string>())
  static #heard = new WeakSet<FontFace>()
  static #frame = 0
  static #hasFontCome = false
  /** Measures, once in a frame: the new ones, and all of them after a font came. It reads every size first, so there is one layout. */
  static #measure(): void {
    LateFont.#frame ||= requestAnimationFrame(() => {
      const hasCome = LateFont.#hasFontCome
      LateFont.#hasFontCome = false
      LateFont.#frame = 0
      forgetGone()
      const all = [...LateFont.#waiting]
        .filter(([, before]) => hasCome || !before)
        .map(([each, before]) => ({ each, before, now: each.#sizeOfMaths() }))
      for (const { each, before, now } of all) {
        if (lateFaces(each.host.element.ownerDocument).length) LateFont.#waiting.set(each, now)
        else if (hasCome) LateFont.#waiting.delete(each) // without `hasCome` the font is there, and we hear it next
        if (hasCome && before !== now) each.host.refit()
      }
    })
  }

  constructor(host: Host) {
    this.host = host
  }

  /** Maths can have another size when its font comes. */
  wait(): void {
    const { element } = this.host
    forgetGone()
    if (!element.isConnected || !element.ownerDocument.defaultView) return // it asks again when it is back
    const faces = lateFaces(element.ownerDocument)
    if (!faces.length) return
    for (const face of faces) {
      if (LateFont.#heard.has(face)) continue
      LateFont.#heard.add(face)
      face.loaded.then(
        () => {
          LateFont.#hasFontCome = true
          LateFont.#measure()
        },
        () => {},
      ) // without the font, the maths stays as it is
    }
    LateFont.#waiting.set(this, '')
    LateFont.#measure()
  }

  /** The element left the page. */
  leave(): void {
    LateFont.#waiting.delete(this)
  }

  #sizeOfMaths(): string {
    const { element, drawn } = this.host
    const { width, height } = (
      drawn.querySelector('math') ??
      element.querySelector('math') ??
      element
    ).getBoundingClientRect()
    return `${width} ${height}`
  }
}
