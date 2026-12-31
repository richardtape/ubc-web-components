import { UbcAnswer } from '../answer.ts'
import type { Setting } from '../base.ts'
import type { Recording } from '../microphone.ts'
import { makeDrawing } from '../record/draw.ts'
import { makeForm } from '../record/form.ts'
import { makeLayout } from '../record/layout.ts'
import { recordStyles } from '../record/looks.ts'
import { makeNote } from '../record/note.ts'
import type { Host, Parts } from '../record/parts.ts'
import { makeSound } from '../record/sound.ts'
import { standIn } from '../record/stand-in.ts'
import { makeTaking } from '../record/taking.ts'
import { ownWords, type RecordWords } from '../record/words.ts'

/**
 * A spoken answer. A student records, listens, records again, and sends it with your form.
 *
 * Put a label and an `<input type="file" accept="audio/*">` inside. The recording goes into that input, so the form posts it
 * as a chosen file. It also posts its length in seconds, in `<name>-seconds`. When the browser cannot record, a button to choose
 * a file shows in its place.
 *
 * The page needs HTTPS, and must not refuse `microphone` in `Permissions-Policy`. A frame needs `allow="microphone"`.
 *
 * A script that sends the form itself calls `form.reset()` when its server has the answer. Until then, the page asks before it closes.
 *
 * **After it is sent**, write `<audio controls>` in place of the input. For the words of the recording, add `<div data-heard lang="fr">`
 * as a child of the element. Put a word that the computer was not sure of in `<mark data-unsure>`.
 * @element ubc-record
 * @attr {"line" | "button" | "takes"} layout - `line` is one line of a form. It is the default.
 * `button` is one large button, for a page with one task.
 * `takes` keeps several recordings, and the student chooses which one to send.
 * @attr {number} max-seconds - It stops there, and keeps what it has. The default is 300.
 * @attr {number} max-takes - The most recordings that `takes` keeps at one time. The default is 5.
 * @attr {boolean} required - The form needs a recording.
 * @fires {CustomEvent<{ file: File, seconds: number }>} ubc-recorded - There is a new recording. With `takes`, the form can have another one: read the file from the form.
 * @slot - The label and its input. After it is sent, the audio and the words.
 * @slot error - Do not use it. The element puts the error of the form here itself.
 * @slot file - Do not use it. The element puts the error of the form here itself, when a person chooses a file.
 * @slot wrong - Do not use it. The element puts the error of the form here itself, when there is a recording.
 * @slot heard - Do not use it. The element puts your `data-heard` here itself.
 */
export class UbcRecord extends UbcAnswer {
  static tag = 'ubc-record'
  static formAssociated = true // only so that it hears of a fieldset around it
  static observedAttributes = ['layout', 'max-seconds', 'max-takes', 'required']
  static switches = ['required']
  // The settings, as properties. `define` makes them from the attributes.
  declare layout: Setting
  declare maxSeconds: Setting<number>
  declare maxTakes: Setting<number>
  declare required: boolean | null | undefined
  static styles = recordStyles

  /** The parts. src/record/parts.ts says what each one owns. */
  #parts = this.#makeParts()
  #root: Node | undefined

  constructor() {
    super()
    const { sound, draw } = this.#parts
    this.shadowRoot.append(draw.all)
    standIn(this, this.#parts)
    this.addEventListener('play', () => sound.takeOver(), true) // the player of the app
  }

  connectedCallback(): void {
    super.connectedCallback()
    this.#root = this.getRootNode()
    this.#root.addEventListener('submit', this.#onSubmit, true)
    addEventListener('beforeunload', this.#onLeave)
    addEventListener('pageshow', this.#onReturn)
  }

  /** A fieldset around it is disabled, or enabled again. */
  formDisabledCallback(): void {
    this.changed()
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback()
    this.#parts.sound.halt()
    this.#root?.removeEventListener('submit', this.#onSubmit, true)
    removeEventListener('beforeunload', this.#onLeave)
    removeEventListener('pageshow', this.#onReturn)
  }

  // Each listener is one function for the whole life of the element, so the page has it once, and it can go again.
  #onSubmit = (event: Event): void => this.#parts.form.onSubmit(event)
  #onLeave = (event: BeforeUnloadEvent): void => this.#parts.form.onLeave(event)
  #onReturn = (event: PageTransitionEvent): void => this.#parts.form.onReturn(event)

  /** The app's own words, by name. Without a name, the English words stay. */
  get words(): RecordWords {
    return this.#parts.note.words
  }
  set words(words: RecordWords | null | undefined) {
    this.#parts.note.words = ownWords(words, (text) => this.warn(text))
    this.changed()
  }

  // ---- What UbcAnswer asks ----

  protected controls(): HTMLInputElement[] {
    const input = this.#parts.form.find()
    return input ? [input] : []
  }

  protected check(): void {
    this.#parts.form.check()
  }

  protected override refresh(): void {
    super.refresh()
    this.#parts.form.afterRefresh()
  }

  protected place(error: HTMLElement): void {
    this.#parts.form.place(error)
  }

  protected override wasReset(): void {
    const { sound, taking, form, note, layout } = this.#parts
    taking.drop()
    sound.hush()
    layout.forget() // a layout that keeps more than one recording begins again
    form.use()
    note.say([])
  }

  protected render(): void {
    this.refresh()
    this.#parts.draw.draw()
  }

  // ---- The parts ----

  #makeParts(): Parts {
    // Each part reads another part only when it works, and all of them are here by then. Only `draw` needs `note` and `layout` at once.
    const parts = { host: this.#makeHost() } as Parts
    parts.sound = makeSound(this, parts)
    parts.taking = makeTaking(this, parts)
    parts.form = makeForm(this, parts)
    parts.note = makeNote(parts)
    parts.layout = makeLayout(this, parts)
    parts.draw = makeDrawing(this, parts)
    return parts
  }

  /** What the parts need of the element. The event of the element goes from here. */
  #makeHost(): Host {
    const self = this
    return {
      get max() {
        return self.#number('max-seconds', 300)
      },
      get most() {
        return self.#number('max-takes', 5)
      },
      get isRequired() {
        return self.isOn('required')
      },
      warn: (text) => this.warn(text),
      changed: () => this.changed(),
      refresh: () => this.refresh(),
      tellRecorded: (take) => void this.send<Recording>('ubc-recorded', { ...take }),
      bringIntoView: () => this.bringIntoView(this),
    }
  }

  #number(setting: string, standard: number): number {
    const text = this.getAttribute(setting) ?? standard
    if (Number(text) >= 1) return Number(text)
    this.warn(`has ${setting}="${text}". Write a number, 1 or more.`)
    return standard
  }
}
