import { UbcElement, type Setting } from '../base.ts'
import { makeVoice } from '../announce.ts'
import { plain, setLanguage, setWords, type Words } from '../language.ts'
import { between } from '../notes/between.ts'
import { find, ours, textOf, type Place } from '../notes/find.ts'
import { margin } from '../notes/margin.ts'
import { one } from '../notes/one.ts'
import { defaults, wordOf, type NoteWords, type Word, type WordName } from '../notes/words.ts'
import { isTypedIn, writer, writeStyles } from '../notes/write.ts'
import { addSheet } from '../sheet.ts'

/**
 * The contract of a layout. A layout is one file in src/notes/. It says where the notes stand, and nothing else.
 *
 * The element finds the words, paints them, writes the number buttons, keeps which notes are open, and moves the focus.
 * After each change, and when its size changes, it calls `draw` with all the notes that have a place in the text.
 *
 * What a layout may do:
 * - Move an item to another place inside `host.element`, hide it with `item.hidden`, and set `item.style`. The element
 *   puts each item back and clears both, when the note loses its place and after `stop`.
 * - Add parts of its own to `host.element`, also between the paragraphs of `host.text`. Each one has the attribute
 *   `data-ubc-note` (`ours` in find.ts), or its words become a part of the text. `stop` takes them away. An `<li>` needs a list around it.
 * - Listen to anything. `stop` ends that. When something other than the element changes the place of a note, call `host.changed()`.
 *
 * What a layout must do:
 * - It brings a note that a person opened into sight. The focus goes there with `preventScroll`, so the page does not move by itself.
 * - The app can write its text again at any time, and your parts in it are gone then. The items are back in `host.list` before `draw`.
 * - `draw` gives the same page when nothing changed. It writes only what is new, and it moves an item only when it stands
 *   in the wrong place. Else the element draws for ever, and a selection in a note is lost.
 * - It changes the page only in `start`, `draw` and `stop`. The element takes any other change for one of the app, and draws again.
 * - Each item stays inside `host.element`, also a hidden one: the element takes an item that is gone for a note that the app deleted.
 *   `host.list.append(item)` puts one back.
 * - Its own buttons that belong to the whole text go in `host.bar`. All its words come from `host.word`.
 * - It leaves `host.text`, `host.list` and the content of an item where they are.
 *
 * What a style can use. Each rule starts with `ubc-notes[data-ubc-layout="<name>"]`:
 * - `[data-ubc-number]`: an item with a place. It shows its number in a circle, and it does not show its quotation.
 * - `[data-ubc-open]`: an item that is open. `.ubc-notes-number`: a button in the text. `.ubc-notes-close`: the Close button in an open item.
 */
export type Layout = {
  /** For the page, in the layer "ubc". The styles of all layouts are always there. */
  styles: string
  /** Whether several notes can be open. */
  many: boolean
  start(host: Host): {
    /** The notes in the order of the text. There can be none. Lost notes are not here: the element shows them at the end. */
    draw(shown: readonly Shown[]): void
    stop(): void
  }
}
export type Shown = {
  id: string
  /** Its place in the text, from 1. A note that a person writes now has none, and no button. */
  number: number | undefined
  /** The `<li>` of the app, or its form. The id of the form is empty. */
  item: HTMLElement
  /** The number in the text, after the last word. */
  button: HTMLButtonElement | undefined
  /** The words. It is right until the next `draw`. */
  range: Range
  isOpen: boolean
}
export type Host = {
  element: HTMLElement
  text: HTMLElement
  /** Where the items stand in the HTML of the app. */
  list: HTMLElement
  /** A place in the row above the text. The row has "Add a note" and the count too. */
  bar: HTMLElement
  word: Word
  /** A person opens this note. The focus stays where it is. Without an id, all notes open, and no event goes out. */
  open(id?: string): void
  /** A person closes this note, and the focus goes to its number. Without an id, all notes close, and the focus stays. */
  close(id?: string): void
  /** Asks for one more `draw`, in the next frame. */
  changed(): void
  /** Says words to a person who uses a screen reader. */
  say(words: Words): void
}

