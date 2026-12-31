// What the parts of ubc-upload give to each other. The element makes the parts, and gives each one the desk: all of them
// together. A part reads another part only when it works. So this page is the map of who owns what.
// rows.ts, words.ts, places.ts and voice.ts need no other part, and say their own face. A part can call the functions of places.ts,
// because they have no state. Three helpers have no state: file-line.ts (the line of one file), looks.ts (the styles) and post.ts (the fields of a post).
import type { cleanPhoto } from '../clean-photo.ts'
import type { isOurs, makeId, removeFile, sendFile } from '../send-file.ts'
import type { Page } from './places.ts'
import type { Chosen, Place, Row } from './rows.ts'
import type { Voices } from './voice.ts'
import type { Sentences } from './words.ts'

/** What the parts need of the element, and of the browser around it. A test gives a stand-in. */
export type Host = {
  /** The element is in the page. */
  readonly isConnected: boolean
  /** A fieldset around the element is disabled. */
  readonly isDisabled: boolean
  /** The address of the page. */
  readonly address: string
  /** A setting of the element: the text of its attribute, or null. */
  setting(name: 'to' | 'next'): string | null
  /** A setting that is on or off. */
  isOn(name: 'at-once' | 'clean-photos'): boolean
  /** Tells the developer what is wrong, in the console. */
  warn(text: string): void
  /** Checks the settings and draws, in the next frame. */
  changed(): void
  /** Reads the page, then draws. It does so at once, because the focus must have a place to go. */
  refresh(): void
  /** Tells the app that the list is another one: `ubc-files`. */
  tellFiles(): void
  /** Tells the app that all files are stored: `ubc-uploaded`. It is false when the app stops the last step. */
  tellStored(stored: number): boolean
  /** The desks of all uploads of this page, in its order. This one is in it while it is in the page. */
  all(): Desk[]
  /** What has the focus, also inside an element. It is null when nothing has it, or only the body. */
  focused(): Element | null
  /** The browser asks before the person leaves the page, or no longer. */
  askBeforeLeaving(isOn: boolean): void
  /** Opens `next`. Without it, it opens this page again. */
  open(next: string | undefined): void
}

/** What a person asked of a form. All uploads in it share this. */
export type Press = {
  /** The person pressed a button of the form, so the form goes on when all files are stored. For one file, `asked` in its row says that it goes. */
  isOn: boolean
  /** The part of the upload that heard the press. It ends the press when its element leaves the page. */
  owner?: object
  /** The form is a larger one, also when the app takes `to` away before the end. */
  isPart?: boolean
  button?: HTMLButtonElement | HTMLInputElement | null
  /** Where the focus was at the last press. It is undefined when the element tries by itself. */
  from?: Element | null | undefined
  /** The last submit since the page opened or was reset, or the move to `next`. */
  last?: { defaultPrevented?: boolean }
}

/** The way to the server, and what goes there. A test answers in its place. */
export type Server = {
  send: typeof sendFile
  remove: typeof removeFile
  clean: typeof cleanPhoto
  isOurs: typeof isOurs
  newId: typeof makeId
  /** What goes with each file: the other fields of the form. A larger form gives only its hidden ones. */
  fields(form: HTMLFormElement, isPart: boolean, button?: Press['button']): [string, string][]
}

/** list.ts owns the files. Only it adds a file to the list, or takes one out. */
export type List = {
  /** The stored files of the app, then the others in the order that they came. */
  readonly rows: readonly Row[]
  /** The files that count in the form. As with every field, a disabled input sends nothing. */
  readonly counted: Row[]
  /** The files that are chosen and not stored. A refused file is not in it. */
  readonly waiting: File[]
  /** The last files were dropped where no place takes them. */
  readonly isMissed: boolean
  /** The server has as many files as all places together take. */
  readonly isAllFull: boolean
  /** The server has as many files as this place takes. With a limit of one, a new file replaces the old one. */
  isFull(place: Place): boolean
  /** Reads the list of the app. A file in that list is stored, whatever we thought of it. */
  read(): void
  /** The person chose files, or dropped them. */
  add(place: Place, chosen: Chosen[]): void
  /** The person dropped files where no place takes them. */
  miss(): void
  /** Takes a file out of the list. If it is on its way, that stops. */
  drop(row: Row): void
  /** The server removed this file. It stays out, also while the list of the app still has it. */
  forget(row: Row): void
  /** Takes away the files whose form went. Those in the list of the app stay. */
  forgetGone(): void
}

