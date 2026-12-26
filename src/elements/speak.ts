import { makeVoice } from '../announce.ts'
import { describe, makeNote } from '../answer.ts'
import { UbcElement, arrange, setText, type Setting } from '../base.ts'
import { setWords, type Words } from '../language.ts'
import { openMicrophone, type MicProblem, type Microphone, type Recording } from '../microphone.ts'
import { addSheet } from '../sheet.ts'

/** What the app gives back: the words that it heard. `unsure` has the words that the service is not sure of. */
export type Heard = { text: string; unsure?: string[] }
/** What `ubc-speak` gives to the app. */
export type Speak = {
  /** The sound, after the person stops. After Try again, it is there at once. It rejects when the person drops it, or leaves. */
  recording: Promise<{ file: File; seconds: number }>
  /** It aborts when the person drops the sound, or leaves. */
  signal: AbortSignal
  answer: (words: Promise<Heard>) => void
}

type State = 'ready' | 'asking' | 'listening' | 'working'

const looks = ['icon', 'word']
const maxMinutes = 5
/** How many bars the level has. A narrow place shows only the last ones. */
const bars = 100

const icons = {
  speak: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21',
  stop: 'M7 7h10v10H7z',
  use: 'M5 12.5l4.5 4.5L19 7.5',
  drop: 'M6 6l12 12M18 6L6 18',
}

const again = 'and press Speak again. You can still type.'
const problems: Record<MicProblem, string> = {
  refused: 'The microphone is off for this page. Allow it in the settings of your browser. You can still type.',
  frame: 'The microphone is off for this part of the page. Allow it in the settings of your browser, or open this part in its own tab. You can still type.',
  none: `We found no microphone. Connect one, ${again}`,
  busy: `Another app uses the microphone. Close that app, ${again}`,
  cannot: 'This browser cannot record your voice. Update it, or use another browser. You can still type.',
  insecure: 'The address of this page is not secure, so the microphone stays off. Open the address that starts with https. You can still type.',
}
const listens = 'Listening. Stop to see your words and to type.'
const waits = 'You can type again when your words are here.'
const ends = {
  stopped: waits,
  limit: `The recording ended after ${maxMinutes} minutes. What you said is kept. ${waits}`,
  lost: `The microphone went off. What you said until then is kept. ${waits}`,
}

/** While a person speaks, this element has the whole row. The styles of ubc-writing read these values. Its other tools go for that time. */
const pageStyles = `
  ubc-writing:has(> ubc-speak:state(listening)) { --_writing-rest: none; --_writing-room: 1 1 0 }
  ubc-writing:has(> ubc-speak[slot="tools"]:state(listening)) { --_writing-end: none }
  ubc-writing:has(> ubc-speak[slot="tools-end"]:state(listening)) { --_writing-start: none }
  ubc-writing:has(> ubc-speak:state(listening)) > [slot^="tools"]:not(ubc-speak) { display: none !important }
  .ubc-spoken { overflow-wrap: anywhere }
  .ubc-spoken > span { margin-inline-end: 0.25rem }
  .ubc-spoken span span { unicode-bidi: isolate }
  .ubc-spoken button { min-block-size: 2.75rem; margin-block: 0; margin-inline: 0 0.5rem; padding: 0; border-color: transparent; background: none; color: var(--ubc-color-action); font-weight: 650; text-decoration: underline; text-underline-offset: 0.2em }
  .ubc-spoken button:hover { text-decoration-thickness: 2px }
  form:has(ubc-speak:state(locked)) button[aria-disabled="true"]:not([slot]) { opacity: 0.55; cursor: not-allowed } /* as a disabled button */
`

const shut = 'Nobody can write in this box now'
/** How many words that are not sure a person reads. After a noisy recording there can be a hundred. */
const mostUnsure = 5

