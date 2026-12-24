import { UbcElement, type Setting } from '../base.ts'
import { change } from '../markdown-dom.ts'
import { addPlace, notesOf, proseOf, removePlace } from '../notes.ts'
import { el, kidsOf, type Part } from '../part.ts'

/** The part with a slot at the start of its first line of words. Before the line, Firefox would give the empty slot a line of its own. */
const withSlot = (part: Part, name: string): Part => {
  if (typeof part === 'string') return part
  const [first, ...rest] = part.kids
  return { ...part, kids: part.tag === 'p' || !first ? [el('slot', [], { name }), ...part.kids] : [withSlot(first, name), ...rest] }
}
/** The same parts, with a slot in each item that has an id. */
const withSlots = (parts: Part[]): Part[] => parts.map((part) => {
  if (typeof part === 'string') return part
  const { id } = part.attrs ?? {}
  return part.tag === 'li' && id ? withSlot(part, id) : { ...part, kids: withSlots(kidsOf(part)) }
})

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
      font-style: normal;
      text-align: start;
      overflow-wrap: anywhere;
    }
    :is(h1, h2, h3, h4, h5, h6) { margin: 0 0 var(--ubc-space-2); font-size: 1em; font-weight: 700; line-height: inherit }
    ol { margin: 0; padding-inline-start: 1.5em }
    li + li { margin-block-start: var(--ubc-space-3) }
    .ubc-place + .ubc-place { margin-block-start: var(--ubc-space-2) }
    /* An accent in the title or the quotation of a source paints on nothing of ours. The room is for the focus ring. */
    p, blockquote { margin: 0 0 var(--ubc-space-1); clip-path: inset(-0.375rem -100vmax) }
    blockquote { padding-inline-start: 1em; border-inline-start: 0.25rem solid var(--ubc-color-line) }
    .ubc-place:last-child > :last-child, .ubc-notes > p:last-child { margin-block-end: 0 }
    .ubc-trust, .ubc-notes > p { font-weight: 650 }
    a { color: var(--ubc-color-action); text-underline-offset: 0.2em }
    small { font-size: 0.8em }
    @media print { .ubc-notes { border-color: var(--ubc-color-line) } } /* paper leaves out the background */
  `

  declare for: Setting

  #box = document.createElement('div')
  /** What `#box` shows, when it came from a ubc-prose, and which one. */
  #parts: Part[] | undefined
  #from: Element | undefined
  /** A link to an id finds nothing in a shadow root. So an empty part for each source stays outside, and a slot shows it at its item. */
  #targets: Element[] = []

  constructor() {
    super()
    this.shadowRoot.append(this.#box, document.createElement('slot'))
    new MutationObserver(() => this.changed()).observe(this, { childList: true })
  }

  override connectedCallback(): void {
    super.connectedCallback()
    addPlace(this, () => this.changed())
  }

  disconnectedCallback(): void {
    removePlace(this)
  }

  #setTargets(ids: string[]): void {
    this.#targets = ids.map((id) => Object.assign(document.createElement('span'), { id, slot: id }))
    this.replaceChildren(...this.#targets)
  }

  /** Takes what the server wrote into the shadow root. */
  #takeContent(): void {
    const content = [...this.childNodes].filter((each) => !this.#targets.includes(each as Element))
    if (content.some((each) => each.nodeType === 1 || each.textContent!.trim())) {
      this.#parts = undefined
      this.#box.replaceChildren(...content)
      const items = [...this.#box.querySelectorAll('li[id]')]
      for (const item of items) (item.querySelector('p') ?? item).prepend(Object.assign(document.createElement('slot'), { name: item.id }))
      this.#setTargets(items.map(({ id }) => id))
    } else if (this.#targets[0] && !this.contains(this.#targets[0])) {
      // The app made it empty.
      this.#box.replaceChildren()
      this.#targets = []
    }
  }

  protected render(): void {
    const prose = proseOf(this)
    if (this.hasAttribute('for') && !prose) this.warn('for must be the id of a <ubc-prose>.')
    const notes = notesOf(prose)
    // The words were about another text.
    if (this.#parts && this.#from !== prose) {
      this.#parts = undefined
      this.#box.replaceChildren()
      this.#setTargets([])
    }
    if (!notes) return this.#takeContent()
    const parts = withSlots(notes)
    if (!this.#parts) this.#box.replaceChildren()
    change(this.#box, this.#parts ?? [], parts)
    this.#parts = parts
    this.#from = prose
    const ids = [...this.#box.querySelectorAll('li[id]')].map(({ id }) => id)
    if (ids.join() !== [...this.childNodes].map((each) => (this.#targets.includes(each as Element) ? (each as Element).id : '?')).join()) this.#setTargets(ids)
  }
}