/** sending.ts owns one run. Only it knows if files are sent now, or if sending is held. */
export type Sending = {
  /** A run goes on: it sends a file, or waits for a Remove. */
  readonly isRunning: boolean
  /** A file is on its way now. */
  readonly isPosting: boolean
  /** Sends the files that wait for no press. */
  start(): void
  /** With `at-once`, after a limit is higher or a fieldset is enabled again: starts what waits, unless sending is held. */
  resume(): void
  /** A press of the form: asks for every file that is not stored, and sends them. It is true when all are stored. */
  sendAll(): Promise<boolean>
  /** Goes on until nothing waits. A second call waits for the same run. It never rejects. */
  goThrough(): Promise<boolean>
  /** Removes a file. One that the server can have stays in the list until the server says that it is gone. */
  remove(row: Row): Promise<void> | void
  /** Stops the post of a file that stays in the list. As `failed`, the file says that the connection is lost. */
  stop(row: Row, state: 'ready' | 'failed'): void
  /** This file left the list. If it is on its way, that stops. */
  letGo(row: Row): void
  /** The person pressed *Try again*. */
  tryAgain(row: Row): void
  /** The browser is online again: the one try by itself. */
  online(): void
  /** The element is out of the page. Its files stay, and wait for a new press. */
  leave(): void
}

/** form.ts owns one press. Only it knows if a form waits for its files, and does the last step. */
export type Form = {
  /** What the person asked of the form. All uploads of one form share it. */
  readonly press: Press
  /** The places where the person must choose a file first. */
  readonly missing: ReadonlySet<Place>
  /** Files are sent, here or for a press of the form. A new file goes with them. */
  readonly isSending: boolean
  /** The uploads are a part of a larger form, and that form is posted at the end. */
  readonly isPart: boolean
  /** Where the files go. */
  readonly address: string
  /** What goes with each file. */
  fields(button?: Press['button']): [string, string][]
  /** Tells the developer about settings that cannot work with this form. */
  checkSettings(): void
  /** Remembers `to` as it is at a press, for an app that takes it away before the end. */
  keepAddress(): void
  /** A place has a file now. */
  filled(place: Place): void
  /** Another upload of the form found the places of this one that need a file. */
  setMissing(places: Place[]): void
  /** The person goes on with the list. So the press ends, and the page waits for a new one, unless files are sent now. */
  endPress(): void
  /** The part that had the focus is gone, and the focus is on another one. */
  focusMoved(from: Element, to: Element | undefined): void
  /** Sends what is asked for, and what comes after that. After a press, it is for all uploads of the form. */
  goOn(): Promise<void>
  /** As `goOn`, after a person pressed a button of a file, or the browser came back online: then `from` is undefined. */
  goOnFrom(from: Element | null | undefined): void
  onSubmit(event: SubmitEvent): void
  /** It comes for each post of the form, also when the app makes `new FormData(form)`. */
  onFormData(event: FormDataEvent): void
  onReset(event: Event): void
  /** The browser kept the page, and shows it again. */
  onReturn(event: PageTransitionEvent): void
  /** The element is out of the page. */
  leave(): void
}

/** draw.ts shows the state. It decides nothing about a file. */
export type Drawing = {
  /** What goes in the shadow root. */
  readonly parts: HTMLElement[]
  /** Shows everything as it is now. The focus stays where it is, or goes to the nearest part when its own is gone. */
  draw(): void
  /** Shows only the one line for the whole element. */
  drawSummary(): void
  /** Marks the place that a person holds files over, or none. */
  showOver(place?: Place): void
  /** The place that takes what is dropped here. */
  placeAt(event: DragEvent): Place | undefined
  /** The button that chooses files for a place of this upload. */
  chooseOf(place: Place): HTMLElement | undefined
  /** The focus goes to a button of this file. A closed list opens for it. */
  focusOn(row: Row): void
  /** Lines that come or change can push the part with the focus out of the window. This brings it back. */
  keepInSight(): void
}

/** All parts of one upload. */
export type Desk = {
  host: Host
  server: Server
  page: Page
  sentences: Sentences
  voice: Voices
  list: List
  sending: Sending
  form: Form
  draw: Drawing
}
