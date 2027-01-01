// What the size of a box that can scroll decides: its fade, its stop for the keyboard, and the size of wide maths on a stage or on paper.
import { fitPaper, moreOf, paperName, setMore, unfit } from '../more.ts'
import { forgetful, forgetGone } from './gone.ts'
import { holderOf } from './holder.ts'
import type { Host } from './host.ts'
import { drawFile, loadDrawFile } from './load.ts'

/** The boxes of one element. What is `static` is one for all elements of the page. */
export class Boxes {
  readonly host: Host
  /** The boxes that can scroll, and what is in them. */
  #sizes = new ResizeObserver(() => this.checkSoon())
  #boxes: HTMLElement[] = []
  /** It is in an element that a person presses, so nothing in it is a stop for the keyboard. */
  isInControl = false

  /** All that are in a page. */
  static #all = forgetful(new Set<Boxes>())
  static {
    const boxes = () => [...Boxes.#all].flatMap((each) => each.#boxes)
    addEventListener('beforeprint', () => fitPaper(boxes()))
    addEventListener('afterprint', () => boxes().forEach((box) => box.style.removeProperty(paperName)))
  }

  /** The equations on a projector, each with its stage. */
  static #stages = forgetful(new Map<Boxes, Element>())
  static #toCheck = new Set<Boxes>()

  constructor(host: Host) {
    this.host = host
  }

  /** The element is in a page. */
  enter(): void {
    Boxes.#all.add(this)
  }

  /** The element left the page. */
  leave(): void {
    Boxes.#stages.delete(this)
    Boxes.#all.delete(this)
    this.#sizes.disconnect() // or a page would hold it. `watch` begins again when it is back
  }

  /** Takes the boxes in `root`, in place of those of the last drawing. */
  watch(root: Element): void {
    const { element, kind } = this.host
    this.#sizes.disconnect()
    this.#boxes = [...root.querySelectorAll<HTMLElement>('.ubc-scroll')]
    const stage = kind === 'formula' && this.#boxes.length && element.isConnected && holderOf(element, 'ubc-stage')
    forgetGone()
    if (stage) Boxes.#stages.set(this, stage)
    else {
      Boxes.#stages.delete(this)
      this.#boxes.forEach(unfit)
    }
    for (const box of this.#boxes) {
      for (const each of [box, box.firstElementChild, box.closest('.ubc-equation')]) if (each) this.#sizes.observe(each)
      box.addEventListener('scroll', this.#mark, { passive: true })
    }
    // In a wider window, maths that we made smaller keeps its size, and no size of ours changes.
    if (stage) this.#sizes.observe(element.ownerDocument.documentElement)
    if (stage && !drawFile)
      loadDrawFile().then(
        () => this.checkSoon(),
        () => {},
      ) // without it, wide maths only scrolls
  }

  #mark = ({ target }: Event) => setMore(target as HTMLElement, moreOf(target as HTMLElement))

  /** Checks in the next frame, together with all others that ask. */
  checkSoon(): void {
    if (!Boxes.#toCheck.size)
      requestAnimationFrame(() => {
        const all = [...Boxes.#toCheck]
        Boxes.#toCheck.clear()
        Boxes.#check(all.filter((each) => each.host.element.isConnected))
      })
    Boxes.#toCheck.add(this)
  }

  /** Checks now. `checkSoon` is better, because it reads the sizes of all elements together. */
  check(): void {
    Boxes.#check([this])
  }

  /** A box that really scrolls is a stop for the keyboard, with a name. One that fits is not. In a label or a button there is no stop.
   * All elements of one frame come together. It reads every size first, and then it writes, so there is one layout. */
  static #check(all: Boxes[]): void {
    for (const stage of new Set(all.map((each) => Boxes.#stages.get(each)))) {
      if (!stage) continue
      const own = [...Boxes.#stages].filter(([, each]) => each === stage).map(([boxes]) => boxes)
      drawFile?.fitOnStage(
        stage,
        own.flatMap((each) => each.#boxes),
        () => own[0]!.host.refit(),
      )
      all.push(...own)
    }
    for (const each of new Set(all)) each.host.resized()
    const found = [...new Set(all)].flatMap((each) =>
      each.#boxes.map((box) => ({ box, more: moreOf(box), scrolls: !each.isInControl })),
    )
    for (const { box, more, scrolls } of found) {
      setMore(box, more)
      const isStop = scrolls && !!more
      if (isStop !== box.hasAttribute('tabindex')) setStop(box, isStop)
    }
  }
}

/** Makes a box a stop for the keyboard, with a name, or takes that away. */
function setStop(box: HTMLElement, isStop: boolean): void {
  if (!isStop) for (const each of ['tabindex', 'role', 'aria-label']) box.removeAttribute(each)
  else {
    box.tabIndex = 0
    box.setAttribute('role', 'region')
    box.setAttribute(
      'aria-label',
      box.querySelector('[role="img"]')?.getAttribute('aria-label') ??
        box.previousElementSibling?.textContent ??
        'Equation',
    )
  }
}
