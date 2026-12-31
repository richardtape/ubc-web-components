// The form posts the recording as a chosen file: it fills the input of the page, holds the form while a person records, and asks before the page closes.
import { setProblem } from '../answer.ts'
import type { Recording } from '../microphone.ts'
import type { Form, Parts } from './parts.ts'

class FormOfRecord implements Form {
  #record: HTMLElement
  #parts: Parts
  #input: HTMLInputElement | null = null
  /** The last input that got the recording. A page can write its HTML again. */
  #filled: HTMLInputElement | null = null
  #length = Object.assign(document.createElement('input'), { type: 'hidden' })
  #take: Recording | undefined
  /** An input that has no `required` while it records. */
  #freed: HTMLInputElement | undefined
  /** A form waits for the end of the recording. A second press on its button must not send it twice. */
  #isHeld = false
  /** The last form that went from here. */
  #sent: Event | undefined
  #error: HTMLElement | undefined

  constructor(record: HTMLElement, parts: Parts) {
    this.#record = record
    this.#parts = parts
  }

  get input(): HTMLInputElement | null {
    return this.#input
  }
  get take(): Recording | undefined {
    return this.#take
  }
  get chosen(): File | undefined {
    return this.#take ? undefined : this.#input?.files![0]
  }
  get isOff(): boolean {
    return Boolean(this.#input && this.#parts.taking.problem && !this.#take)
  }
  get error(): HTMLElement | undefined {
    return this.#error
  }

  // ---- The check of the browser ----

  find(): HTMLInputElement | null {
    return (this.#input = this.#record.querySelector('input[type="file"]'))
  }

  check(): void {
    const { host, taking, note } = this.#parts
    const input = this.find()
    if (!input) return
    // The browser would hold a form that is sent while it records, because the field is empty until the end.
    if (taking.isOn && input.required) {
      this.#freed = input
      input.required = false
    } else if (!taking.isOn && this.#freed) {
      this.#freed.required = true
      this.#freed = undefined
    }
    const isMissing = (host.isRequired || input.required) && !taking.isOn && !input.files!.length
    const word = note.word(this.#missing)
    const words = typeof word === 'string' ? word : word.theirs
    setProblem(input, isMissing ? words : '')
  }

  /** The name of the words for an empty form. */
  get #missing(): 'missing' | 'missingFile' {
    return this.isOff ? 'missingFile' : 'missing'
  }

  afterRefresh(): void {
    const { host, note, draw } = this.#parts
    // UbcAnswer takes the message for our English.
    if (note.words[this.#missing] !== undefined) this.#error?.removeAttribute('lang')
    if (this.#input && this.chosen !== draw.shownFile) host.changed() // a script can change it with no event
  }

  place(error: HTMLElement): void {
    this.#error = error
    this.#record.append(error)
  }

  // ---- The recording in the input ----

  use(take?: Recording): void {
    this.#take = take
    this.#fill()
    this.#parts.host.refresh()
    this.#parts.host.changed()
  }

  fillNew(): void {
    if (this.#take && this.#input !== this.#filled) this.#fill()
  }

  /** The form posts the recording as a chosen file. */
  #fill(): void {
    const input = (this.#filled = this.#input)
    const take = this.#take
    this.#length.remove()
    if (!input) return
    const data = new DataTransfer()
    if (take) data.items.add(take.file)
    input.files = data.files
    if (!take) return
    this.#length.name = `${input.name}-seconds`
    this.#length.value = String(Math.round(take.seconds * 10) / 10)
    input.after(this.#length)
  }

  // ---- The form goes ----

  onSubmit(event: Event): void {
    const { sound, taking } = this.#parts
    const form = this.#input?.form
    const { submitter } = event as SubmitEvent
    if (
      !form ||
      event.target !== form ||
      ((submitter as HTMLButtonElement | null)?.formMethod || form.method) === 'dialog'
    )
      return
    if (!taking.isOn) {
      sound.halt()
      this.#sent = event
      return
    }
    event.preventDefault()
    event.stopImmediatePropagation()
    if (this.#isHeld) return
    this.#isHeld = true
    void this.#sendAfter(form, submitter)
  }

  /** Sends the form when the recording is in it. It rejects only when the app took the button out of the form. The console says so, and the next press sends. */
  async #sendAfter(form: HTMLFormElement, submitter: HTMLElement | null): Promise<void> {
    const isKept = await this.#parts.taking.finish()
    this.#isHeld = false
    if (isKept || form.noValidate) form.requestSubmit(submitter) // with no checks, such as when the time is up, the other answers go too
  }

  /** The page opens, or comes back after its form went. "Nothing is sent yet" and "Not sent yet" can be false now. */
  onReturn({ persisted }: PageTransitionEvent): void {
    const { host, note, draw } = this.#parts
    draw.putBack(this.chosen)
    if (persisted) note.say([])
    host.changed()
  }

  /** The browser asks if the person wants to leave. */
  onLeave(event: BeforeUnloadEvent): void {
    const isGoing = this.#sent && !this.#sent.defaultPrevented
    this.#sent = undefined // when the page is still here after this, the form was refused
    if (!this.#parts.taking.isOn && (isGoing || !this.#take)) return
    event.preventDefault()
    event.returnValue = true // older browsers
  }
}

/** Makes the part of one ubc-record that fills and sends the form. */
export const makeForm = (record: HTMLElement, parts: Parts): Form => new FormOfRecord(record, parts)