/** One note, for the property `notes`. */
export type NoteItem = {
  id: string | number
  quote: string
  text: string
  before?: string | null
  after?: string | null
  at?: number | null
  by?: string | null
  kind?: string | null
  lang?: string | null
}

const layouts: Record<string, Layout> = { margin, between, one }

/** The text and the notes stay in the page, so these styles go there too. */
const sharedStyles = `
  /* In forced colours only the underline is sure, so all three have one. */
  ::highlight(ubc-note) { background-color: color-mix(in oklab, var(--ubc-color-action) 13%, transparent); text-decoration: underline 2px var(--ubc-color-action) }
  ::highlight(ubc-note-over) { background-color: color-mix(in oklab, var(--ubc-color-action) 28%, transparent); text-decoration: underline 2px var(--ubc-color-action) }
  ::highlight(ubc-note-lit) { background-color: var(--ubc-color-text); color: var(--ubc-color-page); text-decoration: underline 2px }
  .ubc-notes-number, ubc-notes [data-ubc-number]::before {
    box-sizing: border-box;
    min-inline-size: 1.65rem;
    block-size: 1.65rem;
    border: 2px solid var(--ubc-color-action);
    border-radius: 1rem;
    background: var(--ubc-color-action);
    color: var(--ubc-color-on-action);
    font-size: 0.875rem;
    font-weight: 700;
    line-height: calc(1.65rem - 4px);
    text-align: center;
    print-color-adjust: exact;
  }
  .ubc-notes-number { min-block-size: 0; margin: -0.25rem 0.2em; padding: 0 0.3rem; vertical-align: 0.1em; user-select: none }
  .ubc-notes-number[aria-expanded="false"] { background: var(--ubc-color-page); color: var(--ubc-color-action) }
  ubc-notes [data-ubc-number] { position: relative; box-sizing: border-box; max-inline-size: none; margin: 0; padding-block: 0.625rem; padding-inline: 3rem 0.75rem; border-radius: var(--ubc-radius); list-style: none }
  ubc-notes [data-ubc-number]::before { content: attr(data-ubc-number); position: absolute; inset-inline-start: 0.75rem }
  ubc-notes [data-ubc-number] > blockquote, ubc-notes [data-ubc-number][hidden] { display: none }
  ubc-notes [data-ubc-open] { background: var(--ubc-color-surface) }
  .ubc-notes-close { margin: 0.5rem 0 0 }
  ubc-notes > section[data-ubc-note] > ul { padding: 0; list-style: none }
  @media (forced-colors: active) { .ubc-notes-number[aria-expanded="true"] { forced-color-adjust: none; border-color: Highlight; background: Highlight; color: HighlightText } }
`
const pageStyles =
  sharedStyles +
  writeStyles +
  Object.values(layouts)
    .map(({ styles }) => styles)
    .join('')

const isNote = (note: NoteItem | null | undefined) =>
  note != null &&
  (typeof note.id === 'string' || Number.isFinite(note.id)) &&
  typeof note.quote === 'string' &&
  typeof note.text === 'string'

function make<K extends keyof HTMLElementTagNameMap>(tag: K, ...inside: (Node | string)[]): HTMLElementTagNameMap[K] {
  const part = document.createElement(tag)
  part.append(...inside)
  return part
}

/** A note of this drawing. A lost one has no `place`. */
type Note = { id: string; item: HTMLElement; quote: string; place: Place | undefined }

/**
 * Notes that belong to exact words of a text, such as the comments of a reader.
 * @element ubc-notes
 * @attr {'margin' | 'between' | 'one'} layout - Where the notes show. "margin": beside the words. "between": below the paragraph. "one": one at a time. The default is "margin".
 * @fires {CustomEvent<{ id: string }>} ubc-note-open - A person opened a note.
 * @slot - The text in an `<article>`, then an `<ol>` with an `<li data-note="…">` for each note.
 * @slot write - A `<form>` with a field `quote`, so people can add a note. The element fills `quote`, `before`, `after` and `at`. After a script sent the words, call `form.reset()`.
 */
