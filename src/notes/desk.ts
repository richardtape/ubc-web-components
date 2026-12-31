// What the parts of ubc-notes give to each other. The element makes the parts, and gives each one the desk: all of them together.
// A part on this page reads another one only when it works, and never imports its file. So this page is the map of who owns what.
//
// The notes that are there: list.ts, items.ts, numbers.ts, marks.ts, paint.ts and open.ts.
// The note that a person writes: write.ts, row.ts, sentences.ts, selection.ts and form.ts.
// Any file may import the helpers: fields.ts, find.ts, make.ts, split.ts and words.ts.
// The layouts are margin.ts, between.ts and one.ts, with panel.ts for two of them. Their contract is in src/elements/notes.ts, and
// they know nothing of the desk. looks.ts has the list of them, and all styles.
import type { NoteItem, Shown } from '../elements/notes.ts'
import type { Words } from '../language.ts'
import type { Anchor, Place, textOf } from './find.ts'
import type { Word } from './words.ts'

/** The text of one drawing. */
export type Read = ReturnType<typeof textOf>

/** A note of this drawing. A lost one has no `place`. */
export type Note = { id: string; item: HTMLElement; quote: string; place: Place | undefined }

/** What the parts need of the element. */
export type Around = {
  element: HTMLElement
  word: Word
  /** The layout can show several open notes. */
  isMany(): boolean
  /** Says words to a person who uses a screen reader. */
  say(words: Words): void
  /** Draws in the next frame. */
  changed(): void
  /** Tells the developer what is wrong, in the console. */
  warn(text: string): void
  /** Tells the app that a person opened a note: `ubc-note-open`. */
  tellOpen(id: string): void
  /** What has the focus, in the page or in the shadow root around the element. */
  focused(): Element | null
}

/** list.ts owns the notes of the app, their items, and the place of each item in the list. */
export type List = {
  /** The notes of the last drawing. */
  readonly all: readonly Note[]
  /** The items that the list has now. */
  items(): HTMLElement[]
  /** A copy of the notes that the app gave. */
  read(): NoteItem[]
  /** The app gives all notes. A wrong list warns, and the last notes stay. */
  set(value: NoteItem[]): void
  /** The words of the app are new, and some of them are in the items. */
  writeAgain(): void
  /** Learns which items the list has now, and writes the notes of the app in it. */
  take(list: HTMLElement): void
  /** Finds the words of each note. It gives the notes that have a place, in the order of the text. */
  find(read: Read): Note[]
  /** Puts an item back in its place in the list. */
  putBack(item: HTMLElement): void
}

/** items.ts owns what we write on the item of a note, and the section with the notes that have no place. */
export type Items = {
  /** Writes the number, and whether it is open, on each note and its button. */
  show(placed: readonly Note[], read: Read): Shown[]
  /** Shows the notes with no place at the end, with their words. */
  putLost(): void
  /** Each item is as the app made it, in its place. */
  stop(): void
}

/** numbers.ts owns the number buttons in the text. */
export type Numbers = {
  of(id: string): HTMLButtonElement | undefined
  /** Puts each button after the last word of its note. It says whether the text has other pieces now. */
  put(text: HTMLElement, read: Read, placed: readonly Note[]): boolean
  /** Takes all buttons out of the text. */
  remove(): void
}

/** marks.ts owns the pieces of the text of the app that we cut for a number. Only it cuts a piece, or puts two together. */
export type Marks = {
  /** The app or a person wrote in this piece of text. */
  hear(node: Node): void
  cut(node: Text, offset: number): void
  /** Makes the text right after a change of the app. */
  heal(): void
  /** Two pieces with no number between them are one again. It says whether there were any. */
  join(): boolean
}

/** paint.ts owns the ranges of this element in the highlights of the page. */
export type Paint = {
  /** Paints the words, and takes the old paint away. `placed` are the notes in the order of the text. */
  draw(notes: readonly Pick<Shown, 'range' | 'isOpen'>[], placed: readonly Note[], read: Read): void
  clear(): void
}

/** open.ts owns which notes are open, and which note has the focus. */
export type Open = {
  isOpen(id: string): boolean
  /** Opens a note, or all of them without an id. */
  show(id?: string, takesFocus?: boolean): void
  /** Closes a note, or all of them without an id. */
  hide(id?: string): void
  /** A person starts to choose or to write. Where only one note can be open, the open one closes. */
  giveWay(): void
  /** Only the last one that opened stays open. */
  keepLast(): void
  /** After a drawing: the focus goes to the note that a person opened, or back to the one whose parts the app wrote again. */
  giveFocus(): void
  onFocusIn(target: EventTarget | null): void
  onFocusOut(target: EventTarget | null): void
  onClick(target: EventTarget | null): void
  onKey(event: KeyboardEvent): void
}

