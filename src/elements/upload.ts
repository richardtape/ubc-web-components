import { UbcElement, arrange, drawEach, setText, type Setting } from '../base.ts'
import { makeVoice } from '../announce.ts'
import { cleanPhoto } from '../clean-photo.ts'
import { plain, setWords, type Theirs, type Words } from '../language.ts'
import { isOurs, makeId, removeFile, sendFile, type Sent } from '../send-file.ts'
import { everyLook, list } from '../upload-looks.ts'

/** Our words. A second one is for one file, or for a limit of one. A name in `{}` is filled in. */
const defaults = {
  choose: ['Choose files', 'Choose a file'],
  more: ['Choose more files', 'Choose another file'],
  remove: 'Remove',
  again: 'Try again',
  ready: 'Ready',
  sending: 'Sending, {percent}%',
  stored: 'Stored',
  notStored: 'Not stored.',
  tooLarge: 'This file is too large. It can have at most {max} MB.',
  wrongKind: 'This page does not take this kind of file.',
  empty: 'This file is empty.',
  folder: 'This is a folder. Choose the files in it.',
  tooMany: ['You can add at most {max} files. Remove one first.', 'You can add only one file here.'],
  lost: 'The connection is slow or lost, or you are signed out. Your file is still here.',
  server: 'We could not store this file. You may need to sign in again, in a new tab. Then try again.',
  large: 'This file is too large.',
  notRemoved: 'Not removed. Try again.',
  detailsKept: 'Hidden details were not removed.',
  keepOpen: 'Keep this page open until your files are stored.',
  none: 'No file chosen yet.',
  full: '{count} of {max} files stored. To add another, remove one first.',
  missing: 'Choose a file first.',
  start: ['Sending {count} files.', 'Sending 1 file.'],
  progress: '{stored} of {count} stored.',
  allStored: ['{count} files stored', '1 file stored'],
} as const
export type WordName = keyof typeof defaults
export type UploadWords = Partial<Record<WordName, string>>

/** An input of the app, with its label and the list of what the server has. On a page that only shows files, the input is one that is not in the page. */
type Place = { input: HTMLInputElement; label: HTMLElement; list: HTMLUListElement | null; max: number }
type Row = {
  key: string; place: Place; name: string; size: string; file?: File | undefined
  /** The server knows the file by this name: `upload-id` when it is sent, and `data-file` in the app's list. */
  id: string
  /** `refused` is never sent. `failed` can be sent again. */
  state: 'ready' | 'sending' | 'stored' | 'refused' | 'failed'
  percent: number
  /** Why it is not stored, and what else to say about it. */
  why: WordName | ''; note: WordName | ''
  canRemove: boolean
  /** The server's own words, in place of those of `why`. */
  said?: string | undefined
  /** The person asked to send it. Nothing else is ever sent. */
  asked: boolean
  /** It was sent, and no answer said that it is refused. So the server can have it. */
  tried: boolean
  /** With a limit of one: the files that this one replaces, by id. They go when this one is stored. */
  replaces: string[]
  /** The address of its own Remove button. */
  from?: string | null
}
type Answer = Sent | { ok: false; why: 'tooLarge'; words?: undefined }
type Chosen = { name: string; file: File | null; isFolder?: boolean }
type Parts = { all: HTMLElement; choose: HTMLButtonElement; words: HTMLElement; what: HTMLElement; error: HTMLElement; list: HTMLUListElement }
type Line = HTMLLIElement & { parts: { name: HTMLElement; state: HTMLElement; why: HTMLElement; note: HTMLElement; size: HTMLElement; again: Named; remove: Named; bar: HTMLProgressElement } }
type Named = { button: HTMLButtonElement; words: HTMLElement; file: HTMLElement }

const megabyte = 1024 * 1024

