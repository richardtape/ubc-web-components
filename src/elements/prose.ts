import { readAddress, readLinks } from '../address.ts'
import { UbcElement, type Setting } from '../base.ts'
import { GrowingProse } from '../markdown-dom.ts'
import type { ProseOptions } from '../markdown.ts'
import { drawMarks, drawPlaces, forget, tell } from '../notes.ts'
import { isShown } from '../source-list.ts'
import { isTaught, readSource, type Source } from '../source.ts'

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
 * All in it is the text of the writer. What your app says about the text is in `ubc-sources`, after it: the list of sources with what your app
 * checked. Write both.
 *
 * It shows at most 50,000 characters, about 8,000 words of English, with 4,000 different ones, and 5,000 elements. The sources count in it. A
 * longer text ends with “…”, and `ubc-sources` says so. Put a longer reading in an ordinary page.
 *
 * @element ubc-prose
 * @attr {string} links - The addresses that a link in the text can start with, with a space between two: "https://ubc.ca/notes /files". The pages of your own app also need it. The default is none. Any other link shows as its words and its address. After a link to another site stands the name of that site.
 * @attr {number} heading - The level of the heading that `#` makes, from 1 to 6. The default is 3.
 * @attr {"model" | "person"} from - Who wrote the text. For "person", the sources are the notes of the writer: they stand at the end of the text, and nothing says what was checked. The default is "model".
 * @attr {boolean} writing - More words will come. What the element cannot judge yet, such as half of a link, waits. Turn it off at the end of the text.
 * @slot - The text, as the HTML that `markdownToHtml` made.
 */
export class UbcProse extends UbcElement {
  static tag = 'ubc-prose'
  static observedAttributes = ['links', 'heading', 'from', 'writing']
  static switches = ['writing']
  /** Nothing in the text paints above or below this box, but for the focus ring of a link in the first or the last line. The clip covers
   * nothing of what stands beside it. */
  static styles = ':host { display: block; clip-path: inset(-0.5rem -100vmax) }'

  declare links: Setting
  declare heading: Setting<number>
  declare from: 'model' | 'person' | null | undefined
  declare writing: boolean | null | undefined

  #text = ''
  #sources: Source[] = []
  /** The part of the text that `#prose` has. */
  #drawn = 0
  #prose: GrowingProse | undefined
  #options: ProseOptions = { key: `prose.${++count}` } // an app cannot give a key with a dot
  #settings = ''
  /** A script gave a text, so what the server wrote goes. */
  #hasText = false

  constructor() {
    super()
    this.shadowRoot.append(document.createElement('slot'))
    this.#watcher.observe(this, { childList: true, attributes: true, attributeFilter: ['id'] })
  }

  /** It sees when somebody else changes what is inside, or the id that a ubc-sources names. */
  #watcher = new MutationObserver((records) => this.#look(records))
  /** The first node of our last drawing. */
  #first: Node | null = null
  #look(records: MutationRecord[]): void {
    if (records.some(({ type }) => type === 'attributes')) drawPlaces()
    // Words that are only added are the page that still arrives from the server. The notes of a person can come after their marks.
    if (!this.#prose) drawMarks(this)
    if (this.#prose ? this.firstChild === this.#first : !records.some(({ removedNodes }) => removedNodes.length)) return
    // The app wrote the HTML of the server over our drawing or over the last HTML. That is another text.
    if (this.#prose) {
      this.#text = ''
      this.#hasText = false
      this.#prose = undefined
    }
    forget(this)
  }

  override connectedCallback(): void {
    super.connectedCallback()
    drawPlaces()
  }

  disconnectedCallback(): void {
    drawPlaces()
  }

  /** The whole text, as Markdown. When the new text starts with the old one, only the end is new, and a selection stays. */
  get text(): string {
    return this.#text
  }
  set text(value: string) {
    this.#look(this.#watcher.takeRecords())
    if (typeof value === 'string' && !value.startsWith(this.#text)) this.#prose = undefined
    this.#take(value)
  }

  /** The sources that the text can cite with a mark, such as `[^week3]`. Set `known` only for a source that your app found itself. */
  get sources(): Source[] {
    return this.#sources
  }
  set sources(value: Source[]) {
    const wrong: string[] = []
    // A copy, with only the parts that a source has.
    if (!Array.isArray(value)) {
      this.warn('sources must be a list of { id, title }.')
      return
    }
    const sources = value.flatMap((source) => readSource(source, (part) => wrong.push(part)) ?? [])
    if (sources.length < value.length)
      this.warn(
        'a source is left out. Each one needs a title, and an id of at most 64 letters, digits, "_", "." and "-".',
      )
    for (const part of wrong)
      if (part !== 'id' && part !== 'title') this.warn(`a source has a wrong "${part}". That part is left out.`)
    if (sources.some(({ href }) => href && !readAddress(href) && !isShown(href)))
      this.warn('a source has a wrong "href". Write a whole address, such as "https://ubc.ca/notes", or a path.')
    if (sources.some(({ known, places = [] }) => places.some(({ checked, quote }) => checked && !(known && quote))))
      this.warn('a place is checked only when it has a quote and its source is known.')
    this.#sources = sources
    this.changed()
  }

  /** Adds words at the end of the text. Call it for each piece of a reply that arrives. */
  add(words: string): void {
    this.#look(this.#watcher.takeRecords())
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
    if (readLinks(links).length < links.length)
      this.warn('links has a wrong address. Write it as "https://ubc.ca/notes" or "/notes".')
    const isWriting = this.isOn('writing')
    this.#look(this.#watcher.takeRecords())
    if (!this.#hasText) return
    // These ids decide whether a mark is one, so the text is read again when they change.
    const ids = this.#sources.map(({ id }) => id).filter((id) => from === 'person' || !isTaught(id))
    const settings = JSON.stringify([links, heading, from, ids])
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
    this.#first = this.firstChild
    this.#watcher.takeRecords() // those are ours
    const hasPlace = tell(this, this.#prose.notes, this.#options, isWriting)
    if (!hasPlace && !isWriting && from === 'model' && this.#sources[0] && this.querySelector('ubc-cite'))
      this.warn('its marks lead nowhere. Write <ubc-sources> after it.')
  }
}
