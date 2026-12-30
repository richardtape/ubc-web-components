// The bar at the bottom: the box of the page, its buttons, and the lines below them.
import { describe, makeNote } from '../answer.ts'
import { setText } from '../base.ts'
import type { Turn } from '../turns.ts'
import type { Bar, Desk } from './desk.ts'
import { make } from './make.ts'

/** The parts that the bar talks to. */
type Needs = Pick<Desk, 'host' | 'talks' | 'voice' | 'draw' | 'scroll'>

/** The buttons that send a form. */
const senders = 'button:not([type="button"], [type="reset"])'
const waitWords = 'Wait for the reply, or stop it.'

class BarOfChat implements Bar {
  #chat: HTMLElement
  #desk: Needs
  readonly part = make('div', 'bar', { part: 'bar' })
  #stop = make('button', 'stop', { type: 'button', part: 'stop', lang: 'en', textContent: 'Stop', hidden: true })
  #wait = make('p', 'wait', { lang: 'en', hidden: true })
  #note = make('p', 'note', { part: 'note' })
  #noteSlot = make('slot', '', { name: 'note' })
  #ourNote = make('span', '', { lang: 'en', textContent: 'AI can be wrong. Check what matters.' })
  #hint = make('span', 'hint', { lang: 'en', textContent: ' Enter sends. Shift and Enter makes a new line.' })
  /** The same hint in the page, because a box there cannot point into our shadow root. */
  #hintNote = makeNote('span')
  #isHigh = false