/** It rounds up, so a file that is a little too large does not show the size of the limit. */
const sizeOf = (bytes: number): string =>
  bytes <= 1023 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(Math.ceil((bytes / megabyte) * 10) / 10).toLocaleString('en')} MB`

/** Whether `accept` takes the file. The browser can leave out the type, and a phone the end of the name. Then the server decides. */
function takes(accept: string, { name, type }: File): boolean {
  const kinds = accept.toLowerCase().split(',').map((kind) => kind.trim()).filter(Boolean)
  return !kinds.length || !type || !name.includes('.') || kinds.some((kind) =>
    kind.startsWith('.') ? name.toLowerCase().endsWith(kind) : kind.endsWith('/*') ? type.startsWith(kind.slice(0, -1)) : type === kind)
}

/** The words of a part, without the parts in it that are something else. */
function wordsOf(part: Element, others: string): string {
  const copy = part.cloneNode(true) as Element
  for (const other of copy.querySelectorAll(others)) other.remove()
  return copy.textContent.replace(/\s+/g, ' ').trim()
}

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', part = ''): HTMLElementTagNameMap[K] {
  const made = document.createElement(tag)
  if (className) made.className = className
  if (part) made.setAttribute('part', part)
  return made
}

/** A button that says more to a screen reader: which file, or which files. */
function makeNamed(className: string, press: (event: Event) => void): Named {
  const button = make('button', className)
  button.type = 'button'
  button.addEventListener('click', press)
  const [words, file] = [make('span'), make('span', 'voice')]
  button.append(words, ' ', file)
  return { button, words, file }
}

const isSeen = (part: Element | null | undefined): part is HTMLElement => Boolean(part?.isConnected && part.checkVisibility())

let lines = 0

/**
 * Takes files from people, and sends them over a bad connection. A person always knows which files the server has.
 *
 * Put a label with its `<input type="file">` in it, and a `<ul>` of the files that the server has. Both work without the script.
 * The element shows one list, of the stored files and the new ones.
 *
 * **How it sends.** A press of the form's button sends each file in a post of its own, one after another: the other fields of
 * the form, then `upload-id`, then the file. Only status 201 means stored. When all files are stored, the page goes to `next`.
 * The form itself is not posted, and a `submit` listener of the app hears nothing. A `formnovalidate` button posts the form as usual.
 *
 * **The app's list.** Each `<li>` has the id of its file in `data-file`: that is the `upload-id` it came with. The list can
 * change at any time. A file in it is stored. *Remove* posts `remove` with the id, and only status 204 means removed.
 * @element ubc-upload
 * @attr {string} layout - The look. The default is "list".
 * @attr {number} max-files - The most files, with the stored ones. With a limit of one, a new file replaces the old one.
 * @attr {number} max-mb - The largest size of one file. 1 MB is 1,024 × 1,024 bytes.
 * @attr {string} next - Where the page goes when all files are stored. The default is this page again.
 * @attr {string} to - The files go to this address, and not to that of the form. It is on this site.
 * @attr {boolean} at-once - Sends each file when a person chooses it.
 * @attr {boolean} clean-photos - Takes the hidden details out of each JPEG, such as the place, before it is sent.
 * @fires {CustomEvent<{ files: File[] }>} ubc-files - A person changed the list, or a file is stored. `files` are those that are chosen, not refused, and not stored.
 * @fires {CustomEvent<{ stored: number }>} ubc-uploaded - All files are stored. `preventDefault()` stops the move to `next`.
 * @slot - The label with its input, and the list of stored files.
 * @csspart place - An input with its files.
 * @csspart choose - The button that opens the input.
 * @csspart list - The files.
 * @csspart file - One file.
 * @csspart bar - How much of a file is sent.
 * @cssprop [--ubc-upload-width=46rem] - The widest that the element becomes. `layout="sheets"` takes all the width.
 * @cssprop [--ubc-upload-line=var(--ubc-color-line)] - The thin lines above and below each file.
 * @cssprop [--ubc-upload-name-weight=650] - The weight of the name of a file.
 */
export class UbcUpload extends UbcElement {
  static tag = 'ubc-upload'
  static observedAttributes = ['layout', 'max-files', 'max-mb', 'next', 'to', 'at-once', 'clean-photos']
  static switches = ['at-once', 'clean-photos']
  static styles = everyLook + list
  // The settings, as properties. `define` makes them from the attributes.
  declare layout: Setting
  declare maxFiles: Setting<number>
  declare maxMb: Setting<number>
  declare next: Setting
  declare to: Setting
  declare atOnce: boolean | null | undefined
  declare cleanPhotos: boolean | null | undefined

  #words: UploadWords = {}
  #states = this.attachInternals().states
  #places: Place[] = []
  /** The stored files of the app, then the others in the order that they came. */
  #rows: Row[] = []
  /** The ids that were in the app's list the last time. */
  #listed = new Set<string>()
  /** The ids that the server removed. The app's list can still have them. */
  #removed = new Set<string>()
  /** The ids that the server was asked to remove, with no answer yet. */
  #removing = new Set<string>()
  #removals = new Set<Promise<boolean>>()
  /** The inputs that were required. The browser cannot show its message at an input that nobody sees, so the element asks. */
  #required = new WeakSet<HTMLInputElement>()
  /** The places where the person must choose a file first. */
  #missing = new Set<Place>()

  /** The id that a file was sent with. An input can go and come back with its files, and a new id would make a second copy. */
  #ids = new WeakMap<File, string>()

  /** The sending that goes on now. */
  #run: Promise<boolean> | undefined
  #now: { row: Row; stop: AbortController } | undefined
  /** The person pressed the button of the form, so the page goes on when all files are stored. */
  #pressed = false
  #submitter: HTMLButtonElement | null = null
  #isGoingOn = false
  /** Where the focus was at the last press. It is undefined when the element tries by itself. */
  #from: Element | null | undefined
  /** After a lost connection it tries once by itself. A press gives it one more. */
  #mayTryAlone = false

  #all = make('div')
  #parts = new Map<Place, Parts>()
  #summary = make('p', 'summary')
  /** At most one line in 10 s while files are sent, what is new, and what is wrong. */
  #progress = makeVoice('status', 10_000)
  #news = makeVoice('status')
  #alert = makeVoice('alert')
  #root: Node | undefined

  constructor() {
    super()
    this.shadowRoot.append(this.#all, this.#summary, this.#progress.region, this.#news.region, this.#alert.region)
    this.addEventListener('change', (event) => { // before the listeners of the app, so they see all files in the input
      const place = this.#places.find(({ input }) => input === event.target)
      if (place) this.#add(place, [...place.input.files!].map((file) => ({ name: file.name, file })))
    }, true)
    this.addEventListener('dragover', (event) => { if (this.#dropPlace(event)) event.preventDefault() })
    this.addEventListener('drop', (event) => {
      const place = this.#dropPlace(event)
      if (!place) return
      event.preventDefault()
      this.#add(place, [...event.dataTransfer!.items].filter(({ kind }) => kind === 'file').map((item) => {
        const file = item.getAsFile()
        const entry = item.webkitGetAsEntry()
        return { name: entry?.name ?? file?.name ?? '', file, isFolder: entry?.isDirectory ?? false }
      }))
    })
    new MutationObserver(() => {
      this.#keepFromEnter()
      this.changed()
    }).observe(this, {
      subtree: true, childList: true, characterData: true,
      attributeFilter: ['data-file', 'data-max-files', 'accept', 'multiple', 'required', 'disabled', 'name', 'formaction', 'type'],
    })
  }

  connectedCallback(): void {
    super.connectedCallback()
    this.#keepFromEnter()
    this.#root = this.getRootNode()
    this.#listen('addEventListener')
  }

  disconnectedCallback(): void {
    this.#listen('removeEventListener')
    queueMicrotask(() => { if (!this.isConnected) this.#leave() }) // an app that moves the element puts it back at once
  }

  #listen(how: 'addEventListener' | 'removeEventListener'): void {
    const first = this.#root === document ? window : this.#root // first in line, so no script can hide the event from us
    first?.[how]('submit', this.#onSubmit as EventListener, true)
    window[how]('online', this.#onOnline)
  }

  /**
   * Enter in a text field presses the first submit button of the form, also one that nobody sees. That can be the app's
   * Remove, and a file would be gone. So these buttons submit nothing now. With `disabled`, Enter would do nothing at all.
   */
  #keepFromEnter(): void {
    for (const button of this.querySelectorAll<HTMLButtonElement>('ul button')) if (button.type === 'submit') button.type = 'button'
  }

  /** The element is out of the page. Its files stay, and wait for a new press. The same id goes with each, so there is no second copy. */
  #leave(): void {
    this.#now?.stop.abort()
    for (const row of this.#rows) {
      row.asked = false
      if (row.state === 'sending') Object.assign(row, { state: 'ready', percent: 0 })
    }
    this.#pressed = this.#mayTryAlone = false
    for (const voice of [this.#progress, this.#news, this.#alert]) voice.stop()
  }

  /** The files that are chosen and not stored. A refused file is not in it. */
  get files(): readonly File[] { return this.#rows.flatMap((row) => this.#waits(row) ? [row.file!] : []) }

  /** The app's own words, by name. Without a name, the English words stay. */
  get words(): UploadWords { return this.#words }
  set words(words: UploadWords | null | undefined) {
    const now: UploadWords = {}
    for (const [name, text] of Object.entries(words ?? {})) {
      if (!Object.hasOwn(defaults, name)) this.warn(`has no words with the name "${name}". It has: ${Object.keys(defaults).join(', ')}.`)
      else if (typeof text !== 'string') this.warn(`has words.${name}, and it is not text.`)
      else now[name as WordName] = text
    }
    this.#words = now
    this.changed()
  }

  protected render(): void {
    const to = this.#address
    if (this.hasAttribute('to') || this.#form) {
      if (!isOurs(to)) this.warn(`sends files only to this site, so it sends nothing to "${to}".`)
    } else if (this.querySelector('input[type="file"]')) this.warn('is not in a form, so nothing sends the files. Put it in a <form>.')
    this.#limit('max-mb') // it warns before a person chooses a file
    const next = this.getAttribute('next')
    if (next !== null && !isOurs(next)) this.warn(`has next="${next}", and it goes only to a page of this site. It shows this page again.`)
    this.#refresh()
  }

  // ---- Words ----

  #word(name: WordName, values: Record<string, string | number> = {}, isOne = false): string | Theirs {
    const own = this.#words[name]
    const ours = defaults[name]
    const text = (own ?? (typeof ours === 'string' ? ours : ours[isOne ? 1 : 0])).replace(/\{(\w+)\}/g, (all, key: string) => String(values[key] ?? all))
    return own === undefined ? text : { theirs: text }
  }

  /** What is wrong with a file, without *Not stored*. */
  #why({ why, said, place }: Row): Words {
    if (said) return [{ theirs: said }]
    if (!why) return []
    return [this.#word(why, { max: why === 'tooLarge' ? this.#limit('max-mb') : place.max }, place.max === 1)]
  }

  #state({ state, percent }: Row): Words {
    return [state === 'refused' || state === 'failed' ? this.#word('notStored') : this.#word(state, { percent })]
  }

  // ---- What the page says: places, limits and stored files ----

  /** A limit, or no limit. */
  #limit(name: 'max-files' | 'max-mb'): number {
    const text = this.getAttribute(name)
    if (text === null) return Infinity
    const limit = Number(text)
    if (limit > 0 && (name === 'max-mb' || Number.isInteger(limit))) return limit
    this.warn(`has ${name}="${text}". Write a number, such as ${name}="5".`)
    return Infinity
  }

  get #form(): HTMLFormElement | null { return this.#places.find(({ input }) => input.form)?.input.form ?? this.closest('form') }

  /** Where the files go. A form with no `action` posts to its own page. `form.action` can be a field with that name. */
  get #address(): string { return this.getAttribute('to') ?? (this.#form?.getAttribute('action') || document.URL) }

  #findPlaces(): Place[] {
    const inputs = [...this.querySelectorAll<HTMLInputElement>('input[type="file"]')]
    if (!inputs.length) {
      const [old] = this.#places
      const input = old && !old.input.isConnected && !old.max ? old.input : document.createElement('input')
      return [Object.assign(old?.input === input ? old : { input, label: this }, { list: this.querySelector('ul'), max: 0 })]
    }
    const most = this.#limit('max-files')
    // An app that draws again can make a new input. Then the files stay in the place of the old one.
    const free = this.#places.filter(({ input }) => !inputs.includes(input))
    return inputs.map((input) => {
      if (inputs.length === 1 && most < Infinity && input.multiple !== most > 1) {
        input.multiple = most > 1
        this.warn(`has max-files="${most}", so it ${most > 1 ? 'added multiple to' : 'took multiple away from'} its input. Write that in the HTML too: without the script, only the input counts.`)
      }
      if (!input.name) this.warn('has an input with no name, so the form does not post its files. Write name="file".')
      if (input.required) {
        this.#required.add(input)
        input.required = false
      }
      input.hidden = true
      const label = input.labels?.[0]
      if (!label) this.warn('has an input with no label. Put the input in a <label>.')
      const at = free.findIndex((place) => place.input.name === input.name)
      const place = this.#places.find((each) => each.input === input) ?? free.splice(at, at < 0 ? 0 : 1)[0]
      const holder = inputs.length === 1 ? this : [...this.children].find((child) => child.contains(input))!
      const now = { input, label: label ?? this, list: holder.querySelector('ul'), max: input.multiple ? most : 1 }
      return place ? Object.assign(place, now) : now
    })
  }

  /** Reads the places and the app's list. A file in that list is stored, whatever we thought of it. */
  #read(): void {
    const before = this.#places
    this.#places = this.#findPlaces()
    const inList: Row[] = []
    const seen = new Set<string>()
    for (const place of this.#places) {
      for (const line of place.list?.querySelectorAll('li') ?? []) {
        const button = line.querySelector<HTMLButtonElement>('button[name="remove"]')
        const id = line.dataset.file ?? button?.value
        if (!id) {
          this.warn('has a line in its list with no data-file, so it does not show that line. Write data-file="…" with the id of the file.')
          continue
        }
        if (seen.has(id)) continue
        seen.add(id)
        if (this.#removed.has(id)) continue
        const row = this.#rows.find((each) => each.id === id) ?? this.#makeRow(place, id)
        inList.push(Object.assign(row, {
          place, name: wordsOf(line, 'small, button'), size: line.querySelector('small')?.textContent.trim() ?? '', canRemove: Boolean(button),
          from: button?.getAttribute('formaction') ?? null, state: 'stored', why: '', said: undefined, file: undefined,
        }))
      }
    }
    // A removed file that comes back in the list later is there again.
    for (const id of this.#removed) if (this.#listed.has(id) && !seen.has(id)) this.#removed.delete(id)
    const others = this.#rows.filter((row) => !seen.has(row.id) && !this.#listed.has(row.id) && this.#places.includes(row.place))
    this.#rows = [...inList, ...others]
    this.#listed = seen
    if (this.#now && !this.#rows.includes(this.#now.row)) this.#now.stop.abort() // its place is gone

    // A person can choose files before the script is there, and the browser can put them back.
    for (const place of this.#places) {
      const { files } = place.input
      if (before.includes(place) || !files?.length) continue
      for (const row of this.#take(place, [...files].map((file) => ({ name: file.name, file })))) {
        const id = this.#ids.get(row.file!)
        if (id && !this.#rows.some((each) => each.id === id)) Object.assign(row, { id, key: id, tried: true })
      }
      queueMicrotask(() => this.#tell())
    }
    this.#checkLimits()
  }

  #makeRow(place: Place, id = makeId()): Row {
    return { key: id, id, place, name: '', size: '', state: 'ready', percent: 0, why: '', note: '', canRemove: true, asked: false, tried: false, replaces: [] }
  }

  // ---- Files that come and go ----

  #waits({ id, file, state }: Row): boolean { return Boolean(file) && state !== 'stored' && state !== 'refused' && !this.#removing.has(id) }

  #dropPlace({ dataTransfer }: DragEvent): Place | undefined {
    return dataTransfer?.types.includes('Files') ? this.#places.find(({ input }) => input.isConnected && !input.matches(':disabled')) : undefined
  }

  /** The person chose files, or dropped them. */
  #add(place: Place, chosen: Chosen[]): void {
    const fresh = this.#take(place, chosen)
    this.#refresh()
    if (!fresh.length) return
    // The person goes on with the list, so the page waits for a new press.
    if (!this.#run) this.#pressed = false
    const say = (rows: Row[]): Words => rows.flatMap((row) => [{ theirs: row.name.slice(0, 80) }, ', ', ...this.#state(row), ' ', ...this.#why(row), ' '])
    const [bad, good] = [fresh.filter(({ state }) => state === 'refused'), fresh.filter(({ state }) => state === 'ready')]
    if (bad.length) this.#alert.say(() => say(bad))
    if (good.length) this.#news.say(() => say(good))
    this.#tell()
  }

  #take(place: Place, chosen: Chosen[]): Row[] {
    const fresh = chosen.map(({ name, file, isFolder }): Row => {
      const why = isFolder || !file ? 'folder' : !file.size ? 'empty'
        : file.size > this.#limit('max-mb') * megabyte ? 'tooLarge' : !takes(place.input.accept, file) ? 'wrongKind' : ''
      // While files are sent, a new one goes with them.
      return { ...this.#makeRow(place), name, size: file && !isFolder ? sizeOf(file.size) : '', file: file ?? undefined, state: why ? 'refused' : 'ready', why, asked: Boolean(this.#run) }
    })
    if (!fresh.length) return fresh
    this.#missing.delete(place)
    if (place.max === 1) {
      const good = fresh.find(({ state }) => state === 'ready')
      const old = this.#rows.filter((row) => row.place === place && (row.state === 'refused' || good))
      if (good) good.replaces = old.flatMap((row) => row.state === 'stored' ? (row.canRemove ? [row.id] : []) : [...row.replaces, ...(row.tried ? [row.id] : [])])
      for (const row of old) if (row.state !== 'stored') this.#drop(row)
    }
    this.#rows.push(...fresh)
    return fresh
  }

  /** The files that are too many wait as refused, and are ready when there is room. */
  #checkLimits(): void {
    for (const place of this.#places) {
      const rows = this.#rows.filter((row) => row.place === place)
      // With a limit of one, a new file takes the room of the stored one, if that can go.
      let room = place.max - rows.filter(({ state, canRemove }) => state === 'stored' && !(place.max === 1 && canRemove)).length
      for (const row of rows) {
        if (row.state === 'stored' || (row.state === 'refused' && row.why !== 'tooMany')) continue
        const fits = room-- > 0
        if (row.state === 'sending') continue
        if (!fits) Object.assign(row, { state: 'refused', why: 'tooMany', said: undefined })
        else if (row.why === 'tooMany') Object.assign(row, { state: 'ready', why: '' })
      }
    }
  }

  /** Takes a file out of the list. If it is on its way, that stops. */
  #drop(row: Row): void {
    this.#rows = this.#rows.filter((each) => each !== row)
    if (this.#now?.row === row) this.#now.stop.abort()
  }

  /** The person removes a file. One that the server can have stays in the list until the server says that it is gone. */
  async #remove(row: Row): Promise<void> {
    if (this.#removing.has(row.id)) return
    if (row.state !== 'stored' && !row.tried) {
      this.#drop(row)
      this.#refresh()
      return this.#tell()
    }
    row.note = ''
    const removal = this.#askToRemove(row.id, row.from)
    this.#removals.add(removal)
    if (row.state === 'sending') {
      Object.assign(row, { state: 'ready', percent: 0, asked: false })
      this.#now?.stop.abort()
    }
    this.#refresh()
    const isRemoved = await removal
    this.#removals.delete(removal)
    if (!isRemoved) this.#sayNotRemoved(row)
    this.#refresh()
    if (isRemoved) this.#tell()
  }

  #sayNotRemoved(row: Row): void {
    row.note = 'notRemoved'
    if (this.isConnected) this.#alert.say(() => [{ theirs: row.name.slice(0, 80) }, '. ', this.#word('notRemoved')])
  }

  /**
   * Only 204 means removed. Then the file is out of our list, also while the app's list still has it.
   * The request goes on when the element leaves the page. If it stopped, nobody would know if the file is still stored.
   */
  async #askToRemove(id: string, from?: string | null): Promise<boolean> {
    this.#removing.add(id)
    const isRemoved = await removeFile({ to: from ?? this.#address, fields: this.#fields(), id, signal: new AbortController().signal })
    this.#removing.delete(id)
    if (isRemoved) {
      this.#removed.add(id)
      this.#rows = this.#rows.filter((row) => row.id !== id)
    }
    return isRemoved
  }

  /** Tells the app that the list is another one. */
  #tell(): void { this.send('ubc-files', { files: [...this.files] }) }

  // ---- Sending ----

  /** What goes with each file: the other fields. A larger form gives only its hidden ones, such as a security token. */
  #fields(button: HTMLButtonElement | null = null): [string, string][] {
    const form = this.#form
    if (!form) return []
    const all = new FormData(form, button?.form === form ? button : null)
    const isField = (entry: [string, FormDataEntryValue]): entry is [string, string] => typeof entry[1] === 'string'
    if (!this.hasAttribute('to')) return [...all].filter(isField)
    return [...form.elements].flatMap((field): [string, string][] =>
      field instanceof HTMLInputElement && field.type === 'hidden' && field.name && !field.matches(':disabled') ? [[field.name, field.value]] : [])
  }

  /** Sends every file that is not stored. It is true when every file in the list is stored. A refused file is not. */
  #sendAll(): Promise<boolean> {
    this.#refresh()
    this.#mayTryAlone = true
    for (const row of this.#rows) if (this.#waits(row)) this.#ask(row)
    return this.#goThrough()
  }

  #ask(row: Row): void {
    row.asked = true
    if (row.state === 'failed') Object.assign(row, { state: 'ready', why: '', said: undefined })
  }

  /** Sends what the person asked for, one file after another. A second call waits for the same sending. It never rejects. */
  #goThrough(): Promise<boolean> {
    return this.#run ??= this.#sendEach().catch((error: unknown) => {
      console.error(error) // a mistake of ours must not keep the form for ever, or leave a file that is "Sending"
      this.#now = undefined
      for (const row of this.#rows) if (row.state === 'sending') Object.assign(row, { state: 'failed', why: 'server' })
      this.changed()
      return false
    }).finally(() => { this.#run = undefined })
  }

  async #sendEach(): Promise<boolean> {
    const nextRow = () => this.#rows.find(({ state, asked }) => state === 'ready' && asked)
    const count = this.#rows.filter(({ state, asked }) => state === 'ready' && asked).length
    if (count) {
      this.#progress.say(() => [this.#word('start', { count }, count === 1)])
      addEventListener('beforeunload', this.#askFirst)
      try {
        for (let row = nextRow(); row; row = nextRow()) if (!await this.#sendOne(row)) break
      } finally {
        removeEventListener('beforeunload', this.#askFirst)
        this.#progress.stop()
      }
    }
    // A file that the person removed must not go on with the others. So the last step waits for that answer.
    if (!this.isConnected || (await Promise.all(this.#removals)).includes(false) || !await this.#removeReplaced()) return false
    this.#refresh()
    const stored = this.#rows.filter(({ state }) => state === 'stored').length
    const isDone = stored === this.#rows.length
    if (count && isDone) this.#news.say(() => [this.#word('allStored', { count: stored }, stored === 1), '.'])
    return isDone
  }

  /** Sends one file. It is false when the others must wait: there is no connection, or the server does not say what is wrong with this file. */
  async #sendOne(row: Row): Promise<boolean> {
    const stop = new AbortController()
    this.#now = { row, stop }
    Object.assign(row, { state: 'sending', percent: 0 })
    this.#draw()
    let file = row.file!
    if (this.isOn('clean-photos')) {
      const same = { file, cleaned: false }
      const stopped = new Promise<typeof same>((done) => stop.signal.addEventListener('abort', () => done(same)))
      const photo = await Promise.race([cleanPhoto(file), stopped])
      file = photo.file
      row.note = photo.cleaned ? '' : 'detailsKept'
      this.#draw()
    }
    if (!stop.signal.aborted) {
      row.tried = true
      this.#ids.set(row.file!, row.id)
    }
    // A photo that is saved again can be larger than it was.
    const isTooLarge = !stop.signal.aborted && file.size > this.#limit('max-mb') * megabyte
    const sent: Answer = isTooLarge ? { ok: false, why: 'tooLarge' } : await sendFile({
      to: this.#address, fields: this.#fields(this.#submitter), name: row.place.input.name || 'file', file, id: row.id, signal: stop.signal,
      onProgress: (percent) => {
        if (row.state !== 'sending') return
        row.percent = percent
        this.#draw()
        this.#progress.say(() => this.#progressWords(row))
      },
    })
    this.#now = undefined
    if (!this.isConnected) return false
    if (!this.#rows.includes(row)) return true // the person removed it
    // The app's list can have the file before its answer comes. The answer changes nothing then.
    if (sent.ok || row.state === 'stored') {
      Object.assign(row, { state: 'stored', percent: 100, file: undefined })
      this.#refresh()
      this.#tell()
      return true
    }
    if (stop.signal.aborted) return true // the person removes it, or the element left the page and came back
    const isAboutSize = sent.why === 'large' || sent.why === 'tooLarge'
    const isAnswered = isAboutSize || sent.words !== undefined
    Object.assign(row, { state: isAboutSize ? 'refused' : 'failed', why: sent.why, said: sent.words, tried: !isAnswered })
    this.#progress.stop()
    this.#alert.say(() => [{ theirs: row.name.slice(0, 80) }, '. ', ...this.#state(row), ' ', ...this.#why(row)])
    this.#refresh()
    return isAnswered
  }

  /** With a limit of one, the old file goes when the new one is stored. If it does not go, the server has two. */
  async #removeReplaced(): Promise<boolean> {
    let isDone = true
    for (const row of this.#rows) {
      if (row.state !== 'stored') continue
      for (const id of [...row.replaces]) {
        const old = this.#rows.find((each) => each.id === id)
        const isRemoved = await this.#askToRemove(id, old?.from)
        if (!this.isConnected) return false
        if (!isRemoved && old && this.#rows.includes(old)) {
          this.#sayNotRemoved(old)
          isDone = false
        } else row.replaces = row.replaces.filter((each) => each !== id)
      }
    }
    if (!isDone) this.#refresh()
    return isDone
  }

  #progressWords(row: Row): Words {
    const stored = this.#rows.filter(({ state }) => state === 'stored').length
    const count = this.#rows.filter(({ state }) => state !== 'refused').length
    return [this.#word('progress', { stored, count }), ' ', { theirs: row.name.slice(0, 80) }, `, ${row.percent}%.`]
  }

  /** The browser asks if the person wants to leave. */
  #askFirst = (event: Event) => event.preventDefault()

  // ---- The form of its own ----

  #onSubmit = (event: SubmitEvent) => {
    this.#refresh() // the app can have changed its page in this task
    const submitter = event.submitter as HTMLButtonElement | null
    if (event.target !== this.#form || this.hasAttribute('to') || submitter?.formNoValidate) return
    const open = this.#places.filter(({ input }) => input.isConnected && !input.matches(':disabled'))
    if (!open.length) return
    event.preventDefault()
    event.stopImmediatePropagation()

    const isEmpty = (place: Place) => !this.#rows.some((row) => row.place === place)
    const missing = open.filter((place) => isEmpty(place) && this.#required.has(place.input))
    if (!this.#rows.length && !missing.length) missing.push(open[0]!) // a form for files, with no file
    this.#missing = new Set(missing)
    if (missing[0]) {
      this.#draw()
      this.#parts.get(missing[0])!.choose.focus()
      return
    }
    this.#submitter = submitter
    this.#pressed = true
    void this.#goOn(this.#sendAll(), document.activeElement)
  }

  #onOnline = () => {
    const lost = this.#rows.filter(({ state, why }) => state === 'failed' && why === 'lost')
    if (!this.#mayTryAlone || this.#run || !lost.length) return
    this.#mayTryAlone = false
    for (const row of lost) this.#ask(row)
    void this.#goOn(this.#goThrough())
  }

  #tryAgain(row: Row): void {
    if (this.#removing.has(row.id)) return
    this.#mayTryAlone = true
    this.#ask(row)
    void this.#goOn(this.#goThrough(), document.activeElement)
  }

  /** What comes after a sending. */
  async #goOn(run: Promise<boolean>, from?: Element | null): Promise<void> {
    this.#from = from
    if (this.#isGoingOn) return // a second press, and the first one still waits for the same files
    this.#isGoingOn = true
    const isDone = await run
    this.#isGoingOn = false
    if (!this.isConnected) return
    if (!isDone) {
      // A person who writes somewhere else by now stays there, and hears what is wrong.
      const { activeElement } = document
      if (this.#pressed && this.#from !== undefined && (activeElement === this.#from || activeElement === document.body || !activeElement)) this.#showProblem()
      return
    }
    const mayGo = this.send('ubc-uploaded', { stored: this.#rows.length })
    if (!this.#pressed) return
    this.#pressed = false
    if (!mayGo) return
    const next = this.getAttribute('next')
    if (next !== null && isOurs(next)) location.assign(new URL(next, document.baseURI))
    else location.replace(document.URL.split('#')[0]!) // a reload could post a form again
  }

  /** The focus goes to the first file that stops the last step. */
  #showProblem(): void {
    const row = this.#rows.find(({ state, note }) => state === 'refused' || state === 'failed' || note === 'notRemoved') ?? this.#rows.find(({ state }) => state !== 'stored')
    if (!row) return
    const { again, remove } = this.#lines.get(row.id)!.parts;
    (isSeen(again.button) ? again : remove).button.focus()
  }

  // ---- Drawing ----

  #lines = new Map<string, Line>()

  /** Reads the page, then draws. It does so at once, because the focus must have a place to go. */
  #refresh(): void {
    this.#read()
    this.#fillInputs()
    this.#draw()
  }

  /** The input of the app has the files that wait. So a button that posts the form as usual posts them. */
  #fillInputs(): void {
    for (const { input } of this.#places) {
      if (!input.isConnected) continue
      const files = this.#rows.flatMap((row) => row.place.input === input && this.#waits(row) ? [row.file!] : [])
      const now = [...input.files ?? []]
      if (files.length === now.length && files.every((file, at) => file === now[at])) continue
      const data = new DataTransfer()
      for (const file of files) data.items.add(file)
      input.files = data.files
    }
  }

  #draw(): void {
    const from = this.shadowRoot.activeElement
    const line = from?.closest('li')
    const after: Element[] = []
    for (let each = line; each; each = each.nextElementSibling as HTMLLIElement | null) after.push(each)

    this.#states.clear()
    this.#states.add('list')
    for (const place of this.#parts.keys()) {
      if (this.#places.includes(place)) continue
      this.#parts.get(place)!.all.remove()
      this.#parts.delete(place)
    }
    for (const place of this.#places) this.#drawPlace(place)
    arrange(this.#all, this.#places.map((place) => this.#parts.get(place)!.all))
    for (const id of this.#lines.keys()) if (!this.#rows.some((row) => row.id === id)) this.#lines.delete(id)
    this.#drawSummary()

    // The button with the focus is gone. The next one is in the same line, then in the lines after it, then the one that chooses files.
    if (!from || isSeen(from)) return
    const buttons = [...after.flatMap((each) => each.querySelector('.remove') ?? []), ...this.shadowRoot.querySelectorAll('[part="choose"], .remove')]
    ;(buttons.find(isSeen) as HTMLElement | undefined)?.focus()
  }

  #makePlace(): Parts {
    const parts: Parts = { all: make('div', '', 'place'), choose: make('button', '', 'choose'), words: make('span'), what: make('span', 'voice'), error: make('p', 'error'), list: make('ul', '', 'list') }
    const { all, choose, words, what, error, list } = parts
    choose.type = 'button'
    choose.append(words, ' ', what)
    choose.addEventListener('click', () => this.#places.find((place) => this.#parts.get(place) === parts)?.input.click())
    error.id = `error-${++lines}`
    choose.setAttribute('aria-describedby', error.id)
    list.role = 'list' // Safari takes the role away from a list with no marks
    all.append(document.createElement('slot'), choose, error, list)
    return parts
  }

  #drawPlace(place: Place): void {
    let parts = this.#parts.get(place)
    if (!parts) this.#parts.set(place, parts = this.#makePlace())
    const { all, choose, words, what, error, list } = parts
    if (!all.isConnected) this.#all.append(all) // words look at the page for their language
    const rows = this.#rows.filter((row) => row.place === place)
    const isOne = place.max === 1
    choose.hidden = !place.input.isConnected || this.#isFull(place)
    choose.disabled = place.input.matches(':disabled')
    setWords(words, [this.#word(rows.length ? 'more' : 'choose', {}, isOne)])
    setWords(what, [{ theirs: wordsOf(place.label, 'small, input, ul') }])
    error.hidden = !this.#missing.has(place) || rows.length > 0
    setWords(error, error.hidden ? [] : [this.#word('missing')])
    list.hidden = !rows.length
    drawEach(list, rows, ({ key }) => key, (key) => this.#makeLine(list, key), (each, row) => this.#drawLine(each, row))
  }

  /** The server has as many files as it takes. With a limit of one, a new file replaces the old one. */
  #isFull(place: Place): boolean {
    const stored = this.#rows.filter((row) => row.place === place && row.state === 'stored')
    return stored.length >= place.max && (place.max > 1 || stored.every(({ canRemove }) => !canRemove))
  }

  #makeLine(list: HTMLUListElement, key: string): Line {
    const act = (what: (row: Row) => void) => (event: Event) => {
      (event.currentTarget as HTMLElement).focus() // Safari does not do that for a press, and the focus must know where it was
      const row = this.#rows.find((each) => each.key === key)
      if (row) what(row)
    }
    const again = makeNamed('text again', act((row) => this.#tryAgain(row)))
    const remove = makeNamed('text remove', act((row) => void this.#remove(row)))
    const line = make('li', '', 'file') as Line
    const [paper, name, state, size, acts, bar] = [make('div', 'paper'), make('span', 'name'), make('span', 'state'), make('span', 'size'), make('span', 'acts'), make('progress', '', 'bar')]
    paper.ariaHidden = 'true'
    bar.max = 100
    const [words, why, note, file] = [make('b'), make('span'), make('span', 'note'), make('bdi')]
    state.id = `state-${++lines}`
    state.append(words, ' ', why, ' ', note)
    name.append(file)
    acts.append(again.button, ' ', remove.button)
    line.append(paper, name, ' ', state, ' ', size, ' ', acts, bar)
    line.parts = { name: file, state: words, why, note, size, again, remove, bar }
    list.append(line) // words look at the page for their language
    this.#lines.set(key, line)
    return line
  }

  #drawLine(line: Line, row: Row): void {
    const { name, state, why, note, size, again, remove, bar } = line.parts
    const isWrong = row.state === 'refused' || row.state === 'failed'
    line.dataset.state = row.state
    setText(name, row.name)
    setWords(state, this.#state(row))
    setWords(why, this.#why(row))
    setWords(note, row.note ? [this.#word(row.note)] : [])
    setText(size, isWrong ? '' : row.size)
    again.button.hidden = row.state !== 'failed'
    remove.button.hidden = !row.canRemove
    if (this.#removing.has(row.id)) remove.button.setAttribute('aria-disabled', 'true')
    else remove.button.removeAttribute('aria-disabled')
    for (const [{ button, words, file }, what] of [[again, 'again'], [remove, 'remove']] as const) {
      setWords(words, [this.#word(what)])
      setText(file, row.name)
      if (isWrong || row.note) button.setAttribute('aria-describedby', state.parentElement!.id)
      else button.removeAttribute('aria-describedby')
    }
    bar.hidden = row.state !== 'sending'
    bar.value = row.percent
    bar.ariaLabel = row.name
  }

  /** One line for the whole element. */
  #drawSummary(): void {
    const stored = this.#rows.filter(({ state }) => state === 'stored').length
    const takesFiles = this.#places.some(({ input }) => input.isConnected)
    const [first] = this.#places
    const isFull = this.#places.length === 1 && this.#isFull(first!) && first!.max > 1 && this.#rows.some(({ canRemove }) => canRemove)
    const words = !takesFiles || (this.#missing.size && !this.#rows.length) ? []
      : !this.#rows.length ? [this.#word('none')]
      : this.#now ? [this.#word('keepOpen')]
      : isFull ? [this.#word('full', { count: stored, max: first!.max })] : []
    this.#summary.classList.toggle('full', isFull && !this.#now)
    this.#summary.hidden = !plain(words)
    setWords(this.#summary, words)
  }
}
