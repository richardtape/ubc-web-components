// The frame around the words and the tools: which part stands where, what a person added, and the height of the box.
import type { UbcWriting } from '../elements/writing.ts'
import type { Desk, Frame } from './desk.ts'
import { textareaOf } from './page.ts'

const layouts = ['toolbar', 'line']

/** Writes a slot only when it is new. An empty name leaves no attribute behind. */
const putIn = (part: Element, slot: string) => {
  if (part.slot === slot) return
  if (slot) part.slot = slot
  else part.removeAttribute('slot')
}

const growsByItself = CSS.supports('field-sizing', 'content')

class FrameOfWriting implements Frame {
  #writing: UbcWriting
  #desk: Pick<Desk, 'host' | 'voice'>
  readonly part = document.createElement('div')
  readonly end = document.createElement('div')
  /** The error of the base. It stands below the frame. */
  #problem: HTMLElement | undefined
  /** The names of the added things of the last drawing. */
  #added: string[] | undefined
  /** The width of the element and of the tools. A tool can get more words, and in `line` the box then has less room. */
  #widths = new Map<Element, number>()
  #sizes = new ResizeObserver((entries) => {
    const isNew = entries.filter(
      ({ target, contentRect: { width } }) => this.#widths.get(target) !== width && this.#widths.set(target, width),
    )
    if (isNew.length) requestAnimationFrame(() => this.fit())
  })

  constructor(writing: UbcWriting, desk: Desk) {
    this.#writing = writing
    this.#desk = desk
    this.part.className = 'frame'
    this.part.addEventListener('click', ({ target }) => {
      // the frame looks like one box, so its empty part is the box too
      if (writing.shadowRoot.contains(target as Node) || (target as Element).slot === 'added')
        textareaOf(writing)?.focus()
    })
  }

  arrange(textarea: HTMLTextAreaElement): void {
    const writing = this.#writing
    const layout = writing.getAttribute('layout')
    if (layout && !layouts.includes(layout))
      this.#desk.host.warn(`has layout="${layout}". It can be "toolbar" or "line".`)
    const hasTools = !!writing.querySelector(':scope > :is([slot="tools"], [slot="tools-end"])')
    const isFramed = hasTools && textarea.parentElement === writing
    if (hasTools && !isFramed)
      this.#desk.host.warn(
        'has tools, and its <textarea> is inside another part. Write the <textarea> after its <label>, directly in the element. Until then, the tools have no frame.',
      )
    const { classList } = this.part
    classList.toggle('tools', hasTools)
    classList.toggle('framed', isFramed)
    this.#readAdded()
    classList.toggle('line', isFramed && layout === 'line')
    // Tools with words have a line above them. An icon does not need it.
    classList.toggle(
      'words',
      isFramed &&
        layout !== 'line' &&
        !!writing.querySelector(':scope > :is(button:not([aria-label]), ubc-speak[look="word"])[slot="tools"]'),
    )
    this.#putParts(textarea, isFramed)
  }

  /** What a person added. A screen reader hears what is new. */
  #readAdded(): void {
    const added = [...this.#writing.querySelectorAll(':scope > [slot="added"] > *')].map(
      (each) => each.firstElementChild?.textContent ?? '',
    )
    this.part.classList.toggle('added', added.length > 0)
    const old = [...(this.#added ?? [])] // names and not nodes, because an app can write the whole list again
    const news = added.filter((name) => !old.includes(name) || !old.splice(old.indexOf(name), 1))
    // Not the ones that came with the page. After one goes, the old words go too, so the same file can come again.
    if (this.#added && (news.length || added.length < this.#added.length))
      this.#desk.voice.say(() => (news.length ? `${news.join(', ')} added` : ''))
    this.#added = added
  }

  #putParts(textarea: HTMLTextAreaElement, isFramed: boolean): void {
    const { host } = this.#desk
    // The browser can take the focus away when a part gets another place.
    const wasIn = host.focused === textarea
    if (textarea.parentElement === this.#writing) putIn(textarea, isFramed ? 'box' : '')
    if (wasIn && host.focused !== textarea) textarea.focus({ preventScroll: true })
    if (this.#problem) putIn(this.#problem, isFramed ? 'below' : '')
  }

  place(error: HTMLElement): void {
    this.#problem = error
    putIn(error, textareaOf(this.#writing)?.slot ? 'below' : '')
    this.#writing.append(error)
  }

  /**
   * Gives the box the height of its words, in a browser that cannot do it with `field-sizing`. In `line`, it finds if the words need
   * the whole row. It always looks at the words in the narrow row, so the answer never changes to and fro.
   */
  fit(): void {
    const textarea = textareaOf(this.#writing)
    const { classList } = this.part
    const isLine = classList.contains('line')
    if (!textarea?.clientWidth || (growsByItself && !isLine)) return // a box that nobody sees has no size
    // The element keeps its height while the box is measured. So the page does not get shorter, and does not jump.
    this.#writing.style.minHeight = `${this.#writing.offsetHeight}px`
    if (!growsByItself) textarea.style.height = '0'
    if (isLine) {
      classList.remove('long')
      const { lineHeight, fontSize, paddingTop, paddingBottom } = getComputedStyle(textarea)
      const rows =
        (textarea.scrollHeight - parseFloat(paddingTop) - parseFloat(paddingBottom)) /
        (parseFloat(lineHeight) || 1.5 * parseFloat(fontSize)) // an app can write line-height: normal
      classList.toggle(
        'long',
        classList.contains('added') || rows > 1.5 || textarea.clientWidth < 6 * parseFloat(fontSize),
      ) // or nobody can press or read a box this narrow
    }
    if (!growsByItself)
      textarea.style.height = `${textarea.scrollHeight + textarea.offsetHeight - textarea.clientHeight}px`
    this.#writing.style.minHeight = ''
  }

  /** Not every browser scrolls to the line that a person writes when the box grows. */
  showLastLine(): void {
    const textarea = textareaOf(this.#writing)!
    if (textarea.matches(':focus') && textarea.selectionEnd === textarea.value.length)
      this.end.scrollIntoView({ block: 'nearest' })
  }

  arrive(): void {
    for (const part of [this.#writing, ...this.part.querySelectorAll('[name^="tools"]')]) this.#sizes.observe(part)
  }

  stop(): void {
    this.#sizes.disconnect()
  }
}

/** Makes the frame of one ubc-writing. */
export const makeFrame = (writing: UbcWriting, desk: Desk): Frame => new FrameOfWriting(writing, desk)
