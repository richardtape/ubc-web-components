import { UbcElement, type Setting } from '../base.ts'
import type { Passed } from '../budget.ts'
import { change } from '../markdown-dom.ts'
import { addPlace, drawMarks, drew, notesOf, proseOf, removePlace, versionOf } from '../notes.ts'
import { el, kidsOf, type Part } from '../part.ts'

/** An element of ours with these properties. */
export const make = <K extends keyof HTMLElementTagNameMap>(tag: K, properties = {}) =>
  Object.assign(document.createElement(tag), properties) as HTMLElementTagNameMap[K]
/** The part with a slot at the start of its first line of words. Before the line, Firefox would give the empty slot a line of its own. */
const withSlot = <P extends Part>(part: P, name: string): P => {
  if (typeof part === 'string') return part
  const [first, ...rest] = part.kids
  return {
    ...(part as object),
    kids: part.tag === 'p' || !first ? [el('slot', [], { name }), ...part.kids] : [withSlot(first, name), ...rest],
  } as P
}
/** The same parts, with a slot in each item that has an id. */
const withSlots = <P extends Part>(parts: P[]): P[] =>
  parts.map((part) => {
    if (typeof part === 'string') return part
    const { id } = part.attrs ?? {}
    return part.tag === 'li' && id ? withSlot(part, id) : ({ ...(part as object), kids: withSlots(kidsOf(part)) } as P)
  })

/** The words of a source, in the list and in the card of a mark. */
export const sourceStyles = `
    .ubc-place + .ubc-place { margin-block-start: var(--ubc-space-2) }
    /* An accent in the title or the quotation of a source paints on nothing of ours. The room is for the focus ring. */
    p, blockquote { margin: 0 0 var(--ubc-space-1); clip-path: inset(-0.375rem -100vmax) }
    blockquote { padding-inline-start: 1em; border-inline-start: 0.25rem solid var(--ubc-color-line) }
    .ubc-place:last-child > :last-child, .ubc-notes > p:last-child { margin-block-end: 0 }
    .ubc-trust, .ubc-notes > p { font-weight: 650 }
    a { color: var(--ubc-color-action); text-underline-offset: 0.2em }
    small { font-size: 0.8em }
    /* Our words are English. So in an Arabic page they go from left to right, and stand at the same side as the others. */
    span[lang] { unicode-bidi: isolate; direction: ltr }
    p[lang], p:has(> [lang]):not([dir]) { direction: ltr; text-align: left; &:dir(rtl) { text-align: right } }
`

/**
 * What your app says about the text of a `ubc-prose`. It is the list of sources with what your app checked. It also says when a text is too long
 * to show whole.
 *
 * It stands after the text and never in it. So a text that copies these words has them in the wrong place. The words are in the shadow root,
 * where no text and no stylesheet of your app reaches them.
 *
 * The server can write the words with `notesToHtml`. When a script gives the text to `ubc-prose`, they come by themselves.
 * With nothing to say, it shows nothing.
 *
 * @element ubc-sources
 * @attr {string} for - The id of the `ubc-prose` that it is about. Without it, that is the last `ubc-prose` before it in the same parent.
 * @slot - The words, as the HTML that `notesToHtml` made.
 */
export class UbcSources extends UbcElement {
  static tag = 'ubc-sources'
  static observedAttributes = ['for']
  static styles = `
    :host { display: block }
    .ubc-notes {
      max-inline-size: var(--ubc-prose-width, 68ch);
      margin-block: var(--ubc-space-4);
      padding: var(--ubc-space-3);
      border: 1px solid transparent; /* forced colours show it */
      border-radius: var(--ubc-surface-radius, var(--ubc-radius));
      background: var(--ubc-color-surface);
      color: var(--ubc-color-text);
      font-size: 0.875em;
      text-align: start;
      overflow-wrap: anywhere;
    }
    :is(h1, h2, h3, h4, h5, h6) { margin: 0 0 var(--ubc-space-2); font-size: 1em; font-weight: 700; line-height: inherit }
    ol { margin: 0; padding-inline-start: 1.5em }
    li + li { margin-block-start: var(--ubc-space-3) }
    ${sourceStyles}
    @media print { .ubc-notes { border-color: var(--ubc-color-line) } } /* paper leaves out the background */
  `

  declare for: Setting

  #box = make('div')
  /** What `#box` shows, when a ubc-prose gave it. */
  #parts: Passed[] | undefined
  /** The text that the words in `#box` are about, and its version. */
  #about: { prose: Element | undefined; version: number } | undefined
  /** The text whose marks look in the list that is in `#box`. */
  #told: Element | undefined
  /** A link to an id finds nothing in a shadow root. So an empty part for each source stays outside, and a slot shows it at its item.
   * There is always one while `#box` has words, so we see when the app takes them away. */
  #targets: Element[] = []

  constructor() {
    super()
    this.shadowRoot.append(this.#box, make('slot'))
    new MutationObserver(() => this.changed()).observe(this, { childList: true })
  }

  override connectedCallback(): void {
    super.connectedCallback()
    addPlace(this, () => this.changed())
  }

  disconnectedCallback(): void {
    removePlace(this)
    if (this.#told) drawMarks(this.#told)
  }

  #setTargets(): void {
    const ids = [...this.#box.querySelectorAll('li[id]')].map(({ id }) => id)
    if (!ids[0] && this.#box.firstChild) ids.push('')
    if (this.#isWhole() && ids.length === this.#targets.length && ids.every((id, n) => id === this.#targets[n]!.slot))
      return
    this.#targets = ids.map((id) => make('span', id ? { id, slot: id } : { hidden: true }))
    this.replaceChildren(...this.#targets)
  }

  /** Whether our empty parts, and nothing else, are inside. */
  #isWhole = () =>
    this.childNodes.length === this.#targets.length && this.#targets.every((each) => each.parentNode === this)

  #clear(): void {
    this.#box.replaceChildren()
    this.#parts = undefined
    this.#about = undefined
  }

  protected render(): void {
    const prose = proseOf(this)
    if (this.hasAttribute('for') && !prose) this.warn('for must be the id of a <ubc-prose>.')
    const notes = notesOf(prose)
    const about = this.#about
    // The words were about another text, or about one that is not there any more. A text that comes later than our words is the one of them.
    if (about && (about.prose ? about.prose !== prose || about.version !== versionOf(prose) : this.#parts))
      this.#clear()
    if (notes) {
      const parts = withSlots(notes)
      if (!this.#parts) this.#box.replaceChildren()
      change(this.#box, this.#parts ?? [], parts)
      this.#parts = parts
    } else {
      const content = [...this.childNodes].filter((each) => !this.#targets.includes(each as Element))
      // The app made it empty, or gave it other words.
      if (this.#parts || !this.#isWhole()) this.#clear()
      if (content.some((each) => each.nodeType === 1 || each.textContent!.trim())) {
        this.#box.replaceChildren(...content)
        for (const item of this.#box.querySelectorAll('li[id]'))
          (item.querySelector('p') ?? item).prepend(make('slot', { name: item.id }))
      }
    }
    this.#about = this.#box.firstChild ? { prose, version: versionOf(prose) } : undefined
    this.#setTargets()
    const before = this.#told
    this.#told = this.#box.querySelector('ol') ? prose : undefined
    if (before && before !== this.#told) drawMarks(before)
    if (this.#told) drew(this, this.#told)
  }
}
