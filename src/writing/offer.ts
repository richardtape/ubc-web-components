// The offer below the frame: it says that there are other words, and has the buttons that put them back or remove them.
import { describe, makeNote } from '../answer.ts'
import { setText } from '../base.ts'
import { hour, type Copy } from '../draft.ts'
import type { UbcWriting } from '../elements/writing.ts'
import type { Desk, Offer, Offered } from './desk.ts'
import { isSpoken, textareaOf } from './page.ts'

const offers = {
  sent: [
    'You sent words from this box a short time ago. If they did not arrive, put them back with the button after the box.',
    'Put back the words you sent',
    'Remove the words you sent',
  ],
  draft: [
    'This browser has an earlier draft of this answer, which was not sent. Put it back with the button after the box.',
    'Put back the earlier draft',
    'Remove the earlier draft',
  ],
} as const

class OfferOfWriting implements Offer {
  #writing: UbcWriting
  #desk: Pick<Desk, 'host' | 'keep' | 'frame' | 'voice'>
  readonly part = document.createElement('div')
  /** What the buttons say now. */
  #shown: Copy['kind'] | undefined
  #why = document.createElement('p')
  #putBack = document.createElement('button')
  #remove = document.createElement('button')
  #note = makeNote('span')
  #expires: ReturnType<typeof setTimeout> | undefined

  constructor(writing: UbcWriting, desk: Desk) {
    this.#writing = writing
    this.#desk = desk
    this.part.lang = this.#note.lang = 'en'
    this.part.className = 'offer'
    this.part.hidden = this.#note.hidden = true
    this.#putBack.type = this.#remove.type = 'button'
    this.#putBack.addEventListener('click', () => this.#takeOffer())
    this.#remove.addEventListener('click', () => this.#removeOffer())
    this.part.append(this.#why, this.#putBack, this.#remove)
  }

  show(): void {
    const writing = this.#writing
    const wasHidden = !!this.part.hidden
    const copy = wasHidden && isSpoken(writing) ? undefined : this.#desk.keep.offered // beside words that come, the typed ones look like another draft
    // The focus would be nowhere, and a person with a keyboard would start again at the top of the page.
    if (!copy && this.part.contains(writing.shadowRoot.activeElement)) textareaOf(writing)?.focus()
    this.part.hidden = !copy
    this.#shown = copy?.kind
    this.#putBack.disabled = this.#remove.disabled = isSpoken(writing) // or the spoken words come between the ones that it puts back
    clearTimeout(this.#expires)
    if (copy) this.#write(copy, wasHidden)
    else this.#note.remove()
    const textarea = textareaOf(writing)
    if (textarea) describe(textarea, this.#note, copy !== undefined)
  }

  #write(copy: Offered, wasHidden: boolean): void {
    const [why, putBack, remove] = offers[copy.kind]
    for (const part of [this.#why, this.#note]) setText(part, why)
    setText(this.#putBack, putBack)
    setText(this.#remove, remove)
    if (!this.#writing.contains(this.#note)) this.#writing.append(this.#note)
    if (wasHidden) this.#desk.voice.say(() => (this.part.hidden ? '' : this.#why.textContent), 100) // a new live region needs a moment, and the offer can go or change in it
    if (copy.at !== undefined) this.#expires = setTimeout(() => this.show(), copy.at + hour - Date.now())
  }

  /** The words that were in the box become the copy, so the person can change their mind. */
  #takeOffer(): void {
    const { host, keep, frame, voice } = this.#desk
    const copy = keep.offered
    if (!copy || copy.kind !== this.#shown) return this.show() // the offer changed, and the buttons still said the old one
    if (copy.at !== undefined) keep.removeCopy()
    keep.fill(copy.text)
    host.refresh()
    keep.opened!.focus()
    keep.opened!.setSelectionRange(copy.text.length, copy.text.length)
    frame.showLastLine()
    voice.say(() => 'The words are back in the box.')
  }

  #removeOffer(): void {
    const { host, keep, voice } = this.#desk
    const copy = keep.offered
    if (!copy || copy.kind !== this.#shown) return this.show()
    if (copy.at !== undefined) keep.removeCopy()
    else keep.removeDraft()
    host.refresh()
    textareaOf(this.#writing)?.focus()
    voice.say(() => 'The words are removed.')
  }

  stop(): void {
    clearTimeout(this.#expires)
  }
}

/** Makes the offer of one ubc-writing. */
export const makeOffer = (writing: UbcWriting, desk: Desk): Offer => new OfferOfWriting(writing, desk)
