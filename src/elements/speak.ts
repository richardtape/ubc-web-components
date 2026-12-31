import { UbcElement } from '../base.ts'
import { makeAsk } from '../speak/ask.ts'
import { makeBelow } from '../speak/below.ts'
import { makeBox } from '../speak/box.ts'
import type { Desk, Host } from '../speak/desk.ts'
import { makeDrawing } from '../speak/draw.ts'
import { speakStyles } from '../speak/looks.ts'
import { makeRecordings } from '../speak/recording.ts'
import { makeSend } from '../speak/send.ts'

/** What the app gives back: the words that it heard. `unsure` has the words that the service is not sure of. */
export type Heard = { text: string; unsure?: string[] }
/** What `ubc-speak` gives to the app. */
export type Speak = {
  /** The sound, after the person stops. After Try again, it is there at once. It rejects when the person drops it, or leaves. */
  recording: Promise<{ file: File; seconds: number }>
  /** The sound while the person speaks: 16-bit little endian, one channel, 24,000 samples a second, in pieces of 100 ms. Read it at once. It closes when the person stops. */
  readonly pieces: ReadableStream<ArrayBuffer>
  /** It aborts when the person drops the sound or leaves, and when this element waits no more for the words. */
  signal: AbortSignal
  /** A promise: the words come after the person stops. A list that goes on: they come while the person speaks, and each `text` is the whole text until now. */
  answer: (words: Promise<Heard> | AsyncIterable<Heard>) => void
}

const looks = ['icon', 'word']

/**
 * A tool for the box of `ubc-writing`: a person speaks, and your app writes the words down. The person starts it and stops it.
 *
 * The element sends the sound nowhere. When a person starts, your app gets the event `ubc-speak`. Call `detail.answer(…)` in its listener at
 * once, with a promise of `{ text }`, or with a list that goes on. With no answer, the element warns, and the microphone goes off.
 *
 * | What the person does | The sound | The microphone |
 * |---|---|---|
 * | presses Stop | goes to your app | goes off |
 * | presses the button that drops it | is gone, and `signal` aborts | goes off |
 * | speaks for 5 minutes | goes to your app | goes off, and a sentence says so |
 * | locks the phone, or the microphone goes away | goes to your app | goes off, and a sentence says so |
 * | leaves the page, or your app takes the box away | is gone, and `signal` aborts | goes off |
 * | speaks, and your app hides the box | is gone, and `signal` aborts | goes off |
 * | resets the form, or your app calls `clearAll` of `ubc-writing` at sign-out | is gone, and `signal` aborts | goes off |
 * | presses Escape | stays | stays on |
 * | sends the form, speaks again or presses "Drop it" after a failure | is gone | is off already |
 *
 * While it listens and while the words are on their way, nobody can type in the box, and Send waits. Nothing is ever sent by itself.
 *
 * **The words** go in where the caret was, after selected words, with a space where it is needed. The textarea sends `input`. More words
 * than `max` all stay. Then the focus is in the box, and a line below asks the person to check the words. It names the ones in `unsure`.
 * "Take out what I said" gives back the text from before. It goes when the person changes the text, sends the form or speaks again.
 *
 * **While the person speaks:** give `answer` an async list, such as an async generator. Each `{ text }` has the whole text until now, and
 * your service can change its last words. The words show at their place in the box as they come. The textarea sends one `input`, when the list ends.
 * So end the list after the last words. After Stop, the box waits for that. A drop takes away all the words of the recording.
 *
 * `detail.pieces` is the sound for such a service: a `ReadableStream` of `ArrayBuffer`. A piece has 100 ms: 16-bit little endian, one channel,
 * 24,000 samples a second. Read it at once, before any `await`, or the first words are not in it. It closes at Stop, and fails at a drop.
 *
 * **When it fails,** because your promise rejects or your list throws, the typed words stay, and so do the words that came. A list that
 * ends before the person stops counts as a lost connection. The sound stays too, only in the memory of the page. "Try again" sends
 * `ubc-speak` again, with the same sound and a new `signal`, so your listener needs nothing more.
 *
 * When your app makes the box `readonly` or `disabled` while a person speaks, the box stays closed, and no words go in.
 * The sound stays, and "Try again" works when the box is open again.
 *
 * It does not use the speech recognition of the browser. That can send the voice to a company that UBC did not choose.
 * @element ubc-speak
 * @attr {"icon" | "word"} look - What the button shows: a microphone, or a microphone and the word "Speak". The default is "icon".
 * @fires {CustomEvent<{ recording: Promise<{ file: File, seconds: number }>, pieces: ReadableStream<ArrayBuffer>, signal: AbortSignal, answer: (words: Promise<{ text: string, unsure?: string[] }> | AsyncIterable<{ text: string, unsure?: string[] }>) => void }>} ubc-speak - A person started to speak. `recording` is a promise of the sound, `{ file, seconds }`. `pieces` is the sound while the person speaks. Give a promise of the words to `answer`, or a list that goes on. Give `signal` to `fetch`.
 */