/** What `readonly` says while this element locks the box. When the app closes the box in that time, it says something else, and it stays. */
const ourLock = 'ubc-speak'
const isShut = (box: HTMLTextAreaElement) => box.matches(':disabled') || box.readOnly && box.getAttribute('readonly') !== ourLock

/** "Check the words", and the ones that the service is not sure of. Those are not our words. */
function checkWords(unsure: unknown): Words {
  const all = [...new Set(Array.isArray(unsure) ? unsure : [])].filter((each) => typeof each === 'string' && each.trim()) as string[]
  if (!all.length) return ['Check the words.']
  const seen = all.slice(0, mostUnsure), more = all.length - seen.length
  return ['Check the words. We are not sure of ', ...seen.flatMap((theirs, at) =>
    [at === 0 ? '“' : !more && at === seen.length - 1 ? '” and “' : '”, “', { theirs }]), more ? `” and ${more} more.` : '”.']
}

function makeButton(words: string, act: () => void): HTMLButtonElement {
  const button = Object.assign(document.createElement('button'), { type: 'button', lang: 'en', textContent: words })
  button.addEventListener('click', act)
  return button
}

function makeIcon(path: string): SVGSVGElement {
  const make = (tag: string, settings: Record<string, string>) => {
    const part = document.createElementNS('http://www.w3.org/2000/svg', tag)
    for (const [name, value] of Object.entries(settings)) part.setAttribute(name, value)
    return part
  }
  const icon = make('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' })
  icon.append(make('path', { d: path }))
  return icon as SVGSVGElement
}

/** The answer of the app, or undefined when it failed. It can fail while the person still speaks, so it has its listeners at once. */
type Answer = { heard: Partial<Heard> | null | undefined } | undefined
const settle = (words: Promise<Heard> | undefined, signal: AbortSignal): Promise<Answer> =>
  words ? words.then((heard) => ({ heard }), (error: unknown) => {
    if (!signal.aborted) console.warn('<ubc-speak> got no words, because the promise that your app gave to answer failed. See the error:', error)
    return undefined
  }) : Promise.resolve(undefined)

/**
 * A tool for the box of `ubc-writing`: a person speaks, and your app writes the words down. The person starts it and stops it.
 *
 * The element sends the sound nowhere. When a person starts, your app gets the event `ubc-speak`. Call `detail.answer(…)` in its listener at
 * once, with a promise of `{ text }`. With no answer, the element warns, and the microphone goes off.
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
 * **When it fails,** because your promise rejects, the typed words stay. The sound stays too, only in the memory of the page. "Try again" sends
 * `ubc-speak` again, with the same sound and a new `signal`, so your listener needs nothing more.
 *
 * When your app makes the box `readonly` or `disabled` while a person speaks, the box stays closed, and no words go in.
 *
 * It does not use the speech recognition of the browser. That can send the voice to a company that UBC did not choose.
 * @element ubc-speak
 * @attr {"icon" | "word"} look - What the button shows: a microphone, or a microphone and the word "Speak". The default is "icon".
 * @fires {CustomEvent<{ recording: Promise<{ file: File, seconds: number }>, signal: AbortSignal, answer: (words: Promise<{ text: string, unsure?: string[] }>) => void }>} ubc-speak - A person started to speak. `recording` is a promise of the sound, `{ file, seconds }`. Give a promise of the words to `answer`. Give `signal` to `fetch`.
 */
