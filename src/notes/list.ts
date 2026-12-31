// The notes: what the app gave, or what the server wrote in the page. It keeps the item of each one, and its place in the list.
import type { NoteItem } from '../elements/notes.ts'
import { plain, setLanguage } from '../language.ts'
import type { Desk, List, Note, Read } from './desk.ts'
import { find, ours } from './find.ts'
import { make } from './make.ts'
import type { Word } from './words.ts'

class ListOfNotes implements List {
  #desk: Pick<Desk, 'around'>
  #notes: NoteItem[] = []
  /** The app set `notes`, and the list does not have them yet. */
  #isNew = false
  /** Each item, and a comment that keeps its place in the list while a layout has it. When the app writes its list again, the comment goes, and so does the item. */
  #places = new Map<HTMLElement, Comment>()
  #all: Note[] = []

  constructor(desk: Pick<Desk, 'around'>) {
    this.#desk = desk
  }

  get all(): readonly Note[] {
    return this.#all
  }

  items(): HTMLElement[] {
    return [...this.#places.keys()]
  }

  read(): NoteItem[] {
    return this.#notes.map((note) => ({ ...note }))
  }

  set(value: NoteItem[]): void {
    const { around } = this.#desk
    if (!Array.isArray(value) || !value.every(isNote)) {
      around.warn('notes must be a list of { id, quote, text }. The last notes stay.')
      return
    }
    this.#notes = value.map((note) => ({ ...note }))
    this.#isNew = true
    around.changed()
  }

  writeAgain(): void {
    this.#isNew ||= this.#notes.length > 0 // "from" is in the items
  }

  putBack(item: HTMLElement): void {
    const place = this.#places.get(item)!
    if (place.nextSibling !== item) place.after(item)
  }

  /** An item can stand somewhere else, so its comment says if the app still has it. */
  take(list: HTMLElement): void {
    this.#findMoved(list)
    if (this.#isNew) {
      this.#isNew = false
      this.#writeNotes(list)
    }
    for (const item of list.querySelectorAll<HTMLElement>(':scope > li')) {
      if (this.#places.has(item)) continue
      const place = document.createComment('')
      item.before(place)
      item.tabIndex = -1
      this.#places.set(item, place)
    }
  }

  find(read: Read): Note[] {
    const { around } = this.#desk
    const ids = new Set<string>()
    this.#all = this.items().map((item, i) => {
      let id = item.dataset.note
      if (!id) around.warn('needs data-note="…" on each <li>: the id of the note.')
      id ||= `${i + 1}`
      while (ids.has(id)) id += '+' // two notes with one id both show
      ids.add(id)
      const quote = item.querySelector('blockquote')?.textContent ?? ''
      const { before, after, at } = item.dataset
      return { id, item, quote, place: find(read.text, { quote, before, after, at: parseInt(at!) }) }
    })
    return this.#all
      .filter((note) => note.place)
      .sort((a, b) => a.place!.start - b.place!.start || a.place!.end - b.place!.end)
  }

  /** Takes in the items that the app wrote again, and lets go of those that it took away. */
  #findMoved(list: HTMLElement): void {
    const { element } = this.#desk.around
    // An app can write one note again where a layout put it.
    for (const item of element.querySelectorAll<HTMLElement>(`[${ours}] li[data-note]`))
      if (!this.#places.has(item)) list.append(item)
    for (const [item, place] of this.#places) {
      // The app took away the item itself, or its line in the list.
      if (place.parentNode !== list || !item.parentNode) {
        this.#forget(item)
        if (item.parentNode !== list) item.remove()
      } else if (!element.contains(item)) place.after(item) // the app wrote its text again, and a layout had put the item there
    }
  }

  #forget(item: HTMLElement): void {
    this.#places.get(item)!.remove()
    this.#places.delete(item)
  }

  /** The notes of the app take the place of the list. An item with the same id stays. */
  #writeNotes(list: HTMLElement): void {
    const old = new Map(
      [...this.#places.keys(), ...list.querySelectorAll<HTMLElement>(':scope > li')].map((item) => [
        item.dataset.note,
        item,
      ]),
    )
    const now = this.#notes.map((note) => {
      const item = old.get(`${note.id}`) ?? make('li')
      old.delete(`${note.id}`)
      writeNote(item, note, this.#desk.around.word)
      return item
    })
    for (const item of old.values()) {
      if (this.#places.has(item)) this.#forget(item)
      item.remove()
    }
    list.append(...now.filter((item) => !item.isConnected))
  }
}

const isNote = (note: NoteItem | null | undefined) =>
  note != null &&
  (typeof note.id === 'string' || Number.isFinite(note.id)) &&
  typeof note.quote === 'string' &&
  typeof note.text === 'string'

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

/** Makes the list of the notes of one element. */
export const makeList = (desk: Pick<Desk, 'around'>): List => new ListOfNotes(desk)