export class UbcSpeak extends UbcElement {
  static tag = 'ubc-speak'
  static observedAttributes = ['look']
  static styles = speakStyles
  declare look: 'icon' | 'word' | null | undefined

  #states = this.attachInternals().states
  /** The parts. src/speak/desk.ts says what each one owns. */
  #desk = this.#makeDesk()
  #root: Node | undefined
  /** The ubc-writing that has our listeners. */
  #heard: Element | null = null

  constructor() {
    super()
    const { recording, draw, below } = this.#desk
    this.shadowRoot.append(draw.part, below.region)
    this.addEventListener('forget', this.#onLeave) // ubc-writing sends it when the form is reset
    this.addEventListener('sent', () => {
      if (!recording.isOn) this.#onLeave()
    }) // and this one when the server of the app has the words
  }

  connectedCallback(): void {
    super.connectedCallback()
    this.#root = this.getRootNode()
    this.#root.addEventListener('submit', this.#onSubmit, true) // before the listeners of ubc-chat and of the app
    for (const name of ['pagehide', 'ubc-forget']) addEventListener(name, this.#onLeave) // ubc-writing sends the second one at sign-out
    addEventListener('ubc-speaks', this.#onOther)
  }

  disconnectedCallback(): void {
    for (const name of ['pagehide', 'ubc-forget']) removeEventListener(name, this.#onLeave)
    removeEventListener('ubc-speaks', this.#onOther)
    this.#root?.removeEventListener('submit', this.#onSubmit, true)
    // A page can move the element. Then it is in the same box again before this runs.
    queueMicrotask(() => {
      const { recording, box, below } = this.#desk
      if (this.isConnected && this.closest('ubc-writing') === box.writing) return
      recording.onLeave()
      below.stop()
      this.#listenTo(null)
    })
  }

  protected render(): void {
    const { recording, box, draw } = this.#desk
    const writing = this.closest('ubc-writing')
    if (!recording.isOn) box.enter(writing)
    this.#listenTo(writing)
    draw.part.hidden = !writing
    if (!writing)
      return this.warn(
        'stands outside a <ubc-writing>, so it shows nothing. Write it in one, after the <textarea>, with slot="tools-end".',
      )
    const look = this.getAttribute('look')
    if (look && !looks.includes(look)) this.warn(`has look="${look}". It can be "icon" or "word".`)
    draw.draw()
  }

  /** Hears what the person does in this ubc-writing, and no more in the one before. */
  #listenTo(writing: Element | null): void {
    if (writing === this.#heard) return
    for (const name of ['pointerdown', 'keydown', 'input']) {
      this.#heard?.removeEventListener(name, this.#onWriting, true)
      writing?.addEventListener(name, this.#onWriting, true)
    }
    this.#heard = writing
  }

  // Each listener is one function for the whole life of the element, so the page has it once, and it can go again.
  #onSubmit = (event: Event) => this.#desk.send.onSubmit(event)
  #onLeave = () => this.#desk.recording.onLeave()
  #onOther = (event: Event) => {
    if ((event as CustomEvent).detail !== this) this.#desk.recording.onOther()
  }

  /** What the person does in the box. */
  #onWriting = (event: Event) => {
    const { type, target } = event
    if (
      (target as Element).localName !== 'textarea' ||
      ['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes((event as KeyboardEvent).key)
    )
      return // these keys only go through the box
    this.#desk.box.know(target)
    if (type === 'input') this.#desk.recording.onInput()
  }

  #makeDesk(): Desk {
    // Each part reads another part only when it works, and all of them are here by then.
    const desk = { host: this.#makeHost() } as Desk
    desk.recording = makeRecordings(this, desk)
    desk.ask = makeAsk(desk)
    desk.box = makeBox(this, desk)
    desk.send = makeSend(desk)
    desk.below = makeBelow(desk)
    desk.draw = makeDrawing(this, desk)
    return desk
  }

  /** What the parts need of the element. Both events of the element go from here. */
  #makeHost(): Host {
    return {
      warn: (text) => this.warn(text),
      setState: (name, isOn) => void this.#states[isOn ? 'add' : 'delete'](name),
      tellSpeak: (detail) => void this.send<Speak>('ubc-speak', detail),
      tellOthers: () => void dispatchEvent(new CustomEvent('ubc-speaks', { detail: this })),
    }
  }
}