export class UbcSpeak extends UbcElement {
  static tag = 'ubc-speak'
  static observedAttributes = ['look']
  static styles = `
    :host { display: inline-flex; min-inline-size: 0; max-inline-size: 100% }
    :host(:state(listening)) { flex: 1 }
    .all { position: relative; display: flex; flex: 1; flex-wrap: wrap; align-items: center; gap: 0.125rem 0.375rem; min-inline-size: 0 }
    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.375rem;
      min-inline-size: 2.75rem;
      max-inline-size: 100%;
      min-block-size: 2.75rem;
      padding: 0.25rem 0.5rem;
      border: var(--ubc-control-edge-width, 2px) solid transparent; /* forced colours show it */
      border-radius: var(--_tool-radius, calc(var(--ubc-control-radius, var(--ubc-radius)) + 0.25rem));
      outline-offset: 1px;
      background: none;
      color: var(--ubc-color-text);
      font: inherit;
      font-weight: 650;
      line-height: 1.25;
      cursor: pointer;
    }
    @media (hover: hover) { button:hover { background: var(--ubc-color-surface) } }
    svg { flex: none; inline-size: 1.5rem; block-size: 1.5rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round }
    .listening .main { background: var(--ubc-color-bad); color: var(--ubc-color-page) }
    .listening .main:hover { border-color: var(--ubc-color-text) }
    .listening.line .main { background: var(--ubc-button-background, var(--ubc-color-action)); color: var(--ubc-button-text, var(--ubc-color-on-action)) }
    .working .main { background: none; font-weight: inherit; cursor: default }
    .listening .drop { margin-inline-end: auto }
    .listening.words .drop { margin-inline: auto 0 }
    .time { padding-inline: 0.25rem; font-weight: 650; font-variant-numeric: tabular-nums }
    .wave { display: flex; flex: 1 1 0; align-items: center; justify-content: end; gap: 3px; min-inline-size: 0; max-inline-size: 10.5rem; block-size: 1.75rem; overflow: hidden }
    .line .wave { max-inline-size: none }
    .wave i { flex: none; inline-size: 4px; block-size: 4px; min-block-size: 4px; border-radius: 2px; background: var(--ubc-color-action) }
    .spin { flex: none; inline-size: 1.25rem; block-size: 1.25rem; border: 3px solid var(--ubc-color-line); border-block-start-color: var(--ubc-color-action); border-radius: 50%; animation: turn 1s linear infinite }
    @keyframes turn { to { rotate: 360deg } }
    @media (prefers-reduced-motion: reduce) { .spin { animation: none } }
    @media (forced-colors: active) {
      .wave i { background: CanvasText }
      .spin { border-block-start-color: Highlight }
    }
  `
  declare look: 'icon' | 'word' | null | undefined

  #all = document.createElement('div')
  /** One button starts and stops, so the focus stays on it. */
  #main = document.createElement('button')
  #icon = makeIcon(icons.speak)
  #spin = document.createElement('span')
  #words = document.createElement('span')
  #drop = document.createElement('button')
  #dropIcon = makeIcon(icons.drop)
  #dropWords = document.createElement('span')
  #wave = document.createElement('span')
  #time = document.createElement('span')
  #voice = makeVoice('status')
  /** What the person reads below the frame. Its words also describe the box while nobody can type in it. */
  #below = makeNote('div', 'ubc-spoken')
  #note = makeNote('span')
  #takeOut = makeButton('Take out what I said', () => this.#undo())
  #tryAgain = makeButton('Try again', () => void this.#again())
  #forget = makeButton('Drop it', () => this.#dropIt())
  #internals = this.attachInternals()

  #state: State = 'ready'
  /** From the press until the words are there. An abort lets the microphone go, also while the browser still asks. */
  #life: AbortController | undefined
  #mic: Microphone | undefined
  #ticks: ReturnType<typeof setInterval> | undefined
  #writing: Element | null = null
  #box: HTMLTextAreaElement | null = null
  /** The person pressed or wrote in this box, so its caret says where the words go. */
  #known: EventTarget | null = null
  /** The box when the person pressed Speak. */
  #from = { text: '', start: 0, end: 0 }
  /** The text with the spoken words, while the person can take them out. */
  #spoken: string | undefined
  /** The sound that nothing could write down. It is only here, in memory. */
  #kept: Recording | undefined
  /** The buttons that send the form, and that wait now. */
  #held: Element[] | undefined
  #root: Node | undefined

