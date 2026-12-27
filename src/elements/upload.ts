import { UbcElement, type Setting } from '../base.ts'
import { cleanPhoto } from '../clean-photo.ts'
import { isOurs, makeId, removeFile, sendFile } from '../send-file.ts'
import { changePost, pressOf, runAll, submitAgain, type Press } from '../upload/post.ts'
import { chosenIn, droppedIn, fileInput, makePage } from '../upload/places.ts'
import { makeDrawing } from '../upload/draw.ts'
import { makeVoices } from '../upload/voice.ts'
import { everyLook, line, list, places, sheets } from '../upload/looks.ts'
import {
  canLeave,
  isSame,
  isAllStored,
  isKept,
  isWrong,
  limitRows,
  megabyte,
  nextStep,
  settle,
  sizeOf,
  storedOf,
  takes,
  waits,
  type Answer,
  type Chosen,
  type Place,
  type Row,
} from '../upload/rows.ts'
import { makeSentences, readWords, type UploadWords } from '../upload/words.ts'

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
  #page = makePage(this, (text) => this.warn(text))
  #sentences = makeSentences({
    own: () => this.#words,
    maxMb: () => this.#page.limit('max-mb'),
    isPlaces: () => this.#isPlaces,
  })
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

  #voice = makeVoices({
    sentences: this.#sentences,
    rows: () => this.#rows,
    isConnected: () => this.isConnected,
  })
  #drawing = makeDrawing(this, this.shadowRoot, this.#forDrawing())
  #root: Node | undefined

  constructor() {
    super()
    this.shadowRoot.append(...this.#drawing.parts, ...this.#voice.regions)
    this.addEventListener(
      'change',
      (event) => {
        // before the listeners of the app, so they see all files in the input
        const place = this.#page.places.find(({ input }) => input === event.target)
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
      const place = this.#drawing.placeAt(event)
      this.#drawing.showOver(place && !this.#isFull(place) ? place : undefined)
    })
    this.addEventListener('dragleave', ({ relatedTarget }) => {
      if (!this.contains(relatedTarget as Node | null)) this.#drawing.showOver()
    })
    this.addEventListener('drop', (event) => {
      if (!holdsFiles(event)) return
      this.#drawing.showOver()
      const place = this.#drawing.placeAt(event)
      if (!place) {
        if (!this.#page.open.length) return
        this.#isMissed = true
        this.#voice.missed()
        return this.#drawing.drawSummary()
      }
      this.#add(place, droppedIn(event))
    })
    new MutationObserver(() => {
      this.#page.keepFromEnter()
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
    this.#page.keepFromEnter()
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

  /** The element is out of the page. Its files stay, and wait for a new press. The same id goes with each, so there is no second copy. */
  #leave(): void {
    this.#now?.stop.abort()
    for (const row of this.#rows) {
      row.asked = row.retried = false
      if (row.state === 'sending') Object.assign(row, { state: 'ready', percent: 0 })
    }
    if (this.#mine?.owner === this) this.#mine.isOn = false // it is out of its form now, and the form must not go by itself later
    this.#press.isOn = this.#mayTryAlone = this.#isHeld = this.#isBack = false
    this.#voice.stop()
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
    this.#words = readWords(words, (text) => this.warn(text))
    this.changed()
  }

  protected render(): void {
    this.#page.limit('max-mb') // it warns before a person chooses a file
    this.#refresh() // it finds the form
    const to = this.#address
    if (this.#page.form || (this.hasAttribute('to') && this.isOn('at-once'))) {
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

  // ---- What the page says: places, limits and stored files ----

  /** Where the files go. A form with no `action` posts to its own page. `form.action` can be a field with that name. */
  get #address(): string {
    return (
      this.getAttribute('to') ??
      ((this.#press.isPart && this.#to) || this.#page.form?.getAttribute('action') || document.URL)
    )
  }

  /** Reads the places and the app's list. A file in that list is stored, whatever we thought of it. */
  #read(): void {
    const before = this.#page.places
    this.#page.read()
    const lines = this.#page.stored()
    const seen = new Set(lines.map(({ id }) => id))
    const inList = lines
      .filter(({ id }) => !this.#removed.has(id))
      .map((line) => {
        const row = this.#rows.find((each) => each.id === line.id) ?? this.#makeRow(line.place, line.id)
        return Object.assign(row, line, {
          state: 'stored',
          note: row.note === 'mayStay' ? '' : row.note,
          why: '',
          said: undefined,
          file: undefined,
        })
      })
    // A removed file that comes back in the list later is there again.
    for (const id of this.#removed) if (this.#listed.has(id) && !seen.has(id)) this.#removed.delete(id)
    const others = this.#rows.filter(
      (row) => !seen.has(row.id) && !this.#listed.has(row.id) && this.#page.places.includes(row.place),
    )
    this.#away.push(...this.#rows.filter((row) => row.tried && row.file && !this.#page.places.includes(row.place)))
    this.#rows = [...inList, ...others]
    this.#listed = seen
    if (this.#now && !this.#rows.includes(this.#now.row)) this.#now.stop.abort() // its place is gone

    // A person can choose files before the script is there.
    for (const place of this.#page.places) {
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
    limitRows(this.#page.places, this.#rows, this.#page.limit('max-files'))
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
    this.#drawing.keepInSight()
    // The person goes on with the list, so the page waits for a new press.
    if (!this.#isSending) this.#press.isOn = false
    this.#voice.added(fresh)
    this.#tell()
    if (fresh.find(({ state }) => state === 'ready')?.asked) this.#start()
  }

  /** Whether files are sent, here or for a press of the form. A new file goes with them. */
  get #isSending(): boolean {
    return (this.#press.isOn ? this.#group : [this]).some((each) => Boolean(each.#run))
  }

  /** Sends files that wait for no press. */
  #start(): void {
    if (!this.#counted.some((row) => row.state === 'ready' && row.asked)) return
    this.#isHeld = false
    this.#mayTryAlone = true
    void this.#goOn()
  }

  #take(place: Place, chosen: Chosen[]): Row[] {
    const asked = this.#isSending || (this.isOn('at-once') && (this.hasAttribute('to') || this.#page.form !== null))
    const fresh = chosen.map(({ name, file, isFolder }): Row => {
      const why =
        isFolder || !file
          ? 'folder'
          : !file.size
            ? 'empty'
            : file.size > this.#page.limit('max-mb') * megabyte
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
      this.#voice.kept(row)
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

  /** Tells the app that the list is another one. */
  #tell(): void {
    this.send('ubc-files', { files: [...this.files] })
  }

  // ---- Sending ----

  /** What goes with each file: the other fields. A larger form gives only its hidden ones, such as a security token. */
  #fields(button?: Press['button']): [string, string][] {
    const form = this.#page.form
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
    this.#drawing.draw() // while another file is on its way, nothing else draws, and the press would seem to do nothing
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
      this.#voice.rest()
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
    if (didSend && isDone && rows.length) this.#voice.allStored(rows.length)
    return isDone
  }

  #sayStart(): void {
    const count = this.#rows.filter((row) => row.state === 'ready' && row.asked && waits(row, this.#rows)).length
    this.#voice.started(count)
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
    this.#drawing.draw()
    const sent = await this.#post(row, row.file!, stop.signal).finally(() => {
      this.#now = undefined
      this.#drawing.draw() // when the person removed the file, nothing else draws until the server answers
      end()
    })
    if (!this.isConnected) return false
    if (!this.#rows.includes(row)) return true // the person removed it
    // The app's list can have the file before its answer comes. The answer changes nothing then.
    const isStored = sent.ok || row.state === 'stored'
    if (!isStored && row.state !== 'sending') return true // it was stopped, and its state says why
    const goesOn = settle(row, isStored ? { ok: true } : sent, wasTried)
    if (!isStored && !row.leaving) this.#voice.failed(row)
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
      this.#drawing.draw()
    }
    if (file.size > this.#page.limit('max-mb') * megabyte) return { ok: false, why: 'tooLarge' } // a photo that is saved again can be larger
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
        this.#drawing.draw()
        this.#voice.progress(row)
      },
    })
  }

  /** The browser asks if the person wants to leave. */
  #askFirst = (event: BeforeUnloadEvent) => {
    event.preventDefault()
    event.returnValue = true // older browsers
  }

  // ---- The form ----

  get #press(): Press {
    return pressOf(this.#page.form ?? this)
  }

  /** All uploads in the form, in the order of the page. One press is for all of them. */
  get #group(): UbcUpload[] {
    const form = this.#page.form
    if (!form || !this.isConnected) return [this]
    return [...(this.getRootNode() as ParentNode).querySelectorAll<UbcUpload>(UbcUpload.tag)].filter(
      (each) => #rows in each && each.#page.form === form,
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
    const form = this.#page.form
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
      : all.some((each) => each.#page.open.length)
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
    if (event.target !== this.#page.form || !this.#isPart) return
    const rows = this.#counted.filter(({ state, leaving }) => state === 'stored' && !leaving)
    if (this.#press.last) for (const row of rows) row.gone = true // without a submit, an app only saves a draft
    changePost(
      event.formData,
      this.#page.places.map(({ input }) => input),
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
    if (event.target !== this.#page.form) return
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
    const open = this.#group.flatMap((each) => each.#page.open)
    const missing = open.filter((place) => this.#page.isRequired(place) && !rows.some((row) => row.place === place))
    return missing.length || rows.length || this.#isPart ? missing : open.slice(0, 1)
  }

  /** Says at each place that needs a file that there is none, and takes these words away where they are no longer true. */
  #showMissing(movesFocus: boolean): boolean {
    const missing = this.#findMissing()
    let choose: HTMLElement | undefined
    for (const each of this.#group) {
      each.#missing = new Set(missing.filter((place) => each.#page.places.includes(place)))
      each.#refresh() // one that is new in the page has not read its places yet
      choose ??= each.#drawing.chooseOf(missing[0]!)
    }
    if (!missing.length) return false
    this.#press.isOn = false
    const hadFocus = this.#focused === choose
    if (movesFocus) choose!.focus()
    // A button that has the focus already is not read again. One that is hidden, because there is no room, cannot have it.
    if (hadFocus || this.#focused !== choose) this.#voice.missing()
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
    this.#drawing.draw() // as in #sendAll
    this.#sayStart() // it can wait for a long time
    this.#press.from = this.#focused
    void this.#goOn()
    this.#drawing.keepInSight() // the line is not as high while its file is sent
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
    const form = this.#page.form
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
      each.#page.places.flatMap((place) => each.#counted.filter((row) => row.place === place)),
    )
    const row = rows.find((each) => isWrong(each.state) || isKept(each)) ?? rows.find((each) => each.state !== 'stored')
    if (!row) return
    this.#group.find((one) => one.#rows.includes(row))!.#drawing.focusOn(row)
  }

  // ---- Drawing ----

  get #isPlaces(): boolean {
    return this.#page.layout === 'places'
  }

  /** Reads the page, then draws. It does so at once, because the focus must have a place to go. */
  #refresh(): void {
    this.#read()
    this.#page.fill(this.#rows)
    this.#drawing.draw()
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
    return storedOf(this.#rows) >= this.#page.limit('max-files')
  }

  /** What the drawing shows, and what a press does, while the list, the sending and the form are still here. */
  #forDrawing(): Parameters<typeof makeDrawing>[2] {
    const self = this
    return {
      page: this.#page,
      sentences: this.#sentences,
      list: {
        get rows() {
          return self.#rows
        },
        get counted() {
          return self.#counted
        },
        get isMissed() {
          return self.#isMissed
        },
        get areAllFull() {
          return self.#areAllFull
        },
        isFull: (place) => this.#isFull(place),
      },
      sending: {
        get isPosting() {
          return Boolean(self.#now)
        },
        remove: (row) => this.#remove(row),
        tryAgain: (row) => this.#tryAgain(row),
      },
      form: {
        get missing() {
          return self.#missing
        },
        focusMoved: (from, to) => {
          if (this.#press.from === from) this.#press.from = to
        },
      },
    }
  }
}
