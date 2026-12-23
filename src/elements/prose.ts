import { UbcElement, type Setting } from '../base.ts'
import { GrowingProse } from '../markdown-dom.ts'
import { readLinks, type ProseOptions } from '../markdown.ts'
import type { Source } from '../source.ts'

const isSources = (value: unknown): value is Source[] =>
  Array.isArray(value) && value.every((source) => typeof source?.id === 'string' && /^[\w.-]{1,64}$/.test(source.id) && typeof source.title === 'string')

let count = 0

/**
 * Shows long text from an AI or from a person. The text is Markdown, and it is never read as HTML.
 *
 * The server can write the finished text with `markdownToHtml`. The element leaves it as it is, until a script sets `text` or calls `add`.
 * A script can also give the Markdown to the element. Both ways make the same page from the same text.
 *
 * It reads paragraphs, headings with `#`, lists, quotes, code, **strong**, *emphasis*, deleted words, links, tables, rules, maths and
 * source marks. HTML shows as words, and a picture shows as its description. Nothing in the text loads anything.
 *
 * @element ubc-prose
 * @attr {string} links - The addresses that a link in the text can start with, with a space between two: "https://ubc.ca/notes /files". The pages of your own app also need it. The default is none. Any other link shows as its words and its address.
 * @attr {number} heading - The level of the heading that `#` makes, from 1 to 6. The default is 3.
 * @attr {"model" | "person"} from - Who wrote the text. For "person", the list of sources has no words on trust. The default is "model".
 * @attr {boolean} writing - More words will come. What the element cannot judge yet, such as half of a link, waits. Turn it off at the end of the text.
 * @slot - The text, as the HTML that `markdownToHtml` made.
 */
export class UbcProse extends UbcElement {
  static tag = 'ubc-prose'
  static observedAttributes = ['links', 'heading', 'from', 'writing']
  static switches = ['writing']
  static styles = ':host { display: block }'

  declare links: Setting
  declare heading: Setting<number>
  declare from: 'model' | 'person' | null | undefined
  declare writing: boolean | null | undefined

  #text = ''
  #sources: Source[] = []
  /** The part of the text that `#prose` has. */
  #drawn = 0
  #prose: GrowingProse | undefined
  #options: ProseOptions = { key: `prose-${++count}` }
  #settings = ''
  /** A script gave a text, so what the server wrote goes. */
  #hasText = false

  constructor() {
    super()
    this.shadowRoot.append(document.createElement('slot'))
  }

  /** The whole text, as Markdown. When the new text starts with the old one, only the end is new, and a selection stays. */
  get text(): string { return this.#text }
  set text(value: string) {
    if (typeof value === 'string' && !value.startsWith(this.#text)) this.#prose = undefined
    this.#take(value)
  }

  /** The sources that the text can cite with a mark, such as `[^week3]`. Set `known` only for a source that your app found itself. */
  get sources(): Source[] { return this.#sources }
  set sources(value: Source[]) {
    if (!isSources(value)) {
      this.warn('sources must be a list of { id, title }. An id has only letters, digits, "_", "." and "-", and at most 64.')
      return
    }
    if (value.some(({ known, places }) => Array.isArray(places) && places.some((place) => place?.checked && !(known && place.quote))))
      this.warn('a place is checked only when it has a quote and its source is known.')
    this.#sources = value
    this.changed()
  }

  /** Adds words at the end of the text. Call it for each piece of a reply that arrives. */
  add(words: string): void {
    this.#take(typeof words === 'string' ? this.#text + words : words)
  }

  #take(text: string): void {
    if (typeof text !== 'string') {
      this.warn('text must be text.')
      return
    }
    this.#text = text
    this.#hasText = true
    this.changed()
  }

  protected render(): void {
    const links = this.getAttribute('links')?.match(/\S+/g) ?? []
    const heading = Number(this.getAttribute('heading') || 3) as 3
    const from = this.getAttribute('from') === 'person' ? 'person' : 'model'
    if (readLinks(links).length < links.length) this.warn('links has an address that lets nothing through. Write it as "https://ubc.ca/notes" or "/notes".')
    const isWriting = this.isOn('writing')
    if (!this.#hasText) return
    const settings = JSON.stringify([links, heading, from])
    if (!this.#prose || settings !== this.#settings) {
      this.#settings = settings
      this.#prose = new GrowingProse(this, Object.assign(this.#options, { links, heading, from }))
      this.#drawn = 0
      this.replaceChildren()
    }
    this.#options.sources = this.#sources
    this.#prose.add(this.#text.slice(this.#drawn))
    this.#drawn = this.#text.length
    this.#prose.draw(isWriting)
  }
}