  constructor() {
    super()
    this.#main.type = this.#drop.type = 'button'
    this.#main.lang = this.#drop.lang = 'en'
    this.#main.className = 'main'
    this.#drop.className = 'drop'
    this.#spin.className = 'spin'
    this.#wave.className = 'wave'
    this.#time.className = 'time'
    this.#wave.ariaHidden = 'true'
    this.#below.slot = 'below'
    this.#main.append(this.#icon, this.#spin, this.#words)
    this.#drop.append(this.#dropIcon, this.#dropWords)
    this.#all.hidden = true // until it knows that it stands in a box
    this.shadowRoot.append(this.#all, this.#voice.region)
    this.#main.addEventListener('click', ({ detail }) => {
      if (detail > 1) return // the second press of a double click must not stop what the first one started
      if (this.#state === 'ready') void this.#start()
      else if (this.#state === 'listening') void this.#mic!.stop() // `ended` does the rest
    })
    // The same for a key that a person holds.
    this.#main.addEventListener('keydown', (event) => { if (event.repeat && event.key !== 'Tab') event.preventDefault() })
    this.#drop.addEventListener('click', () => this.#dropIt())
    this.addEventListener('forget', this.#onLeave) // ubc-writing sends it when the form is reset
  }

  connectedCallback(): void {
    super.connectedCallback()
    this.#root = this.getRootNode()
    this.#root.addEventListener('submit', this.#onSubmit, true) // before the listeners of ubc-chat and of the app
    for (const name of ['pagehide', 'ubc-forget']) addEventListener(name, this.#onLeave) // ubc-writing sends the second one at sign-out
  }

  disconnectedCallback(): void {
    for (const name of ['pagehide', 'ubc-forget']) removeEventListener(name, this.#onLeave)
    this.#root?.removeEventListener('submit', this.#onSubmit, true)
    // A page can move the element. Then it is in the same box again before this runs.
    queueMicrotask(() => {
      if (this.isConnected && this.closest('ubc-writing') === this.#writing) return
      this.#onLeave()
      this.#below.remove()
      this.#voice.stop()
    })
  }

  protected render(): void {
    const writing = this.closest('ubc-writing')
    if (!this.#life) this.#writing = writing
    for (const name of ['pointerdown', 'keydown', 'input']) writing?.addEventListener(name, this.#onWriting, true)
    this.#all.hidden = !writing
    if (!writing) return this.warn('stands outside a <ubc-writing>, so it shows nothing. Write it in one, after the <textarea>, with slot="tools-end".')
    const look = this.getAttribute('look')
    if (look && !looks.includes(look)) this.warn(`has look="${look}". It can be "icon" or "word".`)
    this.#draw()
  }

  #draw(): void {
    addSheet(this, pageStyles) // each time, because an app can write a new list of sheets
    const state = this.#state
    const isListening = state === 'listening', isWorking = state === 'working'
    const hasWord = this.getAttribute('look') === 'word'
    const isLine = this.#writing?.getAttribute('layout') === 'line'
    const isWords = hasWord && !isLine
    this.#all.className = `all ${state} ${isLine ? 'line' : isWords ? 'words' : ''}`
    const [main, drop, wave, time] = [this.#main, this.#drop, this.#wave, this.#time]
    if (isListening && !wave.firstChild) wave.append(...Array.from({ length: bars }, () => document.createElement('i')))
    arrange(this.#all, isWords ? [main, time, wave, drop] : [drop, wave, time, main])
    wave.hidden = time.hidden = !isListening
    drop.hidden = !isListening && !isWorking

    this.#icon.firstElementChild!.setAttribute('d', icons[isListening ? isLine ? 'use' : 'stop' : 'speak'])
    this.#icon.toggleAttribute('hidden', isWorking)
    this.#spin.hidden = !isWorking
    const name = isListening ? 'Stop, and use the words' : isWorking ? 'Writing it down' : 'Speak'
    const seen = isWorking ? name : isListening ? isWords ? 'Stop' : '' : hasWord ? name : ''
    this.#name(main, this.#words, name, seen)
    if (isWorking) main.ariaDisabled = 'true' // not `disabled`, or the focus goes
    else main.removeAttribute('aria-disabled')
    this.#name(drop, this.#dropWords, isWords ? 'Drop it' : 'Stop, and drop what I said', isWords ? 'Drop it' : '')
    this.#dropIcon.toggleAttribute('hidden', isWords)
  }

  /** The name of a button, and the words in it that a person sees. A button with only an icon shows its name to a mouse. */
  #name(button: HTMLButtonElement, part: HTMLElement, name: string, seen: string): void {
    button.ariaLabel = name
    button.title = seen ? '' : name
    setWords(part, seen ? [seen] : [])
    part.hidden = !seen
  }

  /** Goes to another state at once, and not in the next frame: a page that closes gets no frame. What the last recording left goes. */
  #go(state: State, words = ''): void {
    this.#spoken = this.#kept = undefined
    const box = this.#box
    const page = (this.getRootNode() as Document | ShadowRoot).activeElement
    const own = this.shadowRoot.activeElement as HTMLElement | null
    const wasIn = !!page && !!this.#writing?.contains(page)
    this.#state = state
    const { states } = this.#internals
    const isLocked = state === 'listening' || state === 'working'
    if (isLocked) states.add('locked') // ubc-writing reads it, so its offer of a draft stays
    if (isLocked && !box!.readOnly) box!.setAttribute('readonly', ourLock)
    else if (!isLocked && box?.getAttribute('readonly') === ourLock) box.readOnly = false
    if (!isLocked) states.delete('locked')
    if (state === 'listening') states.add('listening')
    else states.delete('listening')
    this.#hold(isLocked)
    this.#draw()
    this.#write(words)
    if (box) describe(box, this.#note, isLocked)
    // The part with the focus can be gone now. Then a person with a keyboard would start again at the top of the page.
    if (own ? !own.checkVisibility() : wasIn && !page.checkVisibility()) this.#main.focus({ preventScroll: true })
  }

  /** Words below the frame, and what the person can do. A screen reader says the words too. */
  #write(words: string | Words, ...buttons: HTMLButtonElement[]): void {
    if (!words) return this.#below.remove()
    const all = typeof words === 'string' ? [words] : words
    setWords(this.#note, all)
    this.#below.replaceChildren(this.#note, ...buttons.flatMap((each) => [' ', each]))
    if (this.#below.parentElement !== this.#writing) this.#writing?.append(this.#below)
    this.#voice.say(() => [this.#state === 'working' ? 'Writing it down. ' : '', ...all])
  }

  /** Send waits while the words are not in the box. */
  #hold(isOn: boolean): void {
    if (isOn === !!this.#held) return
    if (isOn) {
      this.#held = [...this.#box?.form?.elements ?? []].filter((each) => (each as HTMLButtonElement).type === 'submit' && !each.hasAttribute('aria-disabled'))
      for (const button of this.#held) button.setAttribute('aria-disabled', 'true')
    } else {
      for (const button of this.#held!) button.removeAttribute('aria-disabled')
      this.#held = undefined
    }
  }

  #onSubmit = (event: Event) => {
    const box = this.#box
    if (!box || event.target !== box.form) return
    if (!this.#held) {
      const { value } = box
      // ubc-chat does not send while a reply comes, and then the words stay in the box. The sound stays too.
      if (this.#kept || this.#spoken !== undefined) setTimeout(() => { if (box.value !== value || !box.closest('ubc-chat')) this.#onLeave() })
      return
    }
    event.preventDefault()
    event.stopImmediatePropagation()
    this.#write(this.#state === 'working' ? 'Wait for your words, or drop them. Then send.' : 'Still listening. Stop first. Then check your words, and send them.')
  }

  #onLeave = () => { if (this.#life || this.#kept || this.#spoken !== undefined) this.#leave() }

  /** What the person does in the box. */
  #onWriting = (event: Event) => {
    const { type, target } = event
    if ((target as Element).localName !== 'textarea' || ['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes((event as KeyboardEvent).key)) return // these keys only go through the box
    this.#known = target
    if (type === 'input' && this.#spoken !== undefined) this.#leave() // the words are the person's now
  }

  #dropIt(): void {
    this.#leave()
    this.#main.focus()
    this.#voice.say(() => ['Dropped. Nothing was added.'])
  }

  /** Ends all of it, and keeps nothing. The microphone goes off, also when it comes later. */
  #leave(words = ''): void {
    clearInterval(this.#ticks)
    this.#life?.abort()
    this.#life = undefined
    this.#go('ready', words)
  }

  /** The box, when a person can write in it. It also remembers where the words go. */
  #open(): HTMLTextAreaElement | undefined {
    const box = this.#box = this.#writing?.querySelector('textarea') ?? null
    if (!box) return void this.warn('has no <textarea> beside it in its <ubc-writing>.')
    if (this.shadowRoot.activeElement !== this.#main) this.#main.focus({ preventScroll: true }) // Safari gives a pressed button no focus
    if (isShut(box)) return void this.#leave(`${shut}.`)
    const { value: text, selectionStart: start, selectionEnd: end } = box
    this.#from = this.#known === box || end ? { text, start, end } : { text, start: text.length, end: text.length }
    return box
  }

  async #start(): Promise<void> {
    const kept = this.#kept
    if (!this.#open()) return
    const { signal } = this.#life = new AbortController()
    this.#go('asking')
    // The browser asks only the first time. After that, the microphone comes at once.
    const slow = setTimeout(() => this.#write('Allow the microphone, and then speak.'), 500)
    const mic = await openMicrophone({ maxSeconds: maxMinutes * 60, name: 'speech', signal }).catch((): MicProblem => 'cannot')
    clearTimeout(slow)
    if (signal.aborted) return
    if (typeof mic === 'string') {
      this.#leave(problems[mic])
      if (kept) this.#keep(kept, problems[mic]) // there is no new sound, so the old one stays
      return
    }

    let give: (recording: Recording) => void
    const recording = new Promise<Recording>((done, fail) => {
      give = done
      signal.addEventListener('abort', () => fail(signal.reason))
    })
    recording.catch(() => {}) // the app can leave it alone
    const words = this.#ask(recording, signal)
    if (!words) return this.#leave('Nothing can write your words down now. You can still type.')
    const answered = settle(words, signal)

    this.#mic = mic
    this.#go('listening', listens)
    this.#ticks = setInterval(() => this.#tick(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 1000 : 100)
    this.#tick() // after the timer, because it can end all of it
    const why = await mic.ended
    if (signal.aborted || why === 'dropped') return
    clearInterval(this.#ticks)
    this.#go('working', ends[why])
    const got = await mic.stop()
    if (signal.aborted) return
    if (!got.file.size) return this.#leave('We heard nothing. Press Speak to try again, or type.')
    give!(got)
    this.#finish(await answered, got, signal)
  }

  /** Gives the kept sound to the app once more. */
  async #again(): Promise<void> {
    const got = this.#kept
    if (!got || !this.#open()) return
    const { signal } = this.#life = new AbortController()
    this.#go('working', waits)
    this.#finish(await settle(this.#ask(Promise.resolve(got), signal), signal), got, signal)
  }

  #keep(got: Recording, words: string): void {
    this.#kept = got
    this.#write(words, this.#tryAgain, this.#forget)
  }

  #finish(answer: Answer, got: Recording, signal: AbortSignal): void {
    if (signal.aborted) return // the person dropped it or left, so these words are too late
    if (!this.#box!.isConnected) this.#box = this.#writing!.querySelector('textarea') ?? this.#box // the app can draw its form again
    const box = this.#box!
    if (isShut(box)) return this.#leave(`${shut}, so your words did not go in.`)
    this.#life = undefined
    this.#go('ready')
    if (!answer) return this.#keep(got, 'We could not write it down.')
    const { text, unsure } = answer.heard ?? {}
    if (typeof text !== 'string') this.warn('got an answer that is not { text }, so no words went in. Give answer a promise of { text: "…" }.')
    const words = typeof text === 'string' ? text.replace(/\r\n?/g, '\n').trim() : ''
    if (!words) return this.#write('We heard no words. Press Speak to try again, or type.')

    // The app can write in the box while the words are on their way. Then the caret of now is the right one.
    const at = box.value === this.#from.text ? this.#from.end : box.selectionEnd
    if (box.value !== this.#from.text) this.#from = { text: box.value, start: at, end: at }
    const before = box.value.slice(0, at), after = box.value.slice(at)
    const start = `${before}${before && !/\s$/.test(before) ? ' ' : ''}${words}`
    this.#change(box, start + (after && !/^[\s.,;:!?)]/.test(after) ? ' ' : '') + after, start.length)
    this.#spoken = box.value
    const says = checkWords(unsure)
    this.#write(says, this.#takeOut)
    const over = box.value.length - Number(this.#writing!.getAttribute('max') || NaN)
    if (over > 0) this.#voice.say(() => [...says, ` Characters too many: ${over}.`])
  }

  #undo(): void {
    const box = this.#box!, { text, start, end } = this.#from
    if (box.value !== this.#spoken) return this.#leave() // an app changed them, and sent no event
    if (isShut(box)) return this.#leave(`${shut}.`)
    this.#leave()
    this.#change(box, text, start, end)
    this.#voice.say(() => ['Taken out.'])
  }

  /** Changes the text as when a person writes, so that the count, the draft and the app know it. */
  #change(box: HTMLTextAreaElement, text: string, start: number, end = start): void {
    const active = (this.getRootNode() as Document | ShadowRoot).activeElement ?? document.activeElement
    box.dispatchEvent(new InputEvent('beforeinput', { bubbles: true })) // ubc-writing looks at the draft before a change
    box.setRangeText(text, 0, box.value.length)
    box.setSelectionRange(start, end)
    box.dispatchEvent(new Event('input', { bubbles: true }))
    // The person can be in another field by now. Then the next keys must not come into this box. After a press on a button, Safari
    // has the focus on a part around it, or on the body.
    if (!active || active === document.body || active.contains(box) || active.shadowRoot?.contains(box) || this.#writing!.contains(active)) box.focus()
  }

  /** Tells the app that a person speaks, and gives what the app answered. */
  #ask(recording: Speak['recording'], signal: AbortSignal): Promise<Heard> | undefined {
    let words: Promise<Heard> | undefined
    let isLate = false
    this.send<Speak>('ubc-speak', {
      recording, signal,
      answer: (value) => {
        if (isLate) this.warn('answer was called too late, so the microphone is off. Call it in the listener, before any await.')
        else if (words) this.warn('answer was called two times. The first one counts.')
        else words = Promise.resolve(value) // it can be no promise at all
      },
    })
    isLate = true
    if (!words) this.warn('sent ubc-speak, and no listener called answer, so the microphone is off. Call event.detail.answer(…) in the listener, with a promise of { text }.')
    return words
  }

  #tick(): void {
    // The app can hide the box or close its dialog. A microphone that nobody sees must not stay on.
    if (!this.checkVisibility() || !this.#box?.isConnected) return this.#leave()
    const seconds = Math.floor(this.#mic!.seconds())
    setText(this.#time, `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`)
    const bar = this.#wave.firstElementChild as HTMLElement
    bar.style.blockSize = `${Math.min(1, 1.2 * Math.sqrt(this.#mic!.level())) * 100}%` // a voice is quiet for a meter, so the root makes it larger
    this.#wave.append(bar) // the newest is last
  }
}