/** What a person does now with a note of their own. */
export type Mode = 'rest' | 'choose' | 'write'

/** What the writer gives to a drawing. `form` goes to the layout, and `at` is its place in the text. `lit` are the words to paint. */
export type Written = { form?: Shown; at: number; lit?: Range | undefined }

/** write.ts owns the note that a person writes: its words, their place, the mode, and what gets the focus next. */
export type Writer = {
  readonly mode: Mode
  /** The words of the note. They stay while the form is closed for another note. */
  readonly anchor: Anchor | undefined
  /** Where they stand in the text. Without it, they are not there now. */
  readonly place: Place | undefined
  /** They wanted to write about other words, and got this note back. */
  readonly isUnfinished: boolean
  /** The part of the page with the text. */
  readonly text: HTMLElement
  /** The text of the last drawing. Before the first one there is none. */
  readonly read: Read | undefined

  /** Before the text is read: finds the form, and puts our parts where they belong. */
  prepare(text: HTMLElement): void
  /** With the text of this drawing, and how many notes there are. */
  draw(read: Read, count: number): Written
  /** After the layout: the focus, the scroll and the button of a selection. */
  finish(): void
  /** Escape. It says whether the key was for this. */
  escape(target: EventTarget | null): boolean
  /** Another note opens. The words and their place stay. */
  pause(): void

  /** The person chooses a sentence. */
  choose(): void
  /** The person writes about these words. */
  write(place: Place, isFromSelection: boolean): void
  /** The person pressed the button of a selection. A note that waits stays on its own words. An empty one can have others. */
  writeAbout(place: Place): void
  /** Opens the form with the words that it has. */
  open(): void
  /** Choosing or writing ends for now. The words and their place stay. */
  rest(): void
  /** The note is stored, or the person does not want it. */
  close(): void
  /** An app that sends with a script emptied its form. */
  closeAfterReset(hasFocus: boolean): void
  /** Takes words from the start or the end of what the note is about. */
  shorten(fromStart: number, fromEnd: number): void
  /** The form came back from the server with these words. */
  restore(anchor: Anchor): void
  /** The form is gone, and its words with it. */
  forget(): void
  /** Says words of the text, for a screen reader. */
  sayText(words: string, ...before: Words): void
}

/** row.ts owns the row above the text: *Add a note*, the buttons of the layout, and the count. */
export type Row = {
  readonly part: HTMLElement
  /** The place for the buttons of a layout. */
  readonly bar: HTMLElement
  /** The button *Add a note*. */
  readonly add: HTMLElement
  /** Puts the row above the text. */
  put(): void
  draw(count: number): void
}

/** sentences.ts owns the choice of a sentence: which one it is now, and the buttons for it. */
export type Sentences = {
  /** What stands in the row while a person chooses. */
  readonly parts: readonly HTMLElement[]
  /** The button *Next sentence*. */
  readonly next: HTMLElement
  /** Starts at the first sentence in sight. */
  start(): void
  /** Shows the buttons while a person chooses. It gives the words of the sentence. */
  draw(): Range | undefined
  /** After the layout: the sentence is in sight. */
  finish(): void
}

/** selection.ts owns the words that a person selected, and the button for them. */
export type Selected = {
  /** Puts the button after the text. */
  put(): void
  draw(): void
  /** The selection got its note. */
  forget(): void
  /** Looks what is selected now, and shows the button or hides it. */
  look(): void
  listen(): void
  stop(): void
}

/** form.ts owns the form of the app, its place in the HTML, and our parts in it. The form is never copied and never emptied. */
export type Form = {
  readonly part: HTMLFormElement | undefined
  isIn(part: EventTarget | null): boolean
  /** A person typed something in it. */
  isTyped(): boolean
  /** What gets the focus when it opens. */
  first(): HTMLElement | undefined
  /** Finds the form of the app, which can be a new one or gone. */
  find(): void
  /** Puts our parts in it. */
  put(): void
  /** Writes our words. */
  drawWords(): void
  /** Writes the words of the note and their place in the fields of the app. */
  fill(): void
  /** Shows what the note is about. */
  drawNote(): void
  /** The form goes back to its place in the HTML of the app. */
  putBack(): void
  /** After the layout: learns whether the form stands in the element itself. */
  learnHome(): void
}

/** All parts of one element. */
export type Desk = {
  around: Around
  list: List
  items: Items
  numbers: Numbers
  marks: Marks
  paint: Paint
  open: Open
  writer: Writer
  row: Row
  sentences: Sentences
  selected: Selected
  form: Form
}