export class UbcNotes extends UbcElement {
  static tag = 'ubc-notes'
  static observedAttributes = ['layout']
  // A part with a slot name, such as the form, has no place here. So it does not show.
  static styles = `:host { display: block; position: relative }`
  declare layout: Setting

  #notes: NoteItem[] = []
  #words: NoteWords = {}
  #word: Word = wordOf({})
  /** The app set `notes`, and the list does not have them yet. */
  #isNew = false
  #layout:
    | {
        name: string
        text: HTMLElement
        list: HTMLElement
        many: boolean
        draw(shown: readonly Shown[]): void
        stop(): void
      }
    | undefined
  /** Each item, and a comment that keeps its place in the list while a layout has it. When the app writes its list again, the comment goes, and so does the item. */
  #places = new Map<HTMLElement, Comment>()
  #buttons = new Map<string, HTMLButtonElement>()
  /** The notes of the last drawing. */
  #all: Note[] = []
  /** The ids that are open. The last one opened last. */
  #open = new Set<string>()
  /** The note that has the focus, or gets it at the next drawing. `part` has it now. */
  #focus: { id: string; isItem: boolean; part?: EventTarget | null } | undefined
  #painted: [Highlight, Range][] = []
  #lost = make('section', make('h2'), make('p'), make('ul'))
  #voice = makeVoice('status')
  /** Each piece of text of the app that we cut for a number: its own node first, then the tails that we made. */
  #cuts: Text[][] = []
  /** The words of each own node that we cut, as the last drawing left them. */
  #heads = new WeakMap<Text, string>()
  /** The text nodes that the app wrote since the last drawing. */
  #written = new Set<Node>()
  #changes = new MutationObserver((records) => this.#hear(records))
  #sizes = new ResizeObserver(() => this.changed())
  #slot = Object.assign(make('slot'), { name: 'write' })
  #writer = writer({
    element: this,
    word: (...all) => this.#word(...all),
    say: (words) => this.#voice.say(() => words),
    changed: () => this.changed(),
    begin: () => {
      if (!this.#layout?.many) this.#open.clear()
    },
  })

  constructor() {
    super()
    this.#lost.setAttribute(ours, '')
    this.#lost.lastElementChild!.role = 'list' // Safari forgets it, because the list has no marks
    this.shadowRoot.append(make('slot'), this.#slot, this.#voice.region)
    this.addEventListener('keydown', (event) => this.#key(event))
    this.addEventListener('focusin', ({ target }) => {
      const note = this.#writer.isIn(target) ? { id: '' } : this.#noteOf(target)
      this.#focus = note && { id: note.id, isItem: this.#buttons.get(note.id) !== target, part: target }
    })
    this.addEventListener('click', ({ target }) => {
      const note = (target as Element).matches('.ubc-notes-number, .ubc-notes-close') && this.#noteOf(target)
      if (!note) return
      if (this.#open.has(note.id)) this.#hide(note.id)
      else this.#show(note.id, true)
    })
    // The app can take away the part that has the focus, to draw it again. Then the note keeps the focus. A person who goes away takes it along.
    this.addEventListener('focusout', ({ target }) =>
      queueMicrotask(() => {
        if (this.#focus?.part === target && (target as Node).isConnected && this.#focused() !== target)
          this.#focus = undefined
      }),
    )
  }

  connectedCallback(): void {
    super.connectedCallback()
    this.#changes.observe(this, {
      childList: true,
      subtree: true,
      characterData: true,
      attributeFilter: ['data-note', 'data-at', 'data-before', 'data-after'],
    })
    this.#sizes.observe(this)
    this.#writer.listen()
  }

  disconnectedCallback(): void {
    this.#hear(this.#changes.takeRecords())
    this.#changes.disconnect()
    this.#sizes.disconnect()
    this.#voice.stop()
    this.#stop()
    this.#writer.stop()
    this.#paint()
    this.#heal()
    for (const button of this.#buttons.values()) button.remove()
    this.#join()
  }

  /**
   * All the notes, for an app that draws with a script. They take the place of the list in the HTML.
   * Each one is `{ id, quote, text }`. It can have `before` and `after` (the words around the quotation), `at` (its place in the text), `by`, `kind` and `lang`.
   * An item that is in the HTML too keeps its `<li>`. Only the `<blockquote>` and the `<p>` that are its children change. Its other parts, such as a form or a menu, stay.
   * When the list or a note in it is not right, it warns, and the last notes stay.
   */
  get notes(): NoteItem[] {
    return this.#notes.map((note) => ({ ...note }))
  }
  set notes(value: NoteItem[]) {
    if (!Array.isArray(value) || !value.every(isNote)) {
      this.warn('notes must be a list of { id, quote, text }. The last notes stay.')
      return
    }
    this.#notes = value.map((note) => ({ ...note }))
    this.#isNew = true
    this.changed()
  }

  /** The app's own words, by name. Without a name, the English words stay. A name in `{}`, such as `{count}`, is filled in. */
  get words(): NoteWords {
    return this.#words
  }
  set words(words: NoteWords | null | undefined) {
    const now: NoteWords = {}
    for (const [name, text] of Object.entries(words ?? {})) {
      if (!Object.hasOwn(defaults, name))
        this.warn(`has no words with the name "${name}". It has: ${Object.keys(defaults).join(', ')}.`)
      else if (typeof text !== 'string') this.warn(`has words.${name}, and it is not text.`)
      else now[name as WordName] = text
    }
    this.#words = now
    this.#word = wordOf(now)
    this.#isNew ||= this.#notes.length > 0 // "from" is in the items
    this.changed()
  }

  protected render(): void {
    const part = <E extends HTMLElement>(selector: string) => this.querySelector<E>(`:scope > ${selector}`)
    const text = part('article') ?? part(`:not(ol, ul, form, [slot], [${ours}])`)
    let list = part(`:is(ol, ul):not([${ours}])`)
    if (!text || !list) {
      if (document.readyState === 'loading') return // the rest of the HTML comes
      if (!text) return this.warn('needs an <article> with the text.')
      text.after((list = make('ol')))
    }
    addSheet(this, pageStyles) // before the highlights, or Safari does not paint them
    list.role = 'list' // Safari forgets it, because the list has no marks

    const wanted = this.getAttribute('layout') || 'margin'
    const name = Object.hasOwn(layouts, wanted) ? wanted : 'margin'
    if (name !== wanted) this.warn(`has no layout "${wanted}". It has: ${Object.keys(layouts).join(', ')}.`)
    this.#writer.prepare(text)
    const old = this.#layout
    if (old?.name !== name || old.text !== text || old.list !== list) {
      this.#stop()
      this.dataset.ubcLayout = name
      const { many, start } = layouts[name]!
      this.#layout = {
        name,
        text,
        list,
        many,
        ...start({
          element: this,
          text,
          list,
          bar: this.#writer.bar,
          word: (...all) => this.#word(...all),
          open: (id) => this.#show(id),
          close: (id) => this.#hide(id),
          changed: () => this.changed(),
          say: (words) => this.#voice.say(() => words),
        }),
      }
      if (!many) this.#open = new Set([...this.#open].slice(-1))
    }

    this.#hear(this.#changes.takeRecords()) // in a background tab, the drawing can come before the observer reports
    this.#heal()
    this.#readList(list)
    let read = textOf(text)
    const ids = new Set<string>()
    this.#all = [...this.#places.keys()].map((item, i) => {
      let id = item.dataset.note
      if (!id) this.warn('needs data-note="…" on each <li>: the id of the note.')
      id ||= `${i + 1}`
      while (ids.has(id)) id += '+' // two notes with one id both show
      ids.add(id)
      const quote = item.querySelector('blockquote')?.textContent ?? ''
      const { before, after, at } = item.dataset
      return { id, item, quote, place: find(read.text, { quote, before, after, at: parseInt(at!) }) }
    })
    const placed = this.#all
      .filter((note) => note.place)
      .sort((a, b) => a.place!.start - b.place!.start || a.place!.end - b.place!.end)
    if (this.#putButtons(text, read, placed)) read = textOf(text)
    this.#putLost()

    const shown: Shown[] = placed.map(({ id, item, quote, place }, i) => {
      const [number, isOpen, button] = [i + 1, this.#open.has(id), this.#buttons.get(id)!]
      if (button.textContent !== `${number}`) button.textContent = `${number}`
      // No lang: most of the name is a quotation, in the language of the text.
      button.ariaLabel = plain([this.#word('number', { number, quote: quote.trim().replace(/\s+/g, ' ') })])
      button.ariaExpanded = `${isOpen}`
      item.dataset.ubcNumber = `${number}`
      item.toggleAttribute('data-ubc-open', isOpen)
      this.#putClose(item, isOpen)
      if (item.parentNode === this.#lost.lastChild) this.#places.get(item)!.after(item)
      return { id, number, item, button, range: read.rangeOf(place!.start, place!.end), isOpen }
    })
    const { form, at, lit } = this.#writer.draw(read, this.#all.length)
    const painted = [...shown, ...(lit ? [{ range: lit, isOpen: true }] : [])]
    if (form) shown.splice(placed.filter(({ place }) => place!.start < at).length, 0, form)
    this.#slot.hidden = !form
    this.#layout!.draw(shown)
    this.#paint(
      painted,
      overlaps(placed).map(({ start, end }) => read.rangeOf(start, end)),
    )
    this.#giveFocus()
    this.#writer.finish()
    this.#changes.takeRecords() // these changes are ours
  }

  /** Learns which items the list has now. An item can stand somewhere else, so its comment says if the app still has it. */
  #readList(list: HTMLElement): void {
    // An app can write one note again where a layout put it.
    for (const item of this.querySelectorAll<HTMLElement>(`[${ours}] li[data-note]`))
      if (!this.#places.has(item)) list.append(item)
    const forget = (item: HTMLElement) => {
      this.#places.get(item)!.remove()
      this.#places.delete(item)
    }
    for (const [item, place] of this.#places) {
      // The app took away the item itself, or its line in the list.
      if (place.parentNode !== list || !item.parentNode) {
        forget(item)
        if (item.parentNode !== list) item.remove()
      } else if (!this.contains(item)) place.after(item) // the app wrote its text again, and a layout had put the item there
    }
    if (this.#isNew) {
      this.#isNew = false
      const old = new Map(
        [...this.#places.keys(), ...list.querySelectorAll<HTMLElement>(':scope > li')].map((item) => [
          item.dataset.note,
          item,
        ]),
      )
      const now = this.#notes.map((note) => {
        const item = old.get(`${note.id}`) ?? make('li')
        old.delete(`${note.id}`)
        writeNote(item, note, this.#word)
        return item
      })
      for (const item of old.values()) {
        if (this.#places.has(item)) forget(item)
        item.remove()
      }
      list.append(...now.filter((item) => !item.isConnected))
    }
    for (const item of list.querySelectorAll<HTMLElement>(':scope > li')) {
      if (this.#places.has(item)) continue
      const place = document.createComment('')
      item.before(place)
      item.tabIndex = -1
      this.#places.set(item, place)
    }
  }

  /** Puts each button after the last word of its note. A button that is there already stays, with its focus. It says whether one moved. */
  #putButtons(text: HTMLElement, read: ReturnType<typeof textOf>, placed: readonly Note[]): boolean {
    for (const [id, button] of this.#buttons)
      if (!placed.some((note) => note.id === id)) {
        button.remove()
        this.#buttons.delete(id)
      }

    const groups = new Map<number | Node, { at: Node; offset: number; end: number; buttons: HTMLButtonElement[] }>()
    for (const { id, place } of placed) {
      const { start, end } = place!
      let button = this.#buttons.get(id)
      if (!button) {
        button = Object.assign(make('button'), { type: 'button' as const, className: 'ubc-notes-number' })
        button.setAttribute(ours, '')
        this.#buttons.set(id, button)
      }
      const { endContainer, endOffset } = read.rangeOf(start, end)
      // A button in a link would open the link, and one in a formula would break it. So it stands after the outermost of these.
      let whole: Element | undefined
      for (let part = endContainer.parentElement!; part !== text; part = part.parentElement!)
        if (isWhole(part)) whole = part
      const group = groups.get(whole ?? end) ?? {
        at: whole ?? endContainer,
        offset: whole ? 0 : endOffset,
        end,
        buttons: [],
      }
      group.buttons.push(button)
      groups.set(whole ?? end, group)
    }
    let isMoved = false
    // From the last to the first: a cut in a piece of text changes only what is after it.
    for (const { at, offset, buttons } of [...groups.values()].sort((a, b) => b.end - a.end)) {
      const isCut = at instanceof Text && offset < at.length
      let last: Node | null = at
      if (!isCut && buttons.every((button) => (last = last!.nextSibling) === button)) continue
      if (isCut) this.#cut(at, offset)
      ;(at as ChildNode).after(...buttons)
      isMoved = true
    }
    return this.#join() || isMoved
  }

  #hear(records: MutationRecord[]): void {
    for (const { type, target } of records) if (type === 'characterData') this.#written.add(target)
    if (records.length) this.changed()
  }

  #cut(node: Text, offset: number): void {
    let pieces = this.#cuts.find((each) => each.includes(node))
    if (!pieces) this.#cuts.push((pieces = [node]))
    pieces.splice(pieces.indexOf(node) + 1, 0, node.splitText(offset))
  }

  /**
   * Makes the text right after a change of the app. A framework keeps the node that it made, and knows nothing of our tails.
   * A tail goes only when it is sure that the app wrote the whole text again. In doubt it stays: words that stand twice are a smaller harm than words that vanish.
   */
  #heal(): void {
    this.#cuts = this.#cuts.filter(([own, ...tails]) => {
      // The browser writes in the pieces when a person types. All of them count then.
      if (own!.parentElement?.isContentEditable) return true
      const rest = tails.map((tail) => tail.data).join('')
      let last = own!
      const isInOrder = tails.every((tail) => {
        let before = tail.previousSibling
        while (before instanceof Element && before.hasAttribute(ours)) before = before.previousSibling
        const isNext = before === last
        last = tail
        return isNext
      })
      if (isInOrder) {
        const isNew =
          this.#written.has(own!) &&
          !tails.some((tail) => this.#written.has(tail)) &&
          isWholeText(own!.data, this.#heads.get(own!)!, rest)
        if (isNew) for (const tail of tails) tail.remove()
        return !isNew
      }
      // Another script cut or moved the pieces, for example to mark a word. All words are in the page, so there is nothing to mend.
      // When the app took all our tails away, only its own node can bring their words back.
      if (!tails.some((tail) => tail.isConnected) && !this.#written.has(own!)) own!.appendData(rest)
      return false
    })
    this.#written.clear()
  }

  /** Two pieces with no number between them are one again. It says whether there were any. */
  #join(): boolean {
    let isJoined = false
    this.#cuts = this.#cuts.filter((pieces) => {
      for (let i = pieces.length - 1; i > 0; i--) {
        const [before, tail] = [pieces[i - 1]!, pieces[i]!]
        if (tail.previousSibling !== before) continue
        before.appendData(tail.data)
        tail.remove()
        pieces.splice(i, 1)
        isJoined = true
      }
      this.#heads.set(pieces[0]!, pieces[0]!.data)
      return pieces.length > 1
    })
    return isJoined
  }

  #putClose(item: HTMLElement, isOpen: boolean): void {
    const close = item.querySelector(':scope > .ubc-notes-close')
    if (!isOpen) return close?.remove()
    if (!close) item.append(Object.assign(make('button'), { type: 'button', className: 'quiet ubc-notes-close' }))
    setWords(item.querySelector<HTMLElement>(':scope > .ubc-notes-close')!, [this.#word('close')])
  }

  /** The notes with no place, at the end. They always show, with their words. */
  #putLost(): void {
    const lost = this.#all.filter((note) => !note.place)
    if (!lost.length) return this.#lost.remove()
    const [title, why, list] = this.#lost.children as unknown as HTMLElement[]
    setWords(title!, [this.#word('gone')])
    setWords(why!, [this.#word('whyGone')])
    for (const { item } of lost) {
      if (item.parentNode === list) continue
      this.#reset(item)
      list!.append(item)
    }
    if (this.lastElementChild !== this.#lost) this.append(this.#lost)
  }

  /** Takes away all that this element and a layout did to an item. */
  #reset(item: HTMLElement): void {
    item.hidden = false
    for (const name of ['style', 'data-ubc-number', 'data-ubc-open']) item.removeAttribute(name)
    this.#putClose(item, false)
  }

  #stop(): void {
    this.#layout?.stop()
    this.#writer.putBack()
    this.#layout = undefined
    for (const [item, place] of this.#places) {
      this.#reset(item)
      if (place.nextSibling !== item) place.after(item)
    }
    this.#lost.remove()
  }

  /** Paints the words, and takes the old paint away. Other elements of the page have their words in the same three highlights. */
  #paint(notes: Pick<Shown, 'range' | 'isOpen'>[] = [], over: Range[] = []): void {
    if (!CSS.highlights) return // the numbers still show the places
    for (const [highlight, range] of this.#painted) highlight.delete(range)
    this.#painted = []
    const paint = (name: string, priority: number, range: Range) => {
      let highlight = CSS.highlights.get(name)
      if (!highlight) CSS.highlights.set(name, (highlight = Object.assign(new Highlight(), { priority })))
      for (const each of pieces(range)) {
        highlight.add(each)
        this.#painted.push([highlight, each])
      }
    }
    for (const { range, isOpen } of notes) paint(isOpen ? 'ubc-note-lit' : 'ubc-note', isOpen ? 2 : 0, range)
    for (const range of over) paint('ubc-note-over', 1, range)
  }

  /** The note of a number, or of something in an item. */
  #noteOf = (part: EventTarget | null) =>
    this.#all.find(({ id, item }) => item.contains(part as Node) || this.#buttons.get(id) === part)

  #focused = () => (this.getRootNode() as Document | ShadowRoot).activeElement

  /** Gives the focus to the note that a person opened, or back to the one whose parts the app wrote again. */
  #giveFocus(): void {
    const { id, isItem, part } = this.#focus ?? {}
    const focused = this.#focused()
    if (id === undefined || (part && focused && focused !== document.body)) return
    // A part that only moved gets it back. It can be a field of the app in a note.
    const target = this.contains(part as Node)
      ? (part as HTMLElement)
      : isItem
        ? this.#all.find((note) => note.id === id)?.item
        : this.#buttons.get(id)
    // Only a person who closes a note goes back to its number. Else the page stays where it is.
    target?.focus({ preventScroll: isItem || !!part })
    if (!target || !this.#focus?.part) this.#focus = undefined // it took no focus, and it must not take it later
  }

  #show(id?: string, takesFocus = false): void {
    if (id === undefined) for (const note of this.#all) this.#open.add(note.id)
    else {
      this.#writer.pause()
      const isNew = !this.#open.has(id)
      if (!this.#layout?.many) this.#open.clear()
      this.#open.delete(id)
      this.#open.add(id)
      if (takesFocus) this.#focus = { id, isItem: true }
      if (isNew) this.send('ubc-note-open', { id })
    }
    this.changed()
  }

  #hide(id?: string): void {
    if (id === undefined) this.#open.clear()
    else {
      this.#open.delete(id)
      this.#focus = { id, isItem: false }
    }
    this.changed()
  }

  #key(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
    // Not for a dialog of the app around it.
    const stop = () => {
      event.preventDefault()
      event.stopPropagation()
    }
    if (this.#writer.escape(event.target)) return stop()
    if (isTypedIn(event.target) && this.#noteOf(event.target)) return stop() // a reply in a field of the app
    const open = this.#all.filter(({ id, place }) => place && this.#open.has(id)).map(({ id }) => id)
    const id = open.find((id) => id === this.#focus?.id) ?? [...this.#open].findLast((id) => open.includes(id))
    if (id === undefined) return
    stop()
    this.#hide(id)
  }
}

/** Whether the new words of a node are the whole text, and not only a change of its `head`. `rest` is what stands after the head. */
function isWholeText(now: string, head: string, rest: string): boolean {
  if (now.endsWith(rest)) return true
  // One change in the rest leaves its start or its end as it was.
  if (
    [rest.slice(0, 20), rest.slice(-20)].some(
      (part) => part.length === 20 && now.includes(part) && !head.includes(part),
    )
  )
    return true
  // Another text: few of the long words of the head are in it, and it is no piece of the head.
  const words = head.match(/\S{4,}/g) ?? []
  return words.length > 3 && !head.includes(now) && words.filter((word) => now.includes(word)).length * 3 < words.length
}

/** A part that a number must not stand in: a control, a mark that a script can take away again, or something that draws its own content, such as a formula. An element around whole paragraphs is not one. */
const isWhole = (part: Element) =>
  part.matches('a, button, label, mark, summary, math, svg') ||
  (part.localName.includes('-') && !part.querySelector('p, li'))

/** Writes a note of the app in its item, only when it is new. So a selection in it stays. The other parts of the item can hold words that a person types. */
const written = new WeakMap<HTMLElement, string>()
function writeNote(item: HTMLElement, note: NoteItem, word: Word): void {
  const from = note.by ? plain([word('from', { by: note.by }, !note.kind)]) : ''
  const words = JSON.stringify([note, from])
  if (written.get(item) === words) return
  written.set(item, words)
  const { id, quote, text, kind, lang } = note
  item.dataset.note = `${id}`
  for (const name of ['before', 'after', 'at'] as const) {
    if (note[name] == null) delete item.dataset[name]
    else item.dataset[name] = `${note[name]}`
  }
  const who = make('p', ...(kind ? [make('b', kind), ' '] : []), from)
  const lines = text.split(/\n+/).map((line) => make('p', line))
  for (const line of lines) setLanguage(line, lang)
  const old = item.querySelectorAll(':scope > :is(blockquote, p)')
  const now = [make('blockquote', quote), ...(kind || from ? [who] : []), ...lines]
  if (old[0]) old[0].before(...now)
  else item.prepend(...now)
  for (const part of old) part.remove()
}

/** The places that two notes or more have. The notes are in the order of the text. */
function overlaps(notes: readonly Note[]): Place[] {
  const found: Place[] = []
  let last = 0
  for (const { place } of notes) {
    const { start, end } = place!
    if (start < last) found.push({ start, end: Math.min(end, last) })
    last = Math.max(last, end)
  }
  return found
}

/** A range for each piece of text in this one, without our own parts between them. Paint on a number would hide it. */
function pieces(range: Range): Range[] {
  const found: Range[] = []
  const walker = document.createTreeWalker(
    range.commonAncestorContainer,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    (node) =>
      node instanceof Element && node.hasAttribute(ours) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  )
  for (let node: Node | null = walker.currentNode; node; node = walker.nextNode()) {
    if (!(node instanceof Text) || !range.intersectsNode(node)) continue
    const piece = document.createRange()
    piece.setStart(node, node === range.startContainer ? range.startOffset : 0)
    piece.setEnd(node, node === range.endContainer ? range.endOffset : node.length)
    if (!piece.collapsed) found.push(piece)
  }
  return found
}
