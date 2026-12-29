import { UbcElement, type Setting } from '../base.ts'
import { cleanPhoto } from '../clean-photo.ts'
import { isOurs, makeId, removeFile, sendFile } from '../send-file.ts'
import type { Desk, Host } from '../upload/desk.ts'
import { makeDrawing } from '../upload/draw.ts'
import { makeForm } from '../upload/form.ts'
import { makeList } from '../upload/list.ts'
import { everyLook, line, list, places, sheets } from '../upload/looks.ts'
import { chosenIn, droppedIn, makePage } from '../upload/places.ts'
import { fieldsOf } from '../upload/post.ts'
import { makeSending } from '../upload/sending.ts'
import { makeVoices } from '../upload/voice.ts'
import { makeSentences, readWords, type UploadWords } from '../upload/words.ts'

/** The parts of each upload that is defined. Two uploads in one form find each other here. */
const desks = new WeakMap<Element, Desk>()

/** What has the focus, also inside an element. */
function focused(): Element | null {
  let at = document.activeElement
  while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement
  return at === document.body ? null : at
}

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
  /** The parts. src/upload/desk.ts says what each one owns. */
  #desk = this.#makeDesk()
  #root: Node | undefined
  // The same function each time, so that it can be taken away again.
  #onSubmit = (event: Event) => this.#desk.form.onSubmit(event as SubmitEvent)
  #onFormData = (event: Event) => this.#desk.form.onFormData(event as FormDataEvent)
  #onReset = (event: Event) => this.#desk.form.onReset(event)
  #onOnline = () => this.#desk.sending.online()
  #onReturn = (event: Event) => this.#desk.form.onReturn(event as PageTransitionEvent)
  /** The browser asks if the person wants to leave. Each upload has its own, so one never takes the question of another away. */
  #askFirst = (event: BeforeUnloadEvent) => {
    event.preventDefault()
    event.returnValue = true // older browsers
  }

  constructor() {
    super()
    const { page, draw, voice } = this.#desk
    desks.set(this, this.#desk)
    this.shadowRoot.append(...draw.parts, ...voice.regions)
    this.#hearFiles()
    new MutationObserver(() => {
      page.keepFromEnter()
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
    this.#desk.page.keepFromEnter()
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

  /** The files that are chosen and not stored. A refused file is not in it. */
  get files(): readonly File[] {
    return this.#desk.list.waiting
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
    const { page, form, sending } = this.#desk
    page.limit('max-mb') // it warns before a person chooses a file
    this.#refresh() // it finds the form
    form.checkSettings()
    sending.resume() // a limit is higher, or a fieldset is enabled again
  }

  /** Reads the page, then draws. It does so at once, because the focus must have a place to go. */
  #refresh(): void {
    const { page, list, draw } = this.#desk
    page.read()
    list.read()
    page.fill(list.rows)
    draw.draw()
  }

  #makeDesk(): Desk {
    const page = makePage(this, (text) => this.warn(text))
    const sentences = makeSentences({
      own: () => this.#words,
      maxMb: () => page.limit('max-mb'),
      isPlaces: () => page.layout === 'places',
    })
    const server = { send: sendFile, remove: removeFile, clean: cleanPhoto, isOurs, newId: makeId, fields: fieldsOf }
    // Each part reads another part only when it works, and all of them are here by then.
    const desk = { host: this.#makeHost(), server, page, sentences } as Desk
    desk.voice = makeVoices({ sentences, rows: () => desk.list.rows, isConnected: () => this.isConnected })
    desk.list = makeList(desk)
    desk.sending = makeSending(desk)
    desk.form = makeForm(desk)
    desk.draw = makeDrawing(this, this.shadowRoot, desk)
    return desk
  }

  /** What the parts need of the element and of the browser. Both events of the element go from here. */
  #makeHost(): Host {
    const self = this
    return {
      get isConnected() {
        return self.isConnected
      },
      get isDisabled() {
        return self.matches(':disabled')
      },
      get address() {
        return document.URL
      },
      setting: (name) => this.getAttribute(name),
      isOn: (name) => this.isOn(name),
      warn: (text) => this.warn(text),
      changed: () => this.changed(),
      refresh: () => this.#refresh(),
      tellFiles: () => void this.send('ubc-files', { files: [...this.files] }),
      tellStored: (stored) => this.send('ubc-uploaded', { stored }),
      all: () =>
        [...(this.getRootNode() as ParentNode).querySelectorAll(UbcUpload.tag)].flatMap(
          (each) => desks.get(each) ?? [],
        ),
      focused,
      askBeforeLeaving: (isOn) => {
        if (isOn) addEventListener('beforeunload', this.#askFirst)
        else removeEventListener('beforeunload', this.#askFirst)
      },
      open(next) {
        if (next) location.assign(new URL(next, document.baseURI))
        else location.replace(document.URL.split('#')[0]!) // a reload could post a form again
      },
    }
  }

  /** A person chooses files in an input, or drops them on a place. */
  #hearFiles(): void {
    const { page, list, draw } = this.#desk
    this.addEventListener(
      'change',
      (event) => {
        // before the listeners of the app, so they see all files in the input
        const place = page.places.find(({ input }) => input === event.target)
        if (place) list.add(place, chosenIn(place.input))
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
      const place = draw.placeAt(event)
      draw.showOver(place && !list.isFull(place) ? place : undefined)
    })
    this.addEventListener('dragleave', ({ relatedTarget }) => {
      if (!this.contains(relatedTarget as Node | null)) draw.showOver()
    })
    this.addEventListener('drop', (event) => {
      if (!holdsFiles(event)) return
      draw.showOver()
      const place = draw.placeAt(event)
      if (place) list.add(place, droppedIn(event))
      else list.miss()
    })
  }

  #listen(how: 'addEventListener' | 'removeEventListener'): void {
    const first = this.#root === document ? window : this.#root // first in line, so no script can hide the event from us
    first?.[how]('submit', this.#onSubmit, true)
    first?.[how]('formdata', this.#onFormData, true)
    first?.[how]('reset', this.#onReset, true)
    window[how]('online', this.#onOnline)
    window[how]('pageshow', this.#onReturn)
  }

  /** The element is out of the page. Its files stay, and wait for a new press. */
  #leave(): void {
    const { sending, form, voice } = this.#desk
    sending.leave()
    form.leave()
    voice.stop()
  }
}