  constructor(chat: HTMLElement, desk: Needs) {
    this.#chat = chat
    this.#desk = desk
    this.#noteSlot.append(this.#ourNote)
    this.#note.append(this.#noteSlot, this.#hint)
    const row = make('div', 'row')
    row.append(make('slot', '', { name: 'box' }), this.#stop)
    this.part.append(row, this.#wait, this.#note)
    this.#hintNote.hidden = true
    this.#hintNote.lang = 'en'
    this.#hintNote.textContent = 'Enter sends. Shift and Enter makes a new line.'
    this.#stop.addEventListener('click', () => this.#desk.talks.stopByPerson())
  }

  get isHigh(): boolean {
    return this.#isHigh
  }

  get form(): HTMLFormElement | null {
    return this.#chat.querySelector<HTMLFormElement>(':scope > form[slot="box"]')
  }

  get #field(): HTMLTextAreaElement | HTMLInputElement | null {
    return this.form?.querySelector<HTMLTextAreaElement>('textarea[name="message"], input[name="message"]') ?? null
  }

  cover(): number {
    return this.part.hidden || getComputedStyle(this.part).position !== 'sticky' ? 0 : this.part.offsetHeight
  }

  /** The bar is in view already. When it does not stay at the bottom, the page goes to the box. */
  focusBox(): void {
    this.#field?.focus({ preventScroll: this.cover() > 0 })
  }

  draw(all: readonly Turn[]): void {
    const { host, talks } = this.#desk
    const form = this.form
    const field = this.#field
    if (form && !field)
      host.warn(
        'has a box with no field that is called "message". Write name="message" on the textarea, and on ubc-writing.',
      )
    this.part.hidden = !form
    // The reply can end while a person with a keyboard is on Stop.
    if (!talks.now && !this.#stop.hidden && this.#stop.matches(':focus-visible')) this.focusBox()
    this.#stop.hidden = !talks.now
    if (!talks.now) this.#wait.hidden = true
    for (const button of form?.querySelectorAll<HTMLButtonElement>(senders) ?? []) {
      if (talks.now) button.setAttribute('aria-disabled', 'true')
      else button.removeAttribute('aria-disabled')
    }
    this.#drawNote(all, this.#drawHint(form, field))
  }

  /** Says what Enter does, when it sends. Then it returns true. */
  #drawHint(form: HTMLFormElement | null, field: HTMLElement | null): boolean {
    const sends =
      field?.localName === 'textarea' &&
      this.#desk.host.oneOf('enter', ['send', 'line']) !== 'line' &&
      !matchMedia('(pointer: coarse)').matches
    this.#hint.hidden = !sends
    if (field && form) {
      if (!form.contains(this.#hintNote)) form.append(this.#hintNote)
      describe(field, this.#hintNote, sends)
    }
    return sends
  }

  #drawNote(all: readonly Turn[], sends: boolean): void {
    // Only an AI needs our note. With no message yet, the name of the one that answers tells it.
    const hasNote = this.#noteSlot.assignedNodes().length > 0
    this.#ourNote.hidden = !(all.length
      ? all.some(({ from }) => from === 'model')
      : this.#desk.host.setting('by') !== null)
    this.#note.hidden = !hasNote && this.#ourNote.hidden && !sends
  }

  /** The buttons stand in line with the box, also below a long label. A bar that fills half of the window, as with very large text, does not
   * stay at the bottom: nobody could read above it. */
  fit(): void {
    const [form, field] = [this.form, this.#field]
    const box = field?.assignedSlot?.parentElement ?? field // the frame of ubc-writing, when it has tools
    if (form && box)
      this.#chat.style.setProperty(
        '--_chat-box',
        `${Math.max(0, Math.round(box.getBoundingClientRect().top - form.getBoundingClientRect().top) + (box === field ? 0 : 4))}px`,
      ) // 4: Stop is less high than the first row of a frame
    // Not with the row of the link: that shows only when the bar stays at the bottom, so the two would change each other for ever.
    const { latest } = this.#desk.scroll
    const row = getComputedStyle(latest).position === 'static' ? latest.offsetHeight : 0
    this.#isHigh = this.part.offsetHeight - row > innerHeight / 2
    this.#desk.draw.markHigh(this.#isHigh)
  }

  askToWait(): void {
    setText(this.#wait, waitWords)
    this.#wait.hidden = false
    this.#desk.voice.wait(waitWords)
  }

  onKey(event: KeyboardEvent): void {
    // The Enter that accepts a word in Japanese, Chinese or Korean does not send. Safari gives it the code 229.
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.keyCode === 229 || event.defaultPrevented)
      return
    if (event.target !== this.#field || this.#hint.hidden || this.#field?.localName !== 'textarea') return
    event.preventDefault()
    if (!event.repeat) this.form!.requestSubmit(this.form!.querySelector<HTMLButtonElement>(senders))
  }

  onSubmit(event: SubmitEvent): void {
    const { host, talks } = this.#desk
    const form = event.target as HTMLFormElement
    if (!this.#isOurs(form) || event.defaultPrevented) return
    if (talks.now) {
      event.preventDefault()
      return this.askToWait()
    }
    const data = new FormData(form, event.submitter)
    const text = String(data.get('message') ?? '')
      .replace(/\r\n?/g, '\n')
      .trim()
    if (!data.has('message')) return host.warn('sent a form with no "message", so the form posts by itself.')
    if (!text) return event.preventDefault()
    const isSeen = !!event.submitter?.matches(':focus-visible')
    if (talks.send(text, data, () => this.#empty(form, isSeen)) !== 'nobody') event.preventDefault()
  }

  /** The box, or a form with first questions. A form in a message is of the app. */
  #isOurs(form: HTMLFormElement): boolean {
    return form.parentElement === this.#chat && (form.slot === 'box' || form.slot === 'starters')
  }

  /** The app took the message, so the box is empty. It returns what to do when the server has the words. */
  #empty(form: HTMLFormElement, isSeen: boolean): (() => void) | undefined {
    if (form.slot === 'starters') {
      if (isSeen) this.focusBox()
      return
    }
    const writing = form.querySelector('ubc-writing')
    if (writing && 'take' in writing) return writing.take()
    const field = this.#field!
    field.value = ''
    field.dispatchEvent(new Event('input', { bubbles: true }))
    return
  }
}

/** Makes the bar of one conversation. */
export const makeBar = (chat: HTMLElement, desk: Needs): Bar => new BarOfChat(chat, desk)
