import { UbcAnswer, setProblem } from '../answer.ts'
import { setText, type Setting } from '../base.ts'
import { setWords, type Theirs } from '../language.ts'
import { openMicrophone, type Microphone, type MicProblem, type Recording } from '../microphone.ts'
import { quietButton } from '../quiet.ts'
import { button, buttonStyles } from '../record/button.ts'
import { filePart, fileStyles, make, pressOnce } from '../record/file.ts'
import { line, lineStyles } from '../record/line.ts'
import type { Desk, Look } from '../record/look.ts'
import { playerOf } from '../record/player.ts'
import { takes, takesStyles } from '../record/takes.ts'
import { clock, defaults, spoken, type RecordWords, type WordName } from '../record/words.ts'

const looks: Record<string, Look> = { line, button, takes }

/** What can be known before a person presses. */
const early = (): MicProblem | undefined =>
  !isSecureContext ? 'insecure' : window.MediaRecorder && navigator.mediaDevices ? undefined : 'cannot'

/** The one that records or plays now, or did so last. */
let active: UbcRecord | undefined

/** A person sends a form now, so the focus may move. A script can check the form at each key too, and then the person must stay. */
let isSending = false
for (const type of ['click', 'keydown', 'keypress'])
  addEventListener(
    type,
    (event) => {
      if (type !== 'click' && (event as KeyboardEvent).key !== 'Enter') return
      isSending = true
      setTimeout(() => {
        isSending = false
      })
    },
    true,
  )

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
  static styles =
    `
    :host { display: block; position: relative }
    ${quietButton}
    button:hover:enabled { border-color: var(--ubc-color-text) }
    button:disabled { opacity: 0.55; cursor: not-allowed }
    .on { border-color: var(--ubc-button-background, var(--ubc-color-action)); background: var(--ubc-button-background, var(--ubc-color-action)); color: var(--ubc-button-text, var(--ubc-color-on-action)) }
    .muted { color: var(--ubc-color-muted) }
    .limit { display: inline-block } /* it stays on one line */
    .face { margin-block-start: 0.25rem }
    .note { min-block-size: 1.5em; margin: 0.5rem 0 0 }
    .off .note { margin-block: 0.75rem; padding: 0.75rem 1rem; border-inline-start: 0.25rem solid var(--ubc-color-warn); background: var(--ubc-color-surface) }
    .meter, .player { display: flex; flex: 1; flex-wrap: wrap; align-items: center; gap: 0.875rem; min-inline-size: 0 }
    .meter { flex-basis: 14rem }
    .player { flex-basis: 15rem; max-inline-size: 34rem }
    .player button { min-inline-size: 5.75rem }
    .time { font-weight: 700; font-variant-numeric: tabular-nums }
    .time, .sign { flex: none; white-space: nowrap }
    /* Edges, and not backgrounds: forced colours keep an edge. */
    .sign::before { content: ""; display: inline-block; margin-inline-end: 0.5rem; border: 0.375rem solid var(--ubc-color-bad); border-radius: 50% }
    .bars { display: flex; flex: 1 1 3rem; max-inline-size: 17.5rem; justify-content: end; align-items: center; gap: 3px; min-inline-size: 0; block-size: 2.75rem; overflow: hidden }
    .bars i { flex: none; border-inline-start: 4px solid var(--ubc-color-action); border-radius: 2px; block-size: 8% }
    .track { flex: 1 1 3rem; border: 1px solid var(--ubc-color-control); border-radius: 1rem; background: var(--ubc-color-surface); overflow: hidden }
    .fill { display: block; inline-size: 0; border-block-start: 0.375rem solid var(--ubc-color-action) }
    h2 { margin: 1.5rem 0 0.75rem; font-size: var(--ubc-text-l); line-height: 1.15 }
    section p { margin: 0.75rem 0 0 }
    @media (prefers-reduced-motion: reduce) { .bars { display: none } }
  ` +
    fileStyles +
    lineStyles +
    buttonStyles +
    takesStyles

  #words: RecordWords = {}
  #input: HTMLInputElement | null = null
  /** The last input that got the recording. A page can write its HTML again. */
  #filled: HTMLInputElement | null = null
  #length = Object.assign(document.createElement('input'), { type: 'hidden' })
  #take: Recording | undefined
  #players = new WeakMap<Recording, ReturnType<typeof playerOf>>()
  #hush: (() => void) | undefined
  #problem = early()
  /** What is said below: names of words, and the time or the number in them. */
  #said: WordName[] = []
  #time = 0
  /** The number of the take that is chosen now, for the words. */
  #pick = 0
  /** What the button says, for the words that name it. */
  #press = ''
  /** An input that has no `required` while it records. */
  #freed: HTMLInputElement | undefined
  /** It waits for the browser and the person. */
  #asking: AbortController | undefined
  #mic: Microphone | undefined
  /** When the last recording ended. */
  #ended = -500
  /** The recording that goes on now. It is true when it is kept. */
  #run: Promise<boolean> | undefined
  /** A form waits for the end of the recording. A second press on its button must not send it twice. */
  #isHeld = false
  /** The last form that went from here. */
  #sent: Event | undefined
  #error: HTMLElement | undefined
  #root: Node | undefined

  #limit = make('span', 'muted limit')
  #none = make('span', 'muted')
  #recording = make('span', 'sign')
  #clock = make('span', 'time')
  #bars = make('div', 'bars', ...Array.from({ length: 40 }, () => make('i')))
  #again = make('button')
  #face = make('div', 'face')
  #what = make('b')
  #help = make('span')
  #note = Object.assign(make('p', 'note', this.#what, document.createTextNode(' '), this.#help), { role: 'status' })
  #title = make('h2')
  #wrong = make('p', 'muted')
  #heard = make('section', '', this.#title, Object.assign(make('slot'), { name: 'heard' }), this.#wrong)
  #file = filePart(
    (part, name) => this.#write(part, name),
    (stop) => this.#claim(stop),
  )
  #all = make(
    'div',
    '',
    make('slot'),
    this.#limit,
    this.#face,
    this.#note,
    Object.assign(make('slot'), { name: 'wrong' }),
    this.#again,
    this.#file.all,
    this.#heard,
  )
  #desk: Desk
  #look: Look | undefined
  #draw = () => {}

  constructor() {
    super()
    const main = make('button')
    const hint = Object.assign(make('slot', '', this.#none), { name: 'error' })
    const self = this
    this.#desk = {
      get isOn() {
        return Boolean(self.#mic)
      },
      get take() {
        return self.#take
      },
      get max() {
        return self.#max
      },
      get most() {
        return self.#number('max-takes', 5)
      },
      add: undefined,
      use: (take) => {
        if (this.#said.includes('chosen')) this.#said = [] // these words name another take
        this.#use(take)
      },
      main,
      hint,
      meter: make('div', 'meter', this.#bars, this.#recording, this.#clock),
      player: (take, number) => {
        let player = this.#players.get(take)
        if (!player)
          this.#players.set(
            take,
            (player = playerOf(
              take,
              this.#write,
              (stop) => this.#claim(stop),
              () => this.#say('noSound'),
              number,
            )),
          )
        queueMicrotask(player.draw) // it is in its place then, and the words can look for their language
        return player.all
      },
      write: this.#write,
      say: (name, amount, chosen = 0) => {
        this.#hush?.()
        this.#problem = undefined
        this.#time = amount
        this.#pick = chosen
        this.#say(name, ...(chosen ? ['chosen' as const] : []))
      },
    }
    this.#bars.ariaHidden = 'true' // the words say the same
    this.#face.role = 'group'
    this.#face.onkeydown = pressOnce
    main.type = this.#again.type = 'button'
    main.onclick = this.#again.onclick = (event) => {
      // A second press on Stop, or one just after the limit, must not record again. `disabled` would lose the focus.
      if (event.currentTarget === main && performance.now() - this.#ended < 500) return
      if (this.#mic) void this.#mic.stop()
      else if (!this.#asking) this.#run = this.#record()
    }
    this.shadowRoot.append(this.#all)
    // The browser cannot show its message at a field that nobody sees, and it would hold the form with no word.
    this.addEventListener(
      'invalid',
      (event) => {
        const input = event.target as HTMLInputElement
        if (input !== this.#input || !input.hidden) return
        event.preventDefault()
        const button = this.#file.all.hidden ? main : this.#file.choose
        const first = ([...(input.form?.elements ?? [])] as HTMLInputElement[]).find(
          (each) =>
            each.willValidate && !each.validity.valid && (each.checkVisibility() || each.closest(this.localName)),
        )
        if (isSending && first === input)
          requestAnimationFrame(() => {
            button.focus()
            this.bringIntoView(this)
          })
      },
      true,
    )
    // The label of a hidden field would open the window to choose a file.
    this.addEventListener('click', (event) => {
      if (!this.#file.all.hidden || !(event.target as Element).closest('a, button, label')?.matches('label')) return
      event.preventDefault()
      main.focus()
    })
    this.addEventListener('play', () => this.#takeOver(), true) // the player of the app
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
    this.#halt()
    this.#root?.removeEventListener('submit', this.#onSubmit, true)
    removeEventListener('beforeunload', this.#onLeave)
    removeEventListener('pageshow', this.#onReturn)
  }

  /** The app's own words, by name. Without a name, the English words stay. */
  get words(): RecordWords {
    return this.#words
  }
  set words(words: RecordWords | null | undefined) {
    const now: RecordWords = {}
    for (const [name, text] of Object.entries(words ?? {})) {
      if (!Object.hasOwn(defaults, name))
        this.warn(`has no words with the name "${name}". It has: ${Object.keys(defaults).join(', ')}.`)
      else if (typeof text !== 'string') this.warn(`has words.${name}, and it is not text.`)
      else now[name as WordName] = text
    }
    this.#words = now
    this.changed()
  }

  // ---- Words ----

  #word(name: WordName, amount = 0): string | Theirs {
    const own = this.#words[name]
    const text = (own ?? defaults[name])
      .replace('{time}', () => (own === undefined && name !== 'of' ? spoken(amount) : clock(amount)))
      .replace('{number}', String(amount))
      .replace('{button}', () => this.#press)
    return own === undefined ? text : { theirs: text }
  }

  #write = (part: HTMLElement, name: WordName | '', amount?: number): void =>
    setWords(part, name ? [this.#word(name, amount)] : [])

  #say(...names: WordName[]): void {
    this.#said = names
    this.changed()
  }

  // ---- Recording ----

  get #max(): number {
    return this.#number('max-seconds', 300)
  }

  #number(setting: string, standard: number): number {
    const text = this.getAttribute(setting) ?? standard
    if (Number(text) >= 1) return Number(text)
    this.warn(`has ${setting}="${text}". Write a number, 1 or more.`)
    return standard
  }

  /** Lets the microphone go, and keeps what there is. */
  #letGo(): void {
    this.#asking?.abort()
    void this.#mic?.stop()
  }

  /** Stops what goes on here, and keeps what there is. */
  #halt(): void {
    this.#letGo()
    this.#hush?.()
    for (const audio of this.querySelectorAll('audio')) audio.pause()
  }

  /** Only one records or plays at a time, on the page and in this element. */
  #takeOver(): void {
    if (active && active !== this) active.#halt()
    active = this
    this.#letGo()
    this.#hush?.()
  }

  /** A sound begins. It gives the function that stops it. */
  #claim(stop: () => void): void {
    this.#takeOver()
    this.#hush = stop
  }

  async #record(): Promise<boolean> {
    this.#takeOver()
    this.#say()
    const asking = (this.#asking = new AbortController())
    const mic = await openMicrophone({
      maxSeconds: this.#max,
      name: this.#input?.name || 'recording',
      signal: asking.signal,
    }).catch(() => undefined)
    // The words below are empty for a moment. So a screen reader hears the same problem again.
    if (typeof mic === 'string') await new Promise((done) => setTimeout(done, 100))
    this.#asking = undefined
    if (!mic) {
      // the person left, or something else let go
      this.changed()
      return false
    }
    this.#problem = typeof mic === 'string' ? mic : undefined
    this.changed()
    if (typeof mic === 'string') return false

    this.#mic = mic
    this.#time = this.#max
    setText(this.#clock, clock(0))
    this.#say('start')
    const watch = setInterval(this.#watch(mic), 100)
    const why = await mic.ended
    const take = await mic.stop()
    clearInterval(watch)
    this.#mic = undefined
    this.#ended = performance.now()
    const isGood = take.seconds >= 1 && take.file.size > 0
    if (isGood) {
      this.#time = take.seconds
      this.#use(this.#desk.add?.(take) ?? take)
      this.#say(why === 'limit' ? 'full' : why === 'lost' ? why : 'stopped')
      this.send('ubc-recorded', { ...take })
    } else if (why === 'dropped') this.#say()
    else this.#say('short', ...(this.#take ? ['kept' as const] : []))
    return isGood
  }

  /** What changes while it records: the time, the bars, and what the person must know. */
  #watch(mic: Microphone): () => void {
    let heard = 0
    let isLate = this.#max <= 10
    return () => {
      if (!this.checkVisibility({ visibilityProperty: true })) return void mic.stop() // a closed dialog must not go on listening
      const seconds = mic.seconds()
      const level = mic.level()
      const bar = this.#bars.firstElementChild as HTMLElement
      bar.style.blockSize = `${8 + 92 * Math.sqrt(level)}%` // speech is mostly low
      this.#bars.append(bar)
      setText(this.#clock, clock(seconds))
      const isBack = level > 0.005
      if (isBack) heard = seconds
      if (!isLate && this.#max - seconds <= 10) {
        isLate = true
        this.#time = 10
        this.#say('left')
      } else if (isBack && this.#said[0] === 'silent') this.#say('back')
      else if (seconds - heard >= 4 && !['silent', 'left'].includes(this.#said[0]!)) this.#say('silent') // the end is worth more
    }
  }

  // ---- The form ----

  protected controls(): HTMLInputElement[] {
    this.#input = this.querySelector('input[type="file"]')
    return this.#input ? [this.#input] : []
  }

  /** There is no microphone and no recording, so the person can only choose a file. */
  get #isOff(): boolean {
    return Boolean(this.#input && this.#problem && !this.#take)
  }

  /** The file that a person chose. The form posts it until there is a recording. */
  get #chosen(): File | undefined {
    return this.#take ? undefined : this.#input?.files![0]
  }

  protected check(): void {
    const [input] = this.controls()
    if (!input) return
    // The browser would hold a form that is sent while it records, because the field is empty until the end.
    if (this.#mic && input.required) {
      this.#freed = input
      input.required = false
    } else if (!this.#mic && this.#freed) {
      this.#freed.required = true
      this.#freed = undefined
    }
    const isMissing = (this.isOn('required') || input.required) && !this.#mic && !input.files!.length
    const word = this.#word(this.#isOff ? 'missingFile' : 'missing')
    setProblem(input, !isMissing ? '' : typeof word === 'string' ? word : word.theirs)
  }

  protected override refresh(): void {
    super.refresh()
    // UbcAnswer takes the message for our English.
    if (this.#words[this.#isOff ? 'missingFile' : 'missing'] !== undefined) this.#error?.removeAttribute('lang')
    if (this.#input && this.#chosen !== this.#file.file) this.changed() // a script can change it with no event
  }

  protected place(error: HTMLElement): void {
    this.#error = error
    this.append(error)
  }

  protected override wasReset(): void {
    this.#asking?.abort()
    this.#mic?.drop()
    this.#hush?.()
    this.#look = undefined // a layout that keeps more than one recording begins again
    this.#use()
    this.#say()
  }

  #use(take?: Recording): void {
    this.#take = take
    this.#fill()
    this.refresh()
    this.changed()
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

  #onSubmit = (event: Event): void => {
    const form = this.#input?.form
    const { submitter } = event as SubmitEvent
    if (
      !form ||
      event.target !== form ||
      ((submitter as HTMLButtonElement | null)?.formMethod || form.method) === 'dialog'
    )
      return
    if (!this.#mic) {
      this.#halt()
      this.#sent = event
      return
    }
    event.preventDefault()
    event.stopImmediatePropagation()
    if (this.#isHeld) return
    this.#isHeld = true
    void this.#mic.stop()
    void this.#sendAfter(form, submitter)
  }

  /** Sends the form when the recording is in it. It rejects only when the app took the button out of the form. The console says so, and the next press sends. */
  async #sendAfter(form: HTMLFormElement, submitter: HTMLElement | null): Promise<void> {
    const isKept = await this.#run
    this.#isHeld = false
    if (isKept || form.noValidate) form.requestSubmit(submitter) // with no checks, such as when the time is up, the other answers go too
  }

  /** The page opens, or comes back after its form went. "Nothing is sent yet" and "Not sent yet" can be false now. */
  #onReturn = ({ persisted }: PageTransitionEvent): void => {
    this.#file.putBack(this.#chosen)
    if (persisted) this.#said = []
    this.changed()
  }

  /** The browser asks if the person wants to leave. */
  #onLeave = (event: BeforeUnloadEvent): void => {
    const isGoing = this.#sent && !this.#sent.defaultPrevented
    this.#sent = undefined // when the page is still here after this, the form was refused
    if (!this.#mic && (isGoing || !this.#take)) return
    event.preventDefault()
    event.returnValue = true // older browsers
  }

  // ---- Drawing ----

  protected render(): void {
    this.refresh()
    if (this.#take && this.#input !== this.#filled) this.#fill()
    const input = this.#input
    const { main } = this.#desk
    const had = this.shadowRoot.activeElement
    const problem = this.#problem
    const isOff = this.#isOff
    const isFile = isOff || Boolean(this.#chosen)
    const isClosed = !input || input.matches(':disabled')
    if (isClosed) this.#letGo() // nobody could stop it
    if (input) {
      input.hidden = true
      this.#file.draw(input, this.#chosen, isClosed)
      if (!input.name) this.warn('has an input with no name, so the form does not post it.')
      this.#face.ariaLabelledByElements = [...input.labels!]
    }
    const layout = this.getAttribute('layout') ?? 'line'
    if (!Object.hasOwn(looks, layout)) this.warn(`has layout="${layout}". Write ${Object.keys(looks).join(', ')}.`)
    const look = looks[layout] ?? line
    if (look !== this.#look) {
      this.#look = look
      this.#desk.add = undefined
      main.ariaDisabled = null
      this.#face.replaceChildren()
      // The last layout can have these in another place, or in another look.
      this.#desk.meter.append(this.#clock)
      main.className = ''
      main.replaceChildren()
      this.#draw = look(this.#desk, this.#face)
    }
    this.#all.className = !input ? '' : `${look === line ? 'line' : layout}${isOff ? ' off' : ''}`
    this.#note.hidden = !input
    this.#file.all.hidden = !isFile
    this.#face.hidden = this.#limit.hidden = !input || isOff
    main.classList.toggle('on', Boolean(this.#mic))
    this.#draw()
    main.disabled = this.#again.disabled = isClosed && !this.#mic

    this.#write(this.#limit, 'limit', this.#max)
    if (look === takes) this.#write(this.#none, 'noTakes', this.#desk.most)
    else this.#write(this.#none, 'none')
    this.#write(this.#recording, 'recording')
    this.#write(this.#again, 'retry')
    this.#again.hidden = !isOff || problem === 'insecure' || problem === 'cannot'
    this.#press = (isOff ? this.#again : main).textContent
    const name = problem === 'none' ? 'noMicrophone' : problem
    const said = !problem ? this.#said : [`${name!}Help` as const, isOff ? ('file' as const) : ('kept' as const)]
    const isAsking = Boolean(this.#asking)
    if (isAsking && isOff)
      this.#note.style.minBlockSize ||= `${this.#note.offsetHeight}px` // Try again stays in its place
    else this.#note.style.minBlockSize = ''
    this.#write(this.#what, problem && input && !isAsking ? name! : '')
    setWords(
      this.#help,
      input && !isAsking
        ? said.flatMap((each) => [this.#word(each, each === 'chosen' ? this.#pick : this.#time), ' '])
        : [],
    )
    if (this.#error) {
      // It is beside the button that a person needs.
      this.#error.slot = isFile ? 'file' : this.#take || this.#mic ? 'wrong' : 'error'
      for (const each of [main, this.#file.choose])
        each.ariaDescribedByElements = this.#error.isConnected ? [this.#error] : null
    }

    const heard = this.querySelector<HTMLElement>(':scope > [data-heard]')
    if (heard) heard.slot = 'heard'
    this.#heard.hidden = !heard
    this.#write(this.#title, 'heardTitle')
    setWords(this.#wrong, [
      this.#word('computer'),
      ...(heard?.querySelector('[data-unsure]') ? [' ', this.#word('unsure')] : []),
    ])

    if (had && !this.shadowRoot.activeElement?.checkVisibility())
      [main, this.#again, this.#file.choose].find((each) => each.checkVisibility())?.focus()
  }
}
