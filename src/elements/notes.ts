import { UbcElement, type Setting } from '../base.ts'
import { makeVoice } from '../announce.ts'
import type { Words } from '../language.ts'
import type { Around, Desk, Note, Read } from '../notes/desk.ts'
import { ours, textOf } from '../notes/find.ts'
import { makeForm } from '../notes/form.ts'
import { makeItems } from '../notes/items.ts'
import { makeList } from '../notes/list.ts'
import { layouts, pageStyles } from '../notes/looks.ts'
import { make } from '../notes/make.ts'
import { makeMarks } from '../notes/marks.ts'
import { makeNumbers } from '../notes/numbers.ts'
import { makeOpen } from '../notes/open.ts'
import { makePaint } from '../notes/paint.ts'
import { makeRow } from '../notes/row.ts'
import { makeSelected } from '../notes/selection.ts'
import { makeSentences } from '../notes/sentences.ts'
import { defaults, wordOf, type NoteWords, type Word, type WordName } from '../notes/words.ts'
import { makeWriter } from '../notes/write.ts'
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

  #words: NoteWords = {}
  #word: Word = wordOf({})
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
  #voice = makeVoice('status')
  #changes = new MutationObserver((records) => this.#hear(records))
  #sizes = new ResizeObserver(() => this.changed())
  #slot = Object.assign(make('slot'), { name: 'write' })
  /** The parts. src/notes/desk.ts says what each one owns. */
  #desk = this.#makeDesk()

  constructor() {
    super()
    const { open } = this.#desk
    this.shadowRoot.append(make('slot'), this.#slot, this.#voice.region)
    this.addEventListener('keydown', (event) => open.onKey(event))
    this.addEventListener('focusin', ({ target }) => open.onFocusIn(target))
    this.addEventListener('click', ({ target }) => open.onClick(target))
    this.addEventListener('focusout', ({ target }) => open.onFocusOut(target))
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
    this.#desk.selected.listen()
  }

  /** The order matters: the text of the app is healed while our numbers still stand in it, and it is whole when they are gone. */
  disconnectedCallback(): void {
    const { marks, numbers, paint, row, selected } = this.#desk
    this.#hear(this.#changes.takeRecords())
    this.#changes.disconnect()
    this.#sizes.disconnect()
    this.#voice.stop()
    this.#stop()
    selected.stop()
    row.part.remove()
    paint.clear()
    marks.heal()
    numbers.remove()
    marks.join()
  }

  /**
   * All the notes, for an app that draws with a script. They take the place of the list in the HTML.
   * Each one is `{ id, quote, text }`. It can have `before` and `after` (the words around the quotation), `at` (its place in the text), `by`, `kind` and `lang`.
   * An item that is in the HTML too keeps its `<li>`. Only the `<blockquote>` and the `<p>` that are its children change. Its other parts, such as a form or a menu, stay.
   * When the list or a note in it is not right, it warns, and the last notes stay.
   */
  get notes(): NoteItem[] {
    return this.#desk.list.read()
  }
  set notes(value: NoteItem[]) {
    this.#desk.list.set(value)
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
    this.#desk.list.writeAgain()
    this.changed()
  }

  /** The steps of one drawing. Their order matters. */
  protected render(): void {
    const { marks, list, numbers, items, writer, open } = this.#desk
    const parts = this.#findParts()
    if (!parts) return
    const { text } = parts
    addSheet(this, pageStyles) // before the highlights, or Safari does not paint them
    parts.list.role = 'list' // Safari forgets it, because the list has no marks

    const name = this.#layoutName()
    writer.prepare(text)
    this.#start(name, text, parts.list)

    this.#hear(this.#changes.takeRecords()) // in a background tab, the drawing can come before the observer reports
    marks.heal()
    list.take(parts.list)
    let read = textOf(text)
    const placed = list.find(read)
    if (numbers.put(text, read, placed)) read = textOf(text)
    items.putLost()

    this.#show(placed, read)
    open.giveFocus()
    writer.finish()
    this.#changes.takeRecords() // these changes are ours
  }

  /** The text and the list. It makes a list when the app has none. */
  #findParts(): { text: HTMLElement; list: HTMLElement } | undefined {
    const part = <E extends HTMLElement>(selector: string) => this.querySelector<E>(`:scope > ${selector}`)
    const text = part('article') ?? part(`:not(ol, ul, form, [slot], [${ours}])`)
    let list = part(`:is(ol, ul):not([${ours}])`)
    if (!text || !list) {
      if (document.readyState === 'loading') return undefined // the rest of the HTML comes
      if (!text) {
        this.warn('needs an <article> with the text.')
        return undefined
      }
      text.after((list = make('ol')))
    }
    return { text, list }
  }

  #layoutName(): string {
    const wanted = this.getAttribute('layout') || 'margin'
    const name = Object.hasOwn(layouts, wanted) ? wanted : 'margin'
    if (name !== wanted) this.warn(`has no layout "${wanted}". It has: ${Object.keys(layouts).join(', ')}.`)
    return name
  }

  /** Starts the layout, when it or its text or its list is another one. */
  #start(name: string, text: HTMLElement, list: HTMLElement): void {
    const { open, row } = this.#desk
    const old = this.#layout
    if (old?.name === name && old.text === text && old.list === list) return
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
        bar: row.bar,
        word: (...all) => this.#word(...all),
        open: (id) => open.show(id),
        close: (id) => open.hide(id),
        changed: () => this.changed(),
        say: (words) => this.#say(words),
      }),
    }
    if (!many) open.keepLast()
  }

  /** Gives the notes and the form to the layout, and paints their words. */
  #show(placed: readonly Note[], read: Read): void {
    const { list, items, writer, paint } = this.#desk
    const shown = items.show(placed, read)
    const { form, at, lit } = writer.draw(read, list.all.length)
    const painted = [...shown, ...(lit ? [{ range: lit, isOpen: true }] : [])]
    if (form) shown.splice(placed.filter(({ place }) => place!.start < at).length, 0, form)
    this.#slot.hidden = !form
    this.#layout!.draw(shown)
    paint.draw(painted, placed, read)
  }

  #hear(records: MutationRecord[]): void {
    for (const { type, target } of records) if (type === 'characterData') this.#desk.marks.hear(target)
    if (records.length) this.changed()
  }

  /** The layout ends, and the form and the items go back to their places in the HTML of the app. */
  #stop(): void {
    const { form, items } = this.#desk
    this.#layout?.stop()
    form.putBack()
    this.#layout = undefined
    items.stop()
  }

  #say(words: Words): void {
    this.#voice.say(() => words)
  }

  #makeDesk(): Desk {
    // Each part reads another part only when it works, and all of them are here by then.
    const desk = { around: this.#makeAround() } as Desk
    desk.list = makeList(desk)
    desk.items = makeItems(desk)
    desk.numbers = makeNumbers(desk)
    desk.marks = makeMarks()
    desk.paint = makePaint()
    desk.open = makeOpen(desk)
    desk.writer = makeWriter(desk)
    desk.row = makeRow(desk)
    desk.sentences = makeSentences(desk)
    desk.selected = makeSelected(desk)
    desk.form = makeForm(desk)
    return desk
  }

  /** What the parts need of the element. Its event goes from here. */
  #makeAround(): Around {
    return {
      element: this,
      word: (...all) => this.#word(...all),
      isMany: () => !!this.#layout?.many,
      say: (words) => this.#say(words),
      changed: () => this.changed(),
      warn: (text) => this.warn(text),
      tellOpen: (id) => void this.send('ubc-note-open', { id }),
      focused: () => (this.getRootNode() as Document | ShadowRoot).activeElement,
    }
  }
}
