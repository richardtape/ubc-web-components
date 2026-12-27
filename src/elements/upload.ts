import { UbcElement, arrange, childrenFor, drawEach, setText, type Setting } from '../base.ts'
import { makeVoice, type Voice } from '../announce.ts'
import { cleanPhoto } from '../clean-photo.ts'
import { plain, setWords, type Theirs, type Words } from '../language.ts'
import { isOurs, makeId, removeFile, sendFile } from '../send-file.ts'
import { changePost, pressOf, runAll, submitAgain, type Press } from '../upload-form.ts'
import { everyLook, line, list, places, sheets } from '../upload-looks.ts'
import {
  canLeave,
  endOf,
  isAllStored,
  isInSight,
  isKept,
  isReplaced,
  isWrong,
  limitRows,
  megabyte,
  nextStep,
  settle,
  sizeOf,
  storedOf,
  takes,
  totalOf,
  waits,
  type Answer,
  type Place,
  type Row,
} from '../upload-rows.ts'

/** Our words. A second one is for one file, for a limit of one, or for a place. A name in `{}` is filled in. */
const defaults = {
  choose: ['Choose files', 'Choose a file'],
  more: ['Choose more files', 'Choose another file'],
  remove: 'Remove',
  again: 'Try again',
  ready: 'Not sent yet',
  sending: 'Sending, {percent}%',
  stored: 'Stored',
  notStored: 'Not stored.',
  tooLarge: 'This file is too large. It can have at most {max} MB.',
  wrongKind: ['This page does not take this kind of file.', 'This place does not take this kind of file.'],
  empty: 'This file is empty.',
  changed: 'This file changed, or cannot be read. Remove it, and choose it again.',
  folder: 'This is a folder. Choose the files in it.',
  tooMany: ['You can add at most {max} files. Remove one first.', 'You can add only one file here.'],
  lost: 'The connection is slow or lost, you are signed out, or this file changed. Your file is still here.',
  server:
    'We could not store this file. You may need to sign in again, in a new tab. Then try again. If this file changed, remove it, and choose it again.',
  large: 'This file is too large.',
  notRemoved: 'Not removed. Try again.',
  mayStay: 'The server did not confirm this. It may have this file. To take it off this list, choose Remove again.',
  detailsKept: 'Hidden details were not removed.',
  keepOpen: 'Keep this page open until your files are stored.',
  none: 'No file chosen yet.',
  nothing: 'Nothing yet.',
  missed: 'Nothing was added. Drop each file on its own place.',
  full: '{count} of {max} files stored. To add another, remove one first.',
  missing: 'Choose a file first.',
  start: ['Sending {count} files.', 'Sending 1 file.'],
  progress: '{stored} of {count} stored.',
  allStored: ['{count} files stored', '1 file stored'],
  // The layouts "sheets" and "line".
  drop: ['Drop your files here', 'Drop your file here'],
  photos: ['Photos or files', 'A photo or a file'],
  orChoose: ['Or choose files', 'Or choose a file'],
  add: 'Add',
  files: ['{count} files', '1 file'],
  sendingFile: 'Sending {name}, {percent}%',
  stopped: 'Sending has stopped.',
} as const
export type WordName = keyof typeof defaults
export type UploadWords = Partial<Record<WordName, string>>

type Chosen = { name: string; file: File | null; isFolder?: boolean }
type Layout = 'list' | 'sheets' | 'line' | 'places'
type Parts = {
  all: HTMLElement
  slot: HTMLSlotElement
  choose: HTMLButtonElement
  words: HTMLElement
  what: HTMLElement
  error: HTMLElement
  list: HTMLUListElement
  /** What the layout puts in order: the button, the files, and the parts below. */
  box: HTMLElement
  /** `sheets` and `places`, with no file yet. */
  none: HTMLElement
  /** `line`: how many are stored, and what is sent now. Then a bar for each file, the files with a problem, and all others. */
  summary: HTMLElement
  count: HTMLElement
  now: HTMLElement
  bars: HTMLElement
  trouble: HTMLUListElement
  more: HTMLDetailsElement
  files: HTMLElement
  /** The person opened or closed the list, so it stays as it is. */
  isTheirs: boolean
}
type Line = HTMLLIElement & {
  parts: {
    name: HTMLElement
    state: HTMLElement
    why: HTMLElement
    note: HTMLElement
    size: HTMLElement
    again: Named
    remove: Named
    bar: HTMLProgressElement
    end: HTMLElement
    fill: HTMLElement
  }
}
type Named = { button: HTMLButtonElement; words: HTMLElement; file: HTMLElement }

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

/** One press is one press. A key that is held down would press the next button too, because the focus moves on after *Remove*. */
const makeButton = (className: string, press: (event: Event) => void, part = ''): HTMLButtonElement => {
  const button = make('button', className, part)
  button.type = 'button'
  button.addEventListener('click', press)
  button.addEventListener('keydown', (event) => {
    if (event.repeat && /^(Enter| )$/.test(event.key)) event.preventDefault()
  })
  return button
}

/** A button that says more to a screen reader: which file. */
function makeNamed(className: string, press: (event: Event) => void): Named {
  const button = makeButton(className, press)
  const [words, file] = [make('span'), make('span', 'voice')]
  button.append(words, ' ', file)
  return { button, words, file }
}

/** The focus stays on a button that can do nothing now. With `disabled` it would be nowhere. */
function allow(button: HTMLButtonElement, isOn: boolean): void {
  if (isOn) button.removeAttribute('aria-disabled')
  else button.setAttribute('aria-disabled', 'true')
}

const required = new WeakSet<HTMLInputElement>()
const taken = new WeakSet<HTMLInputElement>()

/**
 * Takes `required` away from an input. The browser cannot show its message at an input that nobody sees, and would hold the form.
 * The app still turns it on and off as before. When it is off already, the page shows no change, so this listens at the input itself.
 */
function takeRequired(input: HTMLInputElement): void {
  if (input.hasAttribute('required')) required.add(input)
  Element.prototype.removeAttribute.call(input, 'required')
  if (taken.has(input)) return
  taken.add(input)
  const set = (isOn: unknown) => void (isOn ? required.add(input) : required.delete(input))
  Object.defineProperties(input, {
    required: { configurable: true, get: () => required.has(input), set },
    removeAttribute: {
      configurable: true,
      value(name: string) {
        if (name.toLowerCase() === 'required') set(false)
        Element.prototype.removeAttribute.call(input, name)
      },
    },
  })
}

const fileInput = 'input[type="file"]'

/** Parts in a closed `<details>` have a place too, but nobody sees them, and they cannot have the focus. */
const isSeen = (part: Element | null | undefined): part is HTMLElement =>
  Boolean(part?.getClientRects().length) && !part!.matches('details:not([open]) > ul, details:not([open]) > ul *')

/** A person drops files with a mouse. With a finger, there is nothing to drop. */
const canDrop = matchMedia('(hover: hover) and (pointer: fine)')

/** The name of a file, as it is spoken. */
const shortName = ({ name }: Row): Theirs => ({ theirs: name.slice(0, 80) })

/** Safari makes a new `File` each time that it reads an input. */
const isSame = (a: File, b: File): boolean =>
  a.name === b.name && a.size === b.size && a.lastModified === b.lastModified

const chosenIn = ({ files }: HTMLInputElement): Chosen[] => [...files!].map((file) => ({ name: file.name, file }))

let lines = 0

