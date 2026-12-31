// What is in the shadow root of ubc-record: it brings each part up to date, and decides which part shows.
import { filePart, make } from './file.ts'
import { makeHeard } from './heard.ts'
import type { Drawing, Parts } from './parts.ts'

class DrawingOfRecord implements Drawing {
  #parts: Parts
  #limit = make('span', 'muted limit')
  #again = make('button')
  #file: ReturnType<typeof filePart>
  #heard: ReturnType<typeof makeHeard>
  readonly all: HTMLElement

  /** It puts the parts of `note` and `layout` in the page, so make those first. */
  constructor(record: HTMLElement, parts: Parts) {
    const { note, layout } = parts
    this.#parts = parts
    this.#file = filePart(note.write, (stop) => parts.sound.claim(stop))
    this.#heard = makeHeard(record, note)
    this.all = make(
      'div',
      '',
      make('slot'),
      this.#limit,
      layout.face,
      note.part,
      Object.assign(make('slot'), { name: 'wrong' }),
      this.#again,
      this.#file.all,
      this.#heard.part,
    )
    this.#again.type = 'button'
    this.#again.onclick = () => parts.taking.press(false)
  }

  get hasFile(): boolean {
    return !this.#file.all.hidden
  }
  get button(): HTMLButtonElement {
    return this.hasFile ? this.#file.choose : this.#parts.layout.main
  }
  get shownFile(): File | undefined {
    return this.#file.file
  }

  putBack(file: File | undefined): void {
    this.#file.putBack(file)
  }

  draw(): void {
    const { form, taking, layout, note } = this.#parts
    form.fillNew()
    const { input } = form
    const root = this.all.getRootNode() as ShadowRoot
    const had = root.activeElement
    const isClosed = !input || input.matches(':disabled')
    if (isClosed) taking.letGo() // nobody could stop it
    if (input) this.#drawField(input, isClosed)
    layout.choose()
    this.#show()
    layout.draw()
    layout.main.disabled = this.#again.disabled = isClosed && !taking.isOn
    this.#write()
    note.draw((form.isOff ? this.#again : layout.main).textContent)
    this.#placeError()
    this.#heard.draw()
    if (had && !root.activeElement?.checkVisibility()) this.#giveFocus()
  }

  /** The input of the page is hidden, and the file field shows it. */
  #drawField(input: HTMLInputElement, isClosed: boolean): void {
    const { host, form, layout } = this.#parts
    input.hidden = true
    this.#file.draw(input, form.chosen, isClosed)
    if (!input.name) host.warn('has an input with no name, so the form does not post it.')
    layout.face.ariaLabelledByElements = [...input.labels!]
  }

  /** Which parts a person sees. */
  #show(): void {
    const { form, layout, note } = this.#parts
    const { input, isOff } = form
    this.all.className = input ? `${layout.name}${isOff ? ' off' : ''}` : ''
    note.part.hidden = !input
    this.#file.all.hidden = !isOff && !form.chosen
    layout.face.hidden = this.#limit.hidden = !input || isOff
  }

  /** The words that change only with a setting, and Try again. */
  #write(): void {
    const { host, taking, form, layout, note } = this.#parts
    note.write(this.#limit, 'limit', host.max)
    layout.write()
    note.write(this.#again, 'retry')
    this.#again.hidden = !form.isOff || taking.problem === 'insecure' || taking.problem === 'cannot'
  }

  /** The error of the form is beside the button that a person needs. */
  #placeError(): void {
    const { form, taking, layout } = this.#parts
    const { error } = form
    if (!error) return
    if (this.hasFile) error.slot = 'file'
    else error.slot = form.take || taking.isOn ? 'wrong' : 'error'
    for (const each of [layout.main, this.#file.choose])
      each.ariaDescribedByElements = error.isConnected ? [error] : null
  }

  /** The part with the focus is hidden now, so the next button gets it. */
  #giveFocus(): void {
    const buttons = [this.#parts.layout.main, this.#again, this.#file.choose]
    buttons.find((each) => each.checkVisibility())?.focus()
  }
}

/** Makes what is in the shadow root of one ubc-record. */
export const makeDrawing = (record: HTMLElement, parts: Parts): Drawing => new DrawingOfRecord(record, parts)