/**
 * Takes files from people, and sends them over a bad connection. A person always knows which files the server has.
 *
 * Put a label with its `<input type="file">` in it, and a `<ul>` of the files that the server has. Both work without the script.
 * The element shows one list, of the stored files and the new ones.
 *
 * **How it sends.** A press of the form's button sends the files one after another, each in a post of its own. A post has the
 * other fields of the form, then `upload-id`, then the file. Only status 201 means stored. When all files are stored, the page goes to `next`.
 * The form itself is not posted, and a `submit` listener of the app hears nothing. A `formnovalidate` button posts the form as usual.
 *
 * **In a larger form**, with `to`, only the hidden fields go with each file. When all files are stored, the form is submitted once,
 * with the same button. It has no file, and an `upload-id` for each stored file. A `submit` listener of the app hears only that.
 * If a file is not stored, the form waits for a new press. A `formnovalidate` button posts the form at once, with no new file.
 *
 * **The app's list.** Each `<li>` has the id of its file in `data-file`: that is the `upload-id` it came with. The list can
 * change at any time. A file in it is stored. *Remove* posts `remove` with the id, and only status 204 means removed.
 *
 * **Places.** For a report, photos and data, write one `<div>` for each, with its own label, input and list. Each file goes
 * with the name of its input. `data-max-files` on an input is its limit, and `max-files` is the limit of all together.
 * `data-choose` and `data-more` on an input are the words of its button, before and after the first file.
 * @element ubc-upload
 * @attr {string} layout - The look: "list", "sheets", "line" or "places". The default is "list".
 * @attr {number} max-files - The most files, with the stored ones. With a limit of one, a new file replaces the old one.
 * @attr {number} max-mb - The largest size of one file. 1 MB is 1,024 × 1,024 bytes.
 * @attr {string} next - Where the page goes when all files are stored. The default is this page again.
 * @attr {string} to - The files go to this address, and not to that of the form. It is on this site.
 * @attr {boolean} at-once - Sends each file when a person chooses it.
 * @attr {boolean} clean-photos - Takes the hidden details out of each JPEG, such as the place, before it is sent.
 * @fires {CustomEvent<{ files: File[] }>} ubc-files - A person changed the list, or a file is stored. `files` are those that are chosen, not refused, and not stored.
 * @fires {CustomEvent<{ stored: number }>} ubc-uploaded - All files are stored. `preventDefault()` stops the last step: the move to `next`, or the larger form.
 * @slot - The label with its input, and the list of stored files.
 * @csspart place - An input with its files.
 * @csspart drop - The box with the button and the files. It has an edge in the layouts "sheets" and "line".
 * @csspart summary - How many files are stored, in the layout "line".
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
  static formAssociated = true // only so that it hears of a fieldset around it
  static observedAttributes = ['layout', 'max-files', 'max-mb', 'next', 'to', 'at-once', 'clean-photos']
  static switches = ['at-once', 'clean-photos']
  static styles = everyLook + list + sheets + line + places // `places` changes the lines of `list`, so it is last
  // The settings, as properties. `define` makes them from the attributes.
  declare layout: Setting
  declare maxFiles: Setting<number>
  declare maxMb: Setting<number>
  declare next: Setting
  declare to: Setting
  declare atOnce: boolean | null | undefined
  declare cleanPhotos: boolean | null | undefined

  #words: UploadWords = {}
  #places: Place[] = []
  #layout: Layout = 'list'
  /** The last files were dropped where no place takes them. */
  #isMissed = false
  /** The stored files of the app, then the others in the order that they came. */
  #rows: Row[] = []
  /** The ids that were in the app's list the last time. */
  #listed = new Set<string>()
  /** The ids that the server removed. The app's list can still have them. */
  #removed = new Set<string>()
  /** Each Remove that waits for the server. */
  #removals = new Set<Promise<void>>()
  /** The places where the person must choose a file first. */
  #missing = new Set<Place>()

  /** Files that were sent, and whose input went away. When it comes back with them, a new id would make a second copy. */
  #away: Row[] = []

  /*
   * One press, from start to end:
   * 1. `#onSubmit` hears it. When nothing waits, the browser posts the form itself. Else the event stops here, and `#press.isOn`
   *    is true. All uploads of the form share that press.
   * 2. `#sendAll` marks each file as `asked`. With `at-once`, `#take` does that, and there is no press.
   * 3. `#goOn` waits for all of them. `#run` is the sending of this element: `#sendEach` asks `nextStep` what comes next, again
   *    and again. It sends one file (`#now`), or waits for a Remove.
   * 4. `settle` puts each answer in its row. Without a clear answer, `#isHeld` stops the others.
   * 5. When all is stored, `#goOn` opens `next`, or submits the larger form again. That submit comes to `#onSubmit` too, and goes.
   * 6. When something is wrong, the focus goes to that file. In a larger form, the press ends there: an answer never goes by itself.
   * A lost connection gets one more try by itself: `#mayTryAlone`, and `#isBack` when `online` came too early.
   */
  /** The sending that goes on now. */
  #run: Promise<boolean> | undefined
  #now: { row: Row; stop: AbortController; ended: Promise<void> } | undefined
  #isGoingOn = false
  /** The press that this upload heard. */
  #mine: Press | undefined
  /** The `to` of the last press, for an app that takes it away before the end. */
  #to: string | null = null
  /** After a lost connection it tries once by itself. A press gives it one more. */
  #mayTryAlone = false
  /** Sending stopped, and the others wait. */
  #isHeld = false
  /** The connection came back while a request still hung. */
  #isBack = false

  #all = make('div')
  /** What the app wrote outside its places. */
  #rest = make('slot')
  #parts = new Map<Place, Parts>()
  #summary = make('p', 'summary')
  /** At most one line in 10 s while files are sent, what is new, and what is wrong. */
  #progress = makeVoice('status', 10_000)
  #news = makeVoice('status')
  #alert = makeVoice('alert')
  /** What is wrong, and was not said yet. Two failures can come at almost the same time. */
  #unsaid: (string | Theirs)[] = []
  /** The time from which progress is spoken. The first line, "Sending 3 files.", comes before. */
  #progressFrom = 0
  #root: Node | undefined

  constructor() {
    super()
    this.shadowRoot.append(this.#all, this.#summary, this.#progress.region, this.#news.region, this.#alert.region)
    this.addEventListener(
      'change',
      (event) => {
        // before the listeners of the app, so they see all files in the input
        const place = this.#places.find(({ input }) => input === event.target)
        if (place) this.#add(place, chosenIn(place.input))
      },
      true,
    )
    // The browser would open a file that nobody takes, and leave the page. So every drop is held.
    const holdsFiles = (event: DragEvent) => {
      const isFiles = Boolean(event.dataTransfer?.types.includes('Files'))
      if (isFiles) event.preventDefault()
      return isFiles
    }
    this.addEventListener('dragover', (event) => {
      if (!holdsFiles(event)) return
      const place = this.#placeAt(event)
      this.#showOver(place && !this.#isFull(place) ? place : undefined)
    })
    this.addEventListener('dragleave', ({ relatedTarget }) => {
      if (!this.contains(relatedTarget as Node | null)) this.#showOver()
    })
    this.addEventListener('drop', (event) => {
      if (!holdsFiles(event)) return
      this.#showOver()
      const place = this.#placeAt(event)
      if (!place) {
        if (!this.#openPlaces.length) return
        this.#isMissed = true
        this.#sayWrong([this.#word('missed'), ' '])
        return this.#drawSummary()
      }
      this.#add(
        place,
        [...event.dataTransfer!.items]
          .filter(({ kind }) => kind === 'file')
          .map((item) => {
            const file = item.getAsFile()
            const entry = item.webkitGetAsEntry()
            return { name: entry?.name ?? file?.name ?? '', file, isFolder: entry?.isDirectory ?? false }
          }),
      )
    })
    new MutationObserver(() => {
      this.#keepFromEnter()
      this.changed()
    }).observe(this, {
      subtree: true,
      childList: true,
      characterData: true,
      attributeFilter: [
        'data-file',
        'data-max-files',
        'data-choose',
        'data-more',
        'accept',
        'multiple',
        'required',
        'disabled',
        'name',
        'formaction',
        'type',
        'hidden',
        'slot',
      ],
    })
  }

  connectedCallback(): void {
    super.connectedCallback()
    this.#keepFromEnter()
    this.#root = this.getRootNode()
    this.#listen('addEventListener')
  }

  /** A fieldset around it is disabled, or enabled again. */
  formDisabledCallback(): void {
    this.changed()
  }

  disconnectedCallback(): void {
    this.#listen('removeEventListener')
    queueMicrotask(() => {
      if (!this.isConnected) this.#leave()
    }) // an app that moves the element puts it back at once
  }

  #listen(how: 'addEventListener' | 'removeEventListener'): void {
    const first = this.#root === document ? window : this.#root // first in line, so no script can hide the event from us
    first?.[how]('submit', this.#onSubmit as EventListener, true)
    first?.[how]('formdata', this.#onFormData as EventListener, true)
    first?.[how]('reset', this.#onReset, true)
    window[how]('online', this.#onOnline)
    window[how]('pageshow', this.#onReturn as EventListener)
  }

  /**
   * Enter in a text field presses the first submit button of the form, also one that nobody sees. That can be the app's
   * Remove, and a file would be gone. So these buttons submit nothing now. With `disabled`, Enter would do nothing at all.
   */
  #keepFromEnter(): void {
    for (const button of this.querySelectorAll<HTMLButtonElement>('ul button'))
      if (button.type === 'submit') button.type = 'button'
  }

  /** The element is out of the page. Its files stay, and wait for a new press. The same id goes with each, so there is no second copy. */
  #leave(): void {
    this.#now?.stop.abort()
    for (const row of this.#rows) {
      row.asked = row.retried = false
      if (row.state === 'sending') Object.assign(row, { state: 'ready', percent: 0 })
    }
    if (this.#mine?.owner === this) this.#mine.isOn = false // it is out of its form now, and the form must not go by itself later
    this.#press.isOn = this.#mayTryAlone = this.#isHeld = this.#isBack = false
    this.#unsaid = []
    for (const voice of [this.#progress, this.#news, this.#alert]) voice.stop()
  }

  /** The files that are chosen and not stored. A refused file is not in it. */
  get files(): readonly File[] {
    return this.#rows.flatMap((row) => (waits(row, this.#rows) ? [row.file!] : []))
  }

  /** The app's own words, by name. Without a name, the English words stay. */
  get words(): UploadWords {
    return this.#words
  }
  set words(words: UploadWords | null | undefined) {
    const now: UploadWords = {}
    for (const [name, text] of Object.entries(words ?? {})) {
      if (!Object.hasOwn(defaults, name))
        this.warn(`has no words with the name "${name}". It has: ${Object.keys(defaults).join(', ')}.`)
      else if (typeof text !== 'string') this.warn(`has words.${name}, and it is not text.`)
      else now[name as WordName] = text
    }
    this.#words = now
    this.changed()
  }

  protected render(): void {
    this.#limit('max-mb') // it warns before a person chooses a file
    this.#refresh() // it finds the form
    const to = this.#address
    if (this.#form || (this.hasAttribute('to') && this.isOn('at-once'))) {
      if (!isOurs(to)) this.warn(`sends files only to this site, so it sends nothing to "${to}".`)
    } else if (this.querySelector(fileInput))
      this.warn('is not in a form, so nothing sends the files. Put it in a <form>.')
    if (this.#isPart && !this.hasAttribute('to'))
      this.warn('has no to, and another one in its form has. Write to="…" on each.')
    const next = this.getAttribute('next')
    if (next !== null && !isOurs(next))
      this.warn(`has next="${next}", and goes only to this site, so it shows this page again.`)
    // A limit is higher, or a fieldset is enabled again.
    if (this.isOn('at-once') && !this.#run && !this.#isHeld) this.#start()
  }

  // ---- Words ----

  #word(name: WordName, values: Record<string, string | number> = {}, isOne = false): string | Theirs {
    const own = this.#words[name]
    const ours = defaults[name]
    const text = (own ?? (typeof ours === 'string' ? ours : ours[isOne ? 1 : 0])).replace(
      /\{(\w+)\}/g,
      (all, key: string) => String(Object.hasOwn(values, key) ? values[key] : all),
    )
    return own === undefined ? text : { theirs: text }
  }

  /** What is wrong with a file, without *Not stored*. */
  #why({ why, said, place, limit = place.max }: Row): Words {
    if (said) return [{ theirs: said }]
    if (!why) return []
    return [
      this.#word(
        why,
        { max: why === 'tooLarge' ? this.#limit('max-mb') : limit },
        why === 'wrongKind' ? this.#isPlaces : limit === 1,
      ),
    ]
  }

  #state({ state, percent }: Row): Words {
    return [isWrong(state) ? this.#word('notStored') : this.#word(state, { percent })]
  }

  // ---- What the page says: places, limits and stored files ----

  /** A limit, or no limit. */
  #limit(name: 'max-files' | 'max-mb' | 'data-max-files', from: Element = this): number {
    const text = from.getAttribute(name)
    if (text === null) return Infinity
    const limit = Number(text)
    if (limit > 0 && (name === 'max-mb' || Number.isInteger(limit))) return limit
    this.warn(`has ${name}="${text}". Write a number, such as ${name}="5".`)
    return Infinity
  }

  get #form(): HTMLFormElement | null {
    return this.#places.find(({ input }) => input.form)?.input.form ?? this.closest('form')
  }

  /** Where the files go. A form with no `action` posts to its own page. `form.action` can be a field with that name. */
  get #address(): string {
    return (
      this.getAttribute('to') ??
      ((this.#press.isPart && this.#to) || this.#form?.getAttribute('action') || document.URL)
    )
  }

  #findPlaces(): Place[] {
    const inputs = [...this.querySelectorAll<HTMLInputElement>(fileInput)]
    const holds = (holder: Element) => inputs.filter((input) => holder.contains(input))
    const children = [...this.children] as HTMLElement[]
    // A <div> with no input is a place too, when it has a list: one that is closed, or handed in. Any other <div> is an introduction.
    const filled = children.filter((child) =>
      child.matches('div') ? child.querySelector(`ul, ${fileInput}`) : holds(child).length,
    )
    const divs = filled.filter((child) => child.matches('div')).length
    const layout = this.getAttribute('layout')
    const isMany = inputs.length > 1 || divs > (layout === 'places' ? 0 : 1)
    const layouts = ['list', 'sheets', 'line', 'places']
    this.#layout = isMany ? 'places' : layouts.includes(layout ?? '') ? (layout as Layout) : 'list'
    if (layout && !layouts.includes(layout)) this.warn(`has no layout "${layout}". It has: ${layouts.join(', ')}.`)
    else if (isMany && layout && layout !== 'places')
      this.warn(`has layout="${layout}" and more than one place, so it shows places. Write layout="places".`)
    const holders = isMany ? filled : [this]
    // An app that draws again can make a new input. Then the files stay in the place of the old one.
    const free = this.#places.filter(({ input }) => !inputs.includes(input))
    return holders.flatMap((holder) => {
      const list = holder.querySelector('ul')
      if (list && !list.hidden) list.hidden = true // its files are in the list here
      const own = holds(holder)
      if (own.length) return own.map((input) => this.#findPlace(input, holder, list, free))
      const old = free.find((place) => !place.max && (place.holder === holder || !place.holder.isConnected))
      return [Object.assign(old ?? { input: make('input'), max: 0 }, { label: holder, list, holder })]
    })
  }

  #findPlace(input: HTMLInputElement, holder: HTMLElement, list: HTMLUListElement | null, free: Place[]): Place {
    const name = holder === this && !input.hasAttribute('data-max-files') ? 'max-files' : 'data-max-files'
    const most = this.#limit(name, name === 'max-files' ? this : input)
    if (most < Infinity && input.multiple !== most > 1) {
      input.multiple = most > 1
      this.warn(
        `has ${name}="${most}", so it ${most > 1 ? 'added multiple to' : 'took multiple away from'} its input. Write that in the HTML too, for a page without the script.`,
      )
    }
    if (!input.name) this.warn('has an input with no name, so the form does not post its files. Write name="file".')
    takeRequired(input)
    if (!input.hidden) input.hidden = true
    input.autocomplete = 'off' // the back button would put files in that we do not show, or that are gone
    const label = input.labels?.[0]
    if (!label) this.warn('has an input with no label. Put the input in a <label>.')
    if (holder !== this && ((label && !holder.contains(label)) || holder.querySelectorAll(fileInput).length > 1))
      this.warn('has more than one input, and no <div> for each. Write one for each, with its label, input and list.')
    const at = free.findIndex((place) => place.max && place.input.name === input.name)
    const place = this.#places.find((each) => each.input === input) ?? free.splice(at, at < 0 ? 0 : 1)[0]
    const now = { input, label: label ?? holder, list, holder, max: input.multiple ? most : 1 }
    return place ? Object.assign(place, now) : now
  }

  /** Reads the places and the app's list. A file in that list is stored, whatever we thought of it. */
  #read(): void {
    const before = this.#places
    this.#places = this.#findPlaces()
    const [most, needed] = [this.#limit('max-files'), this.#places.filter(({ input }) => required.has(input)).length]
    if (most < needed)
      this.warn(
        `has max-files="${most}" and ${needed} required places, so nobody can fill them all. Write a larger number.`,
      )
    const inList: Row[] = []
    const seen = new Set<string>()
    for (const place of this.#places) {
      for (const line of place.list?.querySelectorAll('li') ?? []) {
        const button = line.querySelector<HTMLButtonElement>('button[name="remove"]')
        const id = line.dataset.file ?? button?.value
        if (!id) {
          this.warn(
            'has a line in its list with no data-file, so it does not show it. Write data-file="…" with the id of the file.',
          )
          continue
        }
        if (seen.has(id)) continue
        seen.add(id)
        if (this.#removed.has(id)) continue
        const from = button?.getAttribute('formaction') ?? null
        if (from && !isOurs(from))
          this.warn(`has a Remove button with formaction="${from}", and asks only this site, so it removes nothing.`)
        const row = this.#rows.find((each) => each.id === id) ?? this.#makeRow(place, id)
        inList.push(
          Object.assign(row, {
            place,
            name: wordsOf(line, 'small, button'),
            size: line.querySelector('small')?.textContent.trim() ?? '',
            canRemove: Boolean(button),
            from,
            state: 'stored',
            note: row.note === 'mayStay' ? '' : row.note,
            why: '',
            said: undefined,
            file: undefined,
          }),
        )
      }
    }
    // A removed file that comes back in the list later is there again.
    for (const id of this.#removed) if (this.#listed.has(id) && !seen.has(id)) this.#removed.delete(id)
    const others = this.#rows.filter(
      (row) => !seen.has(row.id) && !this.#listed.has(row.id) && this.#places.includes(row.place),
    )
    this.#away.push(...this.#rows.filter((row) => row.tried && row.file && !this.#places.includes(row.place)))
    this.#rows = [...inList, ...others]
    this.#listed = seen
    if (this.#now && !this.#rows.includes(this.#now.row)) this.#now.stop.abort() // its place is gone

    // A person can choose files before the script is there.
    for (const place of this.#places) {
      const { files } = place.input
      if (before.includes(place) || !files?.length) continue
      const fresh = this.#take(place, chosenIn(place.input))
      for (const row of fresh) {
        const at = this.#away.findIndex((each) => isSame(each.file!, row.file!))
        if (at < 0) continue
        const [{ id }] = this.#away.splice(at, 1) as [Row]
        Object.assign(row, { id, tried: true })
      }
      queueMicrotask(() => {
        this.#tell()
        if (fresh[0]!.asked) this.#start()
      })
    }
    limitRows(this.#places, this.#rows, this.#limit('max-files'))
  }

  #makeRow(place: Place, id = makeId()): Row {
    return {
      id,
      place,
      name: '',
      size: '',
      state: 'ready',
      percent: 0,
      why: '',
      note: '',
      canRemove: true,
      asked: false,
      tried: false,
    }
  }

  // ---- Files that come and go ----

  /** The person chose files, or dropped them. */
  #add(place: Place, chosen: Chosen[]): void {
    const fresh = this.#take(place, chosen)
    this.#refresh()
    if (!fresh.length) return
    this.#keepInSight()
    // The person goes on with the list, so the page waits for a new press.
    if (!this.#isSending) this.#press.isOn = false
    const say = (rows: Row[]): Words =>
      rows.flatMap((row) => [
        shortName(row),
        ', ',
        ...[this.#state(row), this.#why(row)].flatMap((words) => (words.length ? [...words, ' '] : [])),
      ])
    const [bad, good] = [
      fresh.filter(({ state }) => state === 'refused'),
      fresh.filter(({ state }) => state === 'ready'),
    ]
    if (bad.length) this.#sayWrong(say(bad))
    if (good.length) this.#say(this.#news, () => say(good))
    this.#tell()
    if (good[0]?.asked) this.#start()
  }

  /** Lines that come or change can push the part with the focus out of the window. Safari takes a scroll back when it comes in the same frame as they do. */
  #keepInSight(): void {
    const part = this.shadowRoot.activeElement
    if (part) requestAnimationFrame(() => part.scrollIntoView({ block: 'nearest' }))
  }

  /** Whether files are sent, here or for a press of the form. A new file goes with them. */
  get #isSending(): boolean {
    return (this.#press.isOn ? this.#group : [this]).some((each) => each.#run)
  }

  /** Sends files that wait for no press. */
  #start(): void {
    if (!this.#counted.some((row) => row.state === 'ready' && row.asked)) return
    this.#isHeld = false
    this.#mayTryAlone = true
    void this.#goOn()
  }

  #take(place: Place, chosen: Chosen[]): Row[] {
    const asked = this.#isSending || (this.isOn('at-once') && (this.hasAttribute('to') || this.#form !== null))
    const fresh = chosen.map(({ name, file, isFolder }): Row => {
      const why =
        isFolder || !file
          ? 'folder'
          : !file.size
            ? 'empty'
            : file.size > this.#limit('max-mb') * megabyte
              ? 'tooLarge'
              : !takes(place.input.accept, file)
                ? 'wrongKind'
                : ''
      return {
        ...this.#makeRow(place),
        name,
        size: file && !isFolder ? sizeOf(file.size) : '',
        file: file ?? undefined,
        state: why ? 'refused' : 'ready',
        why,
        asked,
      }
    })
    if (!fresh.length) return fresh
    this.#missing.delete(place)
    this.#isMissed = false
    if (place.max === 1)
      this.#replace(
        place,
        fresh.find(({ state }) => state === 'ready'),
      )
    this.#rows.push(...fresh)
    return fresh
  }

  /** With a limit of one, the new file takes the place of the others. One that the server can have stays until the server says that it is gone. */
  #replace(place: Place, good: Row | undefined): void {
    for (const row of this.#rows.filter((each) => each.place === place)) {
      if (!good && row.state !== 'refused') continue
      if (row.state !== 'stored' && !row.tried) this.#drop(row)
      else if (good && row.canRemove) {
        row.replacedBy = good
        if (row.state === 'sending') this.#stop(row, 'failed')
      }
    }
  }

  /** Stops the sending of a file that stays in the list. */
  #stop(row: Row, state: 'ready' | 'failed'): void {
    Object.assign(row, { state, why: state === 'failed' ? 'lost' : '', percent: 0, asked: false })
    this.#now?.stop.abort()
  }

  /** Takes a file out of the list. If it is on its way, that stops. */
  #drop(row: Row): void {
    this.#rows = this.#rows.filter((each) => each !== row)
    if (this.#now?.row === row) this.#now.stop.abort()
  }

  /** Removes a file. One that the server can have stays in the list until the server says that it is gone. */
  #remove(row: Row): Promise<void> | void {
    if (row.leaving) return
    if (canLeave(row)) {
      this.#drop(row)
      if (row.tried) void this.#postRemove(row) // the second Remove waits for nothing, and the server can answer again by now
      this.#refresh()
      return this.#goOnWithout()
    }
    Object.assign(row, { leaving: true, note: '' })
    const now = this.#now?.row === row ? this.#now : undefined
    // When all bytes are sent, the server can be storing them now. A Remove that comes first would find nothing.
    if (now && row.percent < 100) this.#stop(row, 'ready')
    const removal = this.#askToRemove(row, now?.ended).finally(() => this.#removals.delete(removal))
    this.#removals.add(removal)
    this.#refresh()
    return removal
  }

  /**
   * Only 204 means removed. Then the file is out of our list, also while the app's list still has it.
   * The request goes on when the element leaves the page. If it stopped, nobody would know if the file is still stored.
   */
  async #askToRemove(row: Row, sent: Promise<void> | undefined): Promise<void> {
    await sent
    const { id } = row
    const isRemoved = await this.#postRemove(row)
    row.leaving = false
    if (isRemoved) {
      this.#removed.add(id)
      this.#drop(row)
    } else {
      row.note = row.state === 'stored' ? 'notRemoved' : 'mayStay'
      this.#sayWrong([shortName(row), '. ', this.#word(row.note), ' '])
    }
    this.#refresh()
    if (isRemoved) this.#goOnWithout()
  }

  /** A file is gone. With `at-once`, one that waited for its room, or behind it, goes now. */
  #goOnWithout(): void {
    this.#tell()
    if (this.isOn('at-once')) this.#start()
  }

  #postRemove({ id, from }: Row): Promise<boolean> {
    return removeFile({ to: from ?? this.#address, fields: this.#fields(), id, signal: new AbortController().signal })
  }

  /** A voice says nothing when its words are there already, as after a second failure like the first. So it is emptied before. */
  #say(voice: Voice, words: () => Words): void {
    voice.region.textContent = ''
    voice.say(words)
  }

  #sayWrong(words: Words): void {
    if (!this.isConnected) return
    this.#unsaid.push(...words)
    this.#say(this.#alert, () => this.#unsaid.splice(0))
  }

  /** Tells the app that the list is another one. */
  #tell(): void {
    this.send('ubc-files', { files: [...this.files] })
  }

  // ---- Sending ----

  /** What goes with each file: the other fields. A larger form gives only its hidden ones, such as a security token. */
  #fields(button?: Press['button']): [string, string][] {
    const form = this.#form
    if (!form) return []
    const isField = (entry: [string, FormDataEntryValue]): entry is [string, string] => typeof entry[1] === 'string'
    if (!this.#isPart) return [...new FormData(form, button?.form === form ? button : null)].filter(isField)
    return [...form.elements].flatMap((field): [string, string][] =>
      field instanceof HTMLInputElement && field.type === 'hidden' && field.name && !field.matches(':disabled')
        ? [[field.name, field.value]]
        : [],
    )
  }

  /** Sends every file that is not stored. It is true when every file is stored, and what the person removed is gone. */
  #sendAll(): Promise<boolean> {
    this.#refresh()
    this.#mayTryAlone = true
    this.#to = this.getAttribute('to')
    for (const row of this.#counted) {
      if (isKept(row)) row.note = ''
      if (waits(row, this.#rows)) this.#ask(row)
    }
    this.#draw() // while another file is on its way, nothing else draws, and the press would seem to do nothing
    return this.#goThrough()
  }

  #ask(row: Row): void {
    this.#isHeld = false
    row.asked = true
    if (row.state === 'failed') Object.assign(row, { state: 'ready', why: '', said: undefined, note: '' })
  }

  /** Goes on until nothing waits. A second call waits for the same sending. It never rejects. */
  #goThrough(): Promise<boolean> {
    return (this.#run ??= this.#sendEach()
      .catch((error: unknown) => {
        console.error(error) // a mistake of ours must not keep the form for ever, or leave a file that is "Sending"
        for (const row of this.#rows)
          if (row.state === 'sending') Object.assign(row, { state: 'failed', why: 'server' })
        this.#isHeld = true
        this.changed()
        return false
      })
      .finally(() => {
        this.#run = undefined
      }))
  }

  async #sendEach(): Promise<boolean> {
    let [isStart, didSend] = [true, false]
    this.#isBack = false
    const pause = () => {
      removeEventListener('beforeunload', this.#askFirst)
      this.#progress.stop()
    }
    try {
      while (this.isConnected) {
        // a press can come at any time, so it looks again after each step
        const step = nextStep(this.#counted, this.#removals, this.#isHeld)
        if (step?.send) {
          if (isStart) this.#sayStart()
          addEventListener('beforeunload', this.#askFirst)
          didSend = true
          isStart = this.#isHeld = !(await this.#sendOne(step.send))
          continue
        }
        pause()
        if (step?.wait) await step.wait
        else if (step?.remove) await this.#remove(step.remove)
        else if (!this.#isBack || !this.#tryAlone()) break
      }
    } finally {
      pause()
    }
    if (!this.isConnected) return false
    for (const row of this.#rows) row.retried = false
    this.#refresh()
    const rows = this.#counted
    const isDone = isAllStored(rows)
    if (didSend && isDone && rows.length)
      this.#say(this.#news, () => [this.#word('allStored', { count: rows.length }, rows.length === 1), '.'])
    return isDone
  }

  #sayStart(): void {
    const count = this.#rows.filter((row) => row.state === 'ready' && row.asked && waits(row, this.#rows)).length
    this.#say(this.#news, () => [this.#word('start', { count }, count === 1)])
    this.#progressFrom = Date.now() + 10_000
  }

  /** Sends one file. It is false when the others must wait: there is no connection, or the server does not say what is wrong with this file. */
  async #sendOne(row: Row): Promise<boolean> {
    const stop = new AbortController()
    let end = () => {}
    this.#now = {
      row,
      stop,
      ended: new Promise((done) => {
        end = done
      }),
    }
    const wasTried = row.tried
    Object.assign(row, { state: 'sending', percent: 0 })
    this.#draw()
    const sent = await this.#post(row, row.file!, stop.signal).finally(() => {
      this.#now = undefined
      this.#draw() // when the person removed the file, nothing else draws until the server answers
      end()
    })
    if (!this.isConnected) return false
    if (!this.#rows.includes(row)) return true // the person removed it
    // The app's list can have the file before its answer comes. The answer changes nothing then.
    const isStored = sent.ok || row.state === 'stored'
    if (!isStored && row.state !== 'sending') return true // it was stopped, and its state says why
    const goesOn = settle(row, isStored ? { ok: true } : sent, wasTried)
    if (!isStored && !row.leaving)
      this.#sayWrong([shortName(row), '. ', ...this.#state(row), ' ', ...this.#why(row), ' '])
    this.#refresh()
    if (isStored) this.#tell()
    return goesOn || Boolean(row.leaving) // nobody hears about a file that leaves, so the next one finds out
  }

  async #post(row: Row, chosen: File, signal: AbortSignal): Promise<Answer> {
    let file = chosen
    const stopped = new Promise<never>((done) => signal.addEventListener('abort', done as () => void)) // `isOver` says so first
    const isOver = () => signal.aborted || row.state !== 'sending' // stopped, or in the app's list by now
    // The browser sends no file that changed after it was chosen, and says only that the request failed. So we look first.
    // Firefox reads it, but a shorter file has no last byte. A longer one loses the end of its post there, and gets the words of `server`.
    const canRead = await Promise.race([
      chosen
        .slice(-1)
        .arrayBuffer()
        .then(
          ({ byteLength }) => byteLength > 0,
          () => false,
        ),
      stopped,
    ])
    if (isOver()) return { ok: false, why: 'lost' }
    if (!canRead) return { ok: false, why: 'changed' }
    if (this.isOn('clean-photos')) {
      const photo = await Promise.race([cleanPhoto(file), stopped])
      if (isOver()) return { ok: false, why: 'lost' }
      file = photo.file
      row.note = photo.cleaned ? '' : 'detailsKept'
      this.#draw()
    }
    if (file.size > this.#limit('max-mb') * megabyte) return { ok: false, why: 'tooLarge' } // a photo that is saved again can be larger
    const to = this.#address
    if (isOurs(to)) row.tried = true
    return sendFile({
      to,
      fields: this.#fields(this.#press.button),
      name: row.place.input.name || 'file',
      file,
      id: row.id,
      signal,
      onProgress: (percent) => {
        if (row.state !== 'sending') return
        row.percent = percent
        this.#draw()
        if (Date.now() >= this.#progressFrom) this.#progress.say(() => this.#progressWords(row))
      },
    })
  }

  #progressWords(row: Row): Words {
    const stored = storedOf(this.#rows)
    const count = this.#rows.filter(({ state }) => state !== 'refused').length
    return [this.#word('progress', { stored, count }), ' ', shortName(row), `, ${row.percent}%.`]
  }

  /** The browser asks if the person wants to leave. */
  #askFirst = (event: BeforeUnloadEvent) => {
    event.preventDefault()
    event.returnValue = true // older browsers
  }

  // ---- The form ----

  get #press(): Press {
    return pressOf(this.#form ?? this)
  }

  /** All uploads in the form, in the order of the page. One press is for all of them. */
  get #group(): UbcUpload[] {
    const form = this.#form
    if (!form || !this.isConnected) return [this]
    return [...(this.getRootNode() as ParentNode).querySelectorAll<UbcUpload>(UbcUpload.tag)].filter(
      (each) => #rows in each && each.#form === form,
    )
  }

  /** The uploads are a part of a larger form, and that form is posted at the end. */
  get #isPart(): boolean {
    return this.#press.isPart || this.#group.some((each) => each.hasAttribute('to'))
  }

  /** The files that count in the form. As with every field, a disabled input sends nothing. */
  get #counted(): Row[] {
    return this.#rows.filter(({ place: { input } }) => !(input.isConnected ? input : this).matches(':disabled'))
  }

  #onSubmit = (event: SubmitEvent) => {
    this.#refresh() // the app can have changed its page in this task
    const form = this.#form
    const button = event.submitter as HTMLButtonElement | null
    if (!form || event.target !== form) return
    const press = this.#press
    // A button that only closes a dialog is Cancel.
    if (button?.formNoValidate || button?.formMethod === 'dialog') {
      press.last = event
      return
    }
    const all = this.#group
    for (const each of all) each.#refresh()
    const isPart = this.#isPart
    const mustWait = isPart
      ? this.#findMissing().length || !isAllStored(this.#allRows)
      : all.some((each) => each.#openPlaces.length)
    if (!mustWait) {
      // our own second submit comes here too
      press.isOn = false
      press.last = event
      return
    }
    event.preventDefault()
    event.stopImmediatePropagation()

    if (!isPart && button?.hasAttribute('formaction'))
      this.warn(
        'has a button with formaction in its form, and sends no files there. Write formnovalidate on a button that must post it as usual.',
      )
    if (this.#showMissing(true)) return
    Object.assign((this.#mine = press), { isOn: true, isPart, owner: this, button, from: this.#focused })
    for (const each of all) void each.#sendAll()
    void this.#goOn()
  }

  /** It comes for each post of the form, also when the app makes `new FormData(form)`. */
  #onFormData = (event: FormDataEvent) => {
    if (event.target !== this.#form || !this.#isPart) return
    const rows = this.#counted.filter(({ state, leaving }) => state === 'stored' && !leaving)
    if (this.#press.last) for (const row of rows) row.gone = true // without a submit, an app only saves a draft
    changePost(
      event.formData,
      this.#places.map(({ input }) => input),
      rows.map(({ id }) => id),
    )
  }

  /** The browser kept the page, and shows it again after its form went. What was sent from here must not look handed in: only the app's list says so. */
  #onReturn = ({ persisted }: PageTransitionEvent) => {
    const { last } = this.#press
    if (!persisted || !last || last.defaultPrevented) return
    this.#forgetGone()
    this.#refresh()
  }

  /** Takes away the files whose form went. Those in the app's list stay. */
  #forgetGone(): void {
    this.#rows = this.#rows.filter(({ gone, id }) => !gone || this.#listed.has(id))
  }

  /** Takes away what is chosen. What the server has stays, until its form went: then the page is there for the next answer. */
  #onReset = (event: Event) => {
    if (event.target !== this.#form) return
    setTimeout(() => {
      // a listener of the app can still stop it
      if (event.defaultPrevented) return
      this.#press.isOn = false
      this.#missing.clear()
      this.#forgetGone()
      delete this.#press.last
      for (const row of this.#rows) row.asked = false // so that nothing goes while they leave
      for (const row of this.#rows) if (row.state !== 'stored') void this.#remove(row)
      this.#refresh()
    })
  }

  /** The files of all uploads in the form. */
  get #allRows(): Row[] {
    return this.#group.flatMap((each) => each.#counted)
  }

  /** The places that need a file, in all uploads of the form. A form of its own is there for its files, so an empty list is never enough. */
  #findMissing(): Place[] {
    const rows = this.#allRows
    const open = this.#group.flatMap((each) => each.#openPlaces)
    const missing = open.filter((place) => required.has(place.input) && !rows.some((row) => row.place === place))
    return missing.length || rows.length || this.#isPart ? missing : open.slice(0, 1)
  }

  /** Says at each place that needs a file that there is none, and takes these words away where they are no longer true. */
  #showMissing(movesFocus: boolean): boolean {
    const missing = this.#findMissing()
    let choose: HTMLElement | undefined
    for (const each of this.#group) {
      each.#missing = new Set(missing.filter((place) => each.#places.includes(place)))
      each.#refresh() // one that is new in the page has not read its places yet
      choose ??= each.#parts.get(missing[0]!)?.choose
    }
    if (!missing.length) return false
    this.#press.isOn = false
    const hadFocus = this.#focused === choose
    if (movesFocus) choose!.focus()
    // A button that has the focus already is not read again. One that is hidden, because there is no room, cannot have it.
    if (hadFocus || this.#focused !== choose) this.#sayWrong([this.#word('missing'), ' '])
    return true
  }

  /** What has the focus, also inside an element. */
  get #focused(): Element | null {
    let at = document.activeElement
    while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement
    return at
  }

  #onOnline = () => {
    if (this.#run) this.#isBack = true
    else if (this.#tryAlone()) {
      this.#press.from = undefined
      void this.#goOn()
    }
  }

  /** The one try by itself. It says whether there is something to send. */
  #tryAlone(): boolean {
    this.#isBack = false
    const lost = this.#counted.filter((row) => row.state === 'failed' && row.why === 'lost' && waits(row, this.#rows))
    if (!this.#mayTryAlone || !lost.length) return false
    this.#mayTryAlone = false
    for (const row of lost) this.#ask(row)
    return true
  }

  #tryAgain(row: Row): void {
    if (row.state !== 'failed' || !waits(row, this.#counted) || !this.#counted.includes(row)) return
    this.#mayTryAlone = row.retried = true
    this.#ask(row)
    this.#draw() // as in #sendAll
    this.#sayStart() // it can wait for a long time
    this.#press.from = this.#focused
    void this.#goOn()
    this.#keepInSight() // the line is not as high while its file is sent
  }

  /** Sends what is asked for, and what comes after that. After a press, it is for all uploads of the form. */
  async #goOn(): Promise<void> {
    void this.#goThrough()
    if (this.#isGoingOn) return // a second press, and the first one still waits for the same files
    this.#isGoingOn = true
    const press = this.#press
    let isPressed = press.isOn
    const all = () => ((isPressed = press.isOn) ? this.#group : [this])
    const went = await runAll<UbcUpload>(
      all,
      (each) => each.#goThrough(),
      (each) => Boolean(each.#run),
      (each) => isAllStored(each.#counted),
    )
    this.#isGoingOn = false
    this.#finish(press, isPressed, went)
    press.isPart = false
  }

  /** The last step, or what is wrong. */
  #finish(press: Press, isPressed: boolean, went: boolean): void {
    if (!this.isConnected || isPressed !== press.isOn) return // another upload of the form did the rest
    const tell = (each: UbcUpload) => {
      const stored = each.#counted.length
      return !stored || each.send('ubc-uploaded', { stored })
    }
    if (!isPressed) return void (went && tell(this))
    // An app can take the only input away, and then nothing is missing and nothing is stored.
    const isEmpty = !this.#allRows.length
    const isPart = this.#isPart
    if (!went || this.#findMissing().length || (isEmpty && !isPart)) {
      // A person who is somewhere else by now stays there, and hears what is wrong.
      const movesFocus = press.from !== undefined && [press.from, document.body, null].includes(this.#focused)
      if (!this.#showMissing(movesFocus) && movesFocus) this.#showProblem()
      // The person can write more in a larger form, so it never goes by itself later.
      if (isPart || isEmpty) press.isOn = false
      return
    }
    const form = this.#form
    const uploads = this.#group
    const mayGo = uploads.map(tell).every(Boolean)
    if (!press.isOn) return // the app submitted the form itself
    press.isOn = false
    if (!mayGo) return
    if (isPart) return submitAgain(form, press.button)
    press.last = {}
    for (const row of this.#allRows) row.gone = true
    const next = uploads.map((each) => each.getAttribute('next')).find((each) => each !== null && isOurs(each))
    if (next) location.assign(new URL(next, document.baseURI))
    else location.replace(document.URL.split('#')[0]!) // a reload could post a form again
  }

  /** The focus goes to the first file that stops the last step. */
  #showProblem(): void {
    // In the order that a person sees.
    const rows = this.#group.flatMap((each) =>
      each.#places.flatMap((place) => each.#counted.filter((row) => row.place === place)),
    )
    const row = rows.find((each) => isWrong(each.state) || isKept(each)) ?? rows.find((each) => each.state !== 'stored')
    if (!row) return
    const each = this.#group.find((one) => one.#rows.includes(row))!
    const line = each.#lines.get(row.id)!
    if (line.closest('details:not([open])')) {
      // the focus cannot go into a closed list
      const parts = each.#parts.get(row.place)!
      parts.more.open = parts.isTheirs = true
    }
    const { again, remove } = line.parts
    ;(isSeen(again.button) ? again : remove).button.focus()
    each.#keepInSight()
  }

  // ---- Drawing ----

  get #isPlaces(): boolean {
    return this.#layout === 'places'
  }

  get #openPlaces(): Place[] {
    return this.#places.filter(({ input }) => input.isConnected && !input.matches(':disabled'))
  }

  /** The place that takes what is dropped here. */
  #placeAt(event: DragEvent): Place | undefined {
    const path = event.composedPath()
    return this.#openPlaces.find((each) => each.holder === this || path.includes(this.#parts.get(each)!.all))
  }

  #showOver(over?: Place): void {
    for (const [place, { box }] of this.#parts) box.classList.toggle('over', place === over)
  }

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
      const files = this.#rows.flatMap((row) =>
        row.place.input === input && waits(row, this.#rows) ? [row.file!] : [],
      )
      const now = [...(input.files ?? [])]
      if (files.length === now.length && files.every((file, at) => isSame(file, now[at]!))) continue
      const data = new DataTransfer()
      for (const file of files) data.items.add(file)
      input.files = data.files
    }
  }

  #draw(): void {
    const from = this.shadowRoot.activeElement
    const line = from?.closest('li')
    const own = from?.closest('[part="place"]')
    const after: Element[] = []
    for (let each = line; each; each = each.nextElementSibling as HTMLLIElement | null) after.push(each)

    this.#all.className = this.#layout === 'sheets' ? 'sheets' : `rows ${this.#layout}`
    for (const place of this.#parts.keys()) {
      if (this.#places.includes(place)) continue
      this.#parts.get(place)!.all.remove()
      this.#parts.delete(place)
    }
    for (const place of this.#places) this.#drawPlace(place)
    const all: HTMLElement[] = this.#places.map((place) => this.#parts.get(place)!.all)
    if (this.#places[0]!.holder === this) this.#rest.remove()
    else all.unshift(this.#rest)
    arrange(this.#all, all)
    for (const child of this.children) {
      const place = this.#places.find(({ holder }) => holder === child)
      const name = place ? this.#parts.get(place)!.slot.name : ''
      if (child.slot !== name) child.slot = name
    }
    for (const id of this.#lines.keys()) if (!this.#rows.some((row) => row.id === id)) this.#lines.delete(id)
    this.#drawSummary()

    // A part that moves loses the focus. That is so when the layout changes, or the list of "line" opens or closes.
    if (isSeen(from) && this.shadowRoot.activeElement !== from) from.focus({ preventScroll: true })
    // The button with the focus is gone. The line itself comes next: *Remove* there would take away a file that the person wants.
    // In a closed list, it is the button that opens it.
    // When the line is gone too, it is the next Remove, then the button that chooses files. The same place comes first.
    if (!from || isSeen(from)) return
    const next = [
      line,
      line?.closest('details')?.firstElementChild,
      ...after.map((each) => each.querySelector('.remove')),
      own?.querySelector('[part="choose"]'),
      own?.querySelector('.remove'),
      ...this.shadowRoot.querySelectorAll('[part="choose"], .remove, summary'),
    ].find(isSeen) as HTMLElement | undefined
    if (this.#press.from === from) this.#press.from = next
    next?.focus()
  }

  #makePlace(place: Place): Parts {
    const parts: Parts = {
      all: make('div', '', 'place'),
      slot: make('slot'),
      choose: makeButton('', () => place.input.click(), 'choose'),
      words: make('span'),
      what: make('span', 'voice'),
      error: make('p', 'error'),
      list: make('ul', '', 'list'),
      box: make('div', '', 'drop'),
      none: make('p', 'none'),
      summary: make('p', '', 'summary'),
      count: make('b'),
      now: make('span'),
      bars: make('div', 'bars'),
      trouble: make('ul', 'trouble', 'list'),
      more: make('details'),
      files: make('summary'),
      isTheirs: false,
    }
    const { all, slot, choose, words, what, error, list, box, summary, count, now, bars, trouble, more, files } = parts
    choose.append(words, ' ', what)
    error.id = `error-${++lines}`
    choose.setAttribute('aria-describedby', error.id)
    list.role = trouble.role = 'list' // Safari takes the role away from a list with no marks
    bars.ariaHidden = 'true' // the words beside it say the same
    summary.append(count, now)
    more.append(files)
    more.addEventListener('toggle', () => this.#draw())
    files.addEventListener('click', () => {
      parts.isTheirs = true
    })
    all.append(slot, box)
    return parts
  }

  #drawPlace(place: Place): void {
    let parts = this.#parts.get(place)
    const isNew = !parts
    if (!parts) this.#parts.set(place, (parts = this.#makePlace(place)))
    const { all, slot, choose, words, what, error, list, box, none, trouble, more } = parts
    if (!all.isConnected) this.#all.append(all) // words look at the page for their language
    all.hidden = place.holder !== this && place.holder.hidden // the app hides a place with its <div>
    const rows = this.#rows.filter((row) => row.place === place)
    const isOne = place.max === 1
    const layout = this.#layout
    const isLine = layout === 'line'
    const isPlaces = this.#isPlaces
    const isFull = this.#isFull(place)
    const isStored = rows.length > 0 && storedOf(rows) === rows.length
    slot.name = place.holder === this ? '' : error.id // any name that no other place has
    // The list of "line" is open at the start, so that a person can check what is stored. It closes when they choose more.
    if (isNew) more.open = isStored && (!isFull || !place.input.isConnected)
    else if (!isStored && !parts.isTheirs) more.open = false
    // The same parts, in the order of the layout. A line of a file is never made again.
    if (isLine && list.parentElement !== more) {
      if (list.contains(this.shadowRoot.activeElement)) more.open = parts.isTheirs = true
      more.append(list)
    }
    const order = isLine
      ? [parts.summary, choose, error, parts.bars, trouble, more]
      : layout === 'list'
        ? [choose, error, list]
        : [none, list, choose, error]
    arrange(box, order)
    // In "places", a place for one file has no button when its file is stored, as in the drawing. A dropped file still replaces it.
    choose.hidden = !place.input.isConnected || isFull || (isPlaces && isOne && storedOf(rows) > 0)
    choose.disabled = place.input.matches(':disabled')
    const isForDrop = canDrop.matches && !choose.disabled
    const theirs = place.input.getAttribute(rows.length ? 'data-more' : 'data-choose')
    setWords(words, [
      theirs
        ? { theirs }
        : this.#word(
            rows.length
              ? isLine && !isOne
                ? 'add'
                : 'more'
              : layout === 'sheets' && isForDrop
                ? 'orChoose'
                : 'choose',
            {},
            isOne,
          ),
    ])
    none.hidden = rows.length > 0
    setWords(none, [
      this.#word(
        isPlaces
          ? 'nothing'
          : isForDrop
            ? 'drop'
            : takes(place.input.accept, { name: 'a.jpg', type: 'image/jpeg' })
              ? 'photos'
              : 'none',
        {},
        isOne,
      ),
    ])
    box.hidden = !rows.length && !place.input.isConnected && !isPlaces
    box.classList.toggle('empty', !rows.length)
    box.classList.toggle('still', !place.input.isConnected)
    setWords(what, [{ theirs: wordsOf(place.label, 'small, input, ul') }])
    error.hidden = !this.#missing.has(place) || rows.length > 0
    setWords(error, error.hidden ? [] : [this.#word('missing')])
    list.hidden = !rows.length
    const lines = childrenFor(
      list,
      rows,
      ({ id }) => id,
      (key) => this.#makeLine(list, key),
      (each, row) => this.#drawLine(each, row),
    )
    // A closed list hides no problem. The line of that file is outside it then, so there is one line and one Remove for each file.
    const isOut = (_: Line, at: number) => isLine && !more.open && isInSight(rows[at]!)
    arrange(trouble, lines.filter(isOut))
    arrange(
      list,
      lines.filter((each, at) => !isOut(each, at)),
    )
    trouble.hidden = !lines.some(isOut)
    if (isLine) this.#drawSentence(parts, rows)
    for (const child of [...box.children]) if (!order.includes(child as HTMLElement)) child.remove()
  }

  /** The layout "line": what a person reads while the list is closed. */
  #drawSentence({ count, now, bars, more, files }: Parts, rows: Row[]): void {
    const all = rows.length
    const stored = storedOf(rows)
    const isDone = stored === all
    const total = totalOf(rows)
    const sending = rows.find(({ state }) => state === 'sending')
    count.className = isDone ? 'done' : ''
    setWords(
      count,
      !all
        ? []
        : [
            isDone
              ? this.#word('allStored', { count: all }, all === 1)
              : this.#word('progress', { stored, count: all }),
          ],
    )
    setWords(
      now,
      !all
        ? [this.#word('none')]
        : isDone
          ? [total ? `, ${total}` : '']
          : sending
            ? [' ', ...this.#sendingWords(sending)]
            : rows.some(({ state }) => state === 'failed')
              ? [' ', this.#word('stopped')]
              : [],
    )
    bars.hidden = isDone
    drawEach(
      bars,
      rows,
      ({ id }) => id,
      () => Object.assign(make('progress'), { max: 100 }),
      (bar, { state, percent }) => {
        bar.value = state === 'stored' ? 100 : state === 'sending' ? percent : 0
        bar.className = isWrong(state) ? 'not' : ''
      },
    )
    more.hidden = !all
    setWords(files, [this.#word('files', { count: all }, all === 1)])
  }

  /** The name of a file is not our word, and has a direction of its own. */
  #sendingWords({ name, percent }: Row): Words {
    const word = this.#word('sendingFile', { percent })
    const isOurWord = typeof word === 'string'
    return (isOurWord ? word : word.theirs)
      .split(/(\{name\})/)
      .map((part) => (part === '{name}' ? { theirs: name } : isOurWord ? part : { theirs: part }))
  }

  /** The server has as many files as it takes. With a limit of one, a new file replaces the old one. */
  #isFull(place: Place): boolean {
    const stored = this.#rows.filter((row) => row.place === place && row.state === 'stored')
    return (
      (this.#isPlaces && this.#areAllFull) ||
      (stored.length >= place.max && (place.max > 1 || stored.every(({ canRemove }) => !canRemove)))
    )
  }

  get #areAllFull(): boolean {
    return storedOf(this.#rows) >= this.#limit('max-files')
  }

  #makeLine(list: HTMLUListElement, key: string): Line {
    const act = (what: (row: Row) => void) => (event: Event) => {
      ;(event.currentTarget as HTMLElement).focus() // Safari does not do that for a press, and the focus must know where it was
      const row = this.#rows.find((each) => each.id === key)
      if (row) what(row)
    }
    const again = makeNamed(
      'text again',
      act((row) => this.#tryAgain(row)),
    )
    const remove = makeNamed(
      'text remove',
      act((row) => void this.#remove(row)),
    )
    const line = make('li', '', 'file') as Line
    line.tabIndex = -1 // for the focus, when its button is gone
    const [paper, name, state, size, acts, bar] = [
      make('div', 'paper'),
      make('span', 'name'),
      make('span', 'state'),
      make('span', 'size'),
      make('span', 'acts'),
      make('progress', '', 'bar'),
    ]
    const [fill, end] = [make('i'), make('b')]
    paper.ariaHidden = 'true'
    paper.append(fill, end)
    bar.max = 100
    const [words, why, note, file] = [make('b'), make('span'), make('span', 'note'), make('bdi')]
    state.id = `state-${++lines}`
    state.append(words, ' ', why, ' ', note)
    name.append(file)
    acts.append(again.button, remove.button)
    line.append(paper, name, ' ', state, ' ', size, ' ', acts, bar)
    line.parts = { name: file, state: words, why, note, size, again, remove, bar, end, fill }
    list.append(line) // words look at the page for their language
    this.#lines.set(key, line)
    return line
  }

  #drawLine(line: Line, row: Row): void {
    const { name, state, why, note, size, again, remove, bar, end, fill } = line.parts
    const isBad = isWrong(row.state)
    line.dataset.state = row.state
    line.className = isBad ? 'bad' : ''
    setText(name, row.name)
    setWords(state, this.#state(row))
    setWords(why, this.#why(row))
    setWords(note, row.note ? [this.#word(row.note)] : [])
    setText(size, isBad ? '' : row.size)
    // During a new try the button stays, so that a second press does not reach Remove.
    again.button.hidden =
      isReplaced(row, this.#rows) || !(row.state === 'failed' || (row.retried && row.state !== 'stored' && !isBad))
    allow(again.button, row.state === 'failed' && !row.leaving && this.#counted.includes(row))
    remove.button.hidden = !row.canRemove
    allow(remove.button, !row.leaving)
    for (const [{ button, words, file }, what] of [
      [again, 'again'],
      [remove, 'remove'],
    ] as const) {
      setWords(words, [this.#word(what)])
      setText(file, row.name)
      if (isBad || row.note) button.setAttribute('aria-describedby', state.parentElement!.id)
      else button.removeAttribute('aria-describedby')
    }
    bar.hidden = row.state !== 'sending'
    bar.value = row.percent
    bar.ariaLabel = row.name
    setText(end, endOf(row.name))
    fill.style.blockSize = `${bar.hidden ? 0 : row.percent}%`
  }

  /** One line for the whole element. */
  #drawSummary(): void {
    const stored = storedOf(this.#rows)
    const takesFiles = this.#places.some(({ input }) => input.isConnected)
    const [first] = this.#places
    const isFull =
      (this.#isPlaces ? this.#areAllFull : this.#isFull(first!) && first!.max > 1) &&
      this.#rows.some(({ canRemove }) => canRemove)
    const words: (string | Theirs)[] =
      !takesFiles || (this.#missing.size && !this.#rows.length)
        ? []
        : !this.#rows.length
          ? this.#layout === 'list'
            ? [this.#word('none')]
            : []
          : this.#now
            ? [this.#word('keepOpen')]
            : isFull
              ? [this.#word('full', { count: stored, max: this.#isPlaces ? this.#limit('max-files') : first!.max })]
              : []
    if (this.#isMissed) words.unshift(this.#word('missed'), ' ')
    this.#summary.classList.toggle('full', this.#isMissed || (isFull && !this.#now))
    this.#summary.hidden = !plain(words)
    setWords(this.#summary, words)
  }
}
