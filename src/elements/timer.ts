import { UbcElement, setText, type Setting } from '../base.ts'
import { makeVoice } from '../announce.ts'
import { figures, inWords, makeClock, readTime, warningsFor } from '../clock.ts'
import type { Words } from '../language.ts'
import { quietButton } from '../quiet.ts'

export type TimerTime = { now: string; ends: string; total?: number } | { now: string; left: number; total?: number }

type FocusBelow = { part: Element; distance: number }

const minute = 60_000
const timeSettings = ['ends', 'now', 'left', 'total']
const key = 'ubc-timer-hidden'
/** The height that the strip covers, and more. theme.css keeps it free for what gets the focus. A browser scrolls only to the small
 * input of a choice, so `extra` has room for a label of three lines and its ring. */
const room = '--ubc-timer-room'
const extra = 48
/** Longer than any page is open, in ms. */
const long = 1e12
/** The words that a setting can have. */
const choices = { look: ['clock', 'line', 'sentence'], finish: ['large', 'quiet'], exception: ['live', 'essential', 'open'] }

/** Whether the person hid the time, in every timer of this visit. */
let isHidden = false
/** The browser can keep nothing for this page. Then the choice is only for this page. */
const inStorage = (use: (storage: Storage) => void) => { try { use(sessionStorage) } catch {} }

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string) => Object.assign(document.createElement(tag), { className })

/**
 * The time that is left, for a class activity or a quiz. The clock of the server decides, so a wrong clock on the computer changes nothing.
 *
 * At the end it only says so. It sends no form, and locks no field: the app decides what closes.
 * A paragraph inside it, such as "Your time ends at 11:05 am.", shows while the time runs, and before the script loads. A form always shows.
 * Put `data-ubc-more` on the button of the app for more time. The warnings then name it, and it becomes the main button in the last minute.
 * @element ubc-timer
 * @attr {string} ends - When the time ends, with a zone: "2027-01-14T19:05:00Z".
 * @attr {string} now - The time of the server when it made the page. Give it with `ends`.
 * @attr {number} left - The seconds that are left, for a timer that is paused. Then leave out `ends`.
 * @attr {number} total - The whole time, in seconds. The line needs it.
 * @attr {"clock"|"line"|"sentence"} look - The default is "clock" in a `<ubc-stage>`, and "line" on other pages.
 * @attr {"large"|"quiet"} finish - How large "Time is up" is on a stage. The default is "large".
 * @attr {"live"|"essential"|"open"} exception - Why there is no form for more time. "open": nothing closes at the end.
 *   "live" and "essential" are the exceptions of WCAG 2.2.1: a real-time event, or a limit that the activity cannot be without.
 * @fires {CustomEvent<{}>} ubc-time-ask - The page shows again, or the computer slept. Get the time from your server, and set `time`.
 * @fires {CustomEvent<{}>} ubc-time-up - The time ended while the page was open.
 * @fires {CustomEvent<null>} ubc-refit - The timer needs more or less space than before. `<ubc-stage>` uses this.
 * @slot - The end in words, and forms.
 * @slot up - Words for after the end. Write them with `hidden`: the timer shows them at the end.
 */
export class UbcTimer extends UbcElement {
  static tag = 'ubc-timer'
  static observedAttributes = [...timeSettings, 'look', 'finish', 'exception']
  // The settings, as properties. `define` makes them from the attributes.
  declare ends: Setting
  declare now: Setting
  declare left: Setting<number>
  declare total: Setting<number>
  declare look: 'clock' | 'line' | 'sentence' | null | undefined
  declare finish: 'large' | 'quiet' | null | undefined
  declare exception: 'live' | 'essential' | 'open' | null | undefined
  // The forms and paragraphs belong to the page, so theme.css styles them.
  // The element has no box of its own, so the strip can stay at the top of the whole page. An open menu of ubc-app goes over it.
  // A quiet button of the app takes the colour of the strip while it is in it. The line is a border, which forced colours keep.
  static styles = `
    :host { display: contents }
    .strip {
      position: relative;
      margin-block-end: 0.75rem;
      border-block-end: 1px solid var(--ubc-color-line);
      background: var(--ubc-timer-background, var(--ubc-color-page));
      color: var(--ubc-timer-text, var(--ubc-color-text));
    }
    .stays { position: sticky; z-index: 5; inset-block-start: 0 }
    .stays button { scroll-margin-block-start: calc(-1 * var(--ubc-timer-room, auto)) } /* it is in the room that the page keeps free, so the page need not move. With no room, this is 0 */
    .below { margin-block-end: var(--ubc-space-4) }
    .line { --size: var(--ubc-timer-line-size, 0.5rem); block-size: var(--size); border: solid var(--ubc-timer-line, var(--ubc-color-action)); border-width: var(--size) 0 0 }
    :host(:state(last)) .line { --size: calc(1.5 * var(--ubc-timer-line-size, 0.5rem)) }
    :host(:state(paused)) .line { border-width: min(2px, var(--size) / 2); border-inline-start: 0 }
    .row { display: flex; flex-wrap: wrap; align-items: baseline; align-content: center; column-gap: 0.6rem; min-block-size: 3.75rem; font-weight: 600 }
    .figures, :host(:state(up)) .words { font-size: var(--ubc-timer-size, 1.875rem); font-weight: var(--ubc-timer-weight, 750); font-variant-numeric: tabular-nums; line-height: 1.1 }
    :host(:state(last)) .figures { font-weight: calc(var(--ubc-timer-weight, 750) + 100) }
    ${quietButton}
    button { margin-inline: auto -0.5rem; padding-inline: 0.5rem; border-color: transparent; font-weight: inherit; text-decoration: underline; text-underline-offset: 0.2em }
    :host(:state(up)) button:not(:focus) { display: none }
    :focus-visible { outline-color: currentColor }
    .in { --ubc-button-quiet-text: currentColor }
    @media print { .strip, .in { position: static; margin: 0 !important; padding: 0 !important } }

    /* "clock" on a page: large, with the parts of the app. When the page scrolls past it, it is the strip above, and .below keeps its room. */
    .clock-on-page { margin-block-end: 0; border-color: transparent }
    .clock-on-page, .clock-on-page ~ .below { overflow-anchor: none } /* the browser keeps the page in its place by what is after them */
    :is(.clock-on-page, .look-sentence) .line { display: none }
    .clock-on-page .in { container-type: inline-size; padding-inline: 1.5rem }
    .clock-on-page ~ .below { margin-block-end: 1.75rem; overflow: clip }
    /* The colours of the header. The words of the app in it are light in the light scheme too. */
    @media not print {
      :host(:state(clock)) { --_ubc-back: light-dark(var(--ubc-color-text), var(--ubc-color-surface)); --_ubc-ink: light-dark(var(--ubc-color-page), var(--ubc-color-text)) }
      .clock-on-page { --ubc-color-page: var(--_ubc-back); --ubc-color-text: var(--_ubc-ink) }
      .clock-on-page .in {
        color-scheme: dark;
        --ubc-color-action: currentColor;
        --ubc-color-focus: var(--ubc-timer-text, var(--ubc-color-text));
        --ubc-control-edge: currentColor;
        --ubc-button-background: var(--ubc-timer-text, var(--ubc-color-text));
        --ubc-button-text: var(--ubc-timer-background, var(--ubc-color-page));
      }
    }
    @media print { .clock-on-page ~ .below { block-size: auto !important } }
    .face .in { padding-block: 1rem }
    .face .row { column-gap: 0.5rem }
    .face .figures { flex-basis: 100%; font-size: min(4.8 * var(--ubc-timer-size, 1.875rem), 27cqi); font-weight: calc(var(--ubc-timer-weight, 750) - 250); letter-spacing: -0.03em; line-height: 1; white-space: nowrap }
    .face .long { font-size: min(4.8 * var(--ubc-timer-size, 1.875rem), 21cqi) }
    :host(:state(last)) .face .figures { font-weight: calc(var(--ubc-timer-weight, 750) + 50) }
    :host(:state(paused)) .face .figures { opacity: 0.72 }
    .face .words { flex-basis: 100%; margin-block: 0.25rem 0.75rem; font-size: 1.25rem; line-height: 1.1 }
    :host(:state(up)) .face .words { margin-block-end: 0.5rem; font-size: calc(1.6 * var(--ubc-timer-size, 1.875rem)); letter-spacing: -0.02em }
    .face ::slotted(*) { font-weight: 400 }
    .face ::slotted(form), .look-sentence ::slotted(form) { margin-block-end: 0 !important } /* its buttons have their own space */
    .face ::slotted(:not(form, button)) { min-inline-size: 100% }
    .face button { margin-inline: -0.5rem 0 }

    /* "sentence": the words of the app, then ours: .lead, .figures and .words. The keyboard finds the parts in this order too: only the paragraph goes first. */
    .lead:empty { display: none }
    .look-sentence { border: 0 }
    .look-sentence ~ .below { margin: 0 }
    .look-sentence .row { --_ubc-size: calc(var(--ubc-timer-size, 1.875rem) * 11 / 15); column-gap: calc(0.27 * var(--_ubc-size)); min-block-size: 0; font-weight: 400; line-height: 1.35 }
    .look-sentence :is(.lead, .figures, .words), :host(:state(up)) .look-sentence .words, .look-sentence .row ::slotted(:not(form, button)) { font-size: var(--_ubc-size); line-height: inherit } /* and not the buttons */
    :host(:state(last)) .look-sentence :is(.row, .figures), .look-sentence .figures { font-weight: var(--ubc-timer-weight, 750) }
    .look-sentence .row ::slotted(:not(form, button)) { order: -1; margin: 0 !important }
    .news .row ::slotted(p) { display: none !important } /* the old end is not beside "1 minute added." */
    .look-sentence button { margin-inline: -0.5rem 0; font-size: 1rem; font-weight: 600 }
    /* On a page: the buttons are on their own line. */
    .sentence-on-page { margin-block-end: 1.75rem }
    .sentence-on-page .row::after { content: ""; order: 1; flex-basis: 100%; block-size: 0.5rem }
    .sentence-on-page button, .sentence-on-page ::slotted(:is(form, button)) { order: 2 }
    .look-sentence ::slotted(:is(form, button)) { margin-inline-end: 0.5rem }
    :host(:state(up)) .sentence-on-page .words { font-size: calc(1.2 * var(--ubc-timer-size, 1.875rem)); font-weight: 400; letter-spacing: -0.02em; line-height: 1.15 }
    /* The space around the words is taken from the space around the strip, so nothing on the page moves in the last minute. */
    .look-sentence.stays { margin-block: -0.6rem calc(1.15rem - 2px); padding-block: 0.6rem; border-block-end: 2px solid }
    /* On a stage, it is a part of the question, with its colours. */
    .sentence-on-stage { margin-block-end: 0; --ubc-color-page: transparent; --ubc-color-text: currentColor }
    .sentence-on-stage .in { container-type: inline-size; padding-block-start: 0.35em }
    .sentence-on-stage .row { --_ubc-size: max(24px, 1.15 * var(--ubc-stage-size, var(--ubc-text-m))); line-height: 1.2 }
    .sentence-on-stage button { min-block-size: 0; margin: -0.5rem -0.5rem -0.5rem auto; font-size: 20px }
    :host(:state(large)) .look-sentence .words { margin-block-end: 0.12em; font-size: 16.3cqi; letter-spacing: -0.04em; line-height: 1 }
    @media (width >= 48rem) and (height >= 30rem) {
      :host(:state(large)) .look-sentence .in { padding-block: 0 }
      /* It becomes smaller when the stage is full: 60px where the answers have their least size, 24px. */
      :host(:state(large)) .look-sentence .words { font-size: min(16.3cqi, 30vh, 8 * var(--ubc-stage-size, var(--ubc-text-m)) - 132px) }
      .look-sentence.alone, .look-sentence.alone .in { display: grid; align-content: center }
      .look-sentence.alone .in { padding-inline: 6vw }
      .look-sentence.alone .row { --_ubc-size: min(12cqi, 24vh); letter-spacing: calc(-0.035 * var(--_ubc-size)); line-height: 1.04 }
      .look-sentence.alone button { position: absolute; inset: auto auto 2.4vh 6vw; margin: 0 -0.5rem; letter-spacing: normal }
    }
    /* In a small window it is above the band of the question. */
    @media (width < 48rem) or (height < 30rem) {
      .sentence-on-stage { --ubc-color-page: inherit; --ubc-color-text: inherit }
      .sentence-on-stage .in { padding: 1.5rem 1.25rem 0 }
      .sentence-on-stage button { min-block-size: 2.75rem; margin: 0; padding-inline: 0 }
    }
  `
  #line = make('div', 'line')
  #figures = make('span', 'figures')
  #words = make('span', 'words')
  /** The words before the figures, in a sentence. */
  #lead = make('span', 'lead')
  #button = make('button', '')
  /** It stays at the top of the page. The line is as wide as the strip, and the rest is as wide as the content of the page. */
  #strip = make('div', 'strip')
  #inStrip = make('div', 'in')
  #row = make('div', 'row')
  #below = make('div', 'below')
  #parts = document.createElement('slot')
  #atEnd = Object.assign(document.createElement('slot'), { name: 'up' })
  #voice = makeVoice('status')
  #states = this.attachInternals().states
  /** Counts down from `long` since the server's `now`. So a new end alone still counts from there, also after the end or a sleep. */
  #sinceNow = makeClock(() => this.#ask())

  #time: TimerTime | undefined
  /** The time settings changed, so the next drawing reads the attributes. */
  #hasNewAttributes = true
  /** What was left at the server's `now`, in ms. */
  #atNow = 0
  #isRunning = false
  /** The whole time in ms, as well as we know it. `#total` is the one that the app gave. */
  #whole = 0
  #total: number | undefined
  /** The warnings that are still to come, in ms before the end. */
  #warnings: number[] = []
  #isUp = false
  /** "1 minute added", for 4 s. */
  #news = ''
  #newsTimer: ReturnType<typeof setTimeout> | undefined
  #tick: ReturnType<typeof setTimeout> | undefined
  #asked = -Infinity
  /** What decides how much room the timer needs. */
  #needs = ''
  /** The page around the timer is new, or has another size. */
  #isMoved = true
  #stays = false
  /** Not the large clock. */
  #isStrip = true
  /** The page scrolled past the large clock, so its strip shows. */
  #isPast = false
  #scrolled: IntersectionObserver | undefined
  /** The height of the large clock, also while its strip shows. */
  #tall = 0
  #sizes = new ResizeObserver(() => this.#move())
  #listening: AbortController | undefined

  constructor() {
    super()
    const row = this.#row
    row.lang = 'en'
    this.#figures.role = 'timer'
    this.#figures.ariaLive = 'off'
    this.#button.type = 'button'
    this.#button.addEventListener('click', () => {
      isHidden = !isHidden
      inStorage((storage) => isHidden ? storage.setItem(key, '1') : storage.removeItem(key))
      for (const each of this.#all()) each.changed()
      this.changed()
    })
    row.append(this.#lead, this.#figures, this.#words, this.#button)
    this.#inStrip.append(row, this.#atEnd)
    this.#strip.append(this.#line, this.#inStrip, this.#voice.region)
    this.#below.append(this.#parts)
    this.shadowRoot.append(this.#strip, this.#below)
    this.shadowRoot.addEventListener('slotchange', () => this.changed())
  }

  connectedCallback(): void {
    super.connectedCallback()
    inStorage((storage) => { isHidden = storage.getItem(key) !== null })
    this.#listening = new AbortController()
    const { signal } = this.#listening
    const wake = () => {
      this.#ask()
      this.changed()
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) wake() }, { signal })
    visualViewport!.addEventListener('resize', () => this.#move(), { signal }) // the keyboard of a phone changes only this one
    for (const each of [this.#strip, this.#below]) this.#sizes.observe(each)
    this.#isMoved = true
    this.addEventListener('focusout', () => { if (this.#stays && this.matches(':state(up)')) this.#move() }, { signal })
    addEventListener('pageshow', (event) => { if (event.persisted) wake() }, { signal })
  }

  disconnectedCallback(): void {
    this.#listening?.abort()
    clearTimeout(this.#tick)
    clearTimeout(this.#newsTimer)
    this.#news = ''
    this.#voice.stop()
    this.#sizes.disconnect()
    this.#scrolled?.disconnect()
    this.#stays = this.#isPast = false
    document.documentElement.style.setProperty(room, '')
    for (const each of this.#all()) each.#move() // the next one can stay now
  }

  attributeChangedCallback(name: string, before: string | null, after: string | null): void {
    if (before !== after && timeSettings.includes(name)) this.#hasNewAttributes = true
    super.attributeChangedCallback(name, before, after)
  }

  /** Sets `now`, `ends` or `left`, and `total` together. An end that is later says "1 minute added". */
  get time(): TimerTime | undefined { return this.#time }
  set time(value: TimerTime) {
    if (this.#take(value ?? {})) this.#hasNewAttributes = false
    this.changed()
  }

  /** The timers of the page, in order. */
  #all(): UbcTimer[] {
    return [...document.querySelectorAll<UbcTimer>(UbcTimer.tag)]
  }

  #left(): number {
    const passed = long - this.#sinceNow.left()
    return this.#isRunning ? Math.max(0, this.#atNow - passed) : this.#atNow
  }

  /** Starts from a new time. It returns false when the time is wrong, and then the old one goes on. */
  #take(time: TimerTime): boolean {
    const read = readTime(time)
    if (typeof read !== 'object') {
      this.warn(read ?? 'has no time: give now and ends, or left.')
      return false
    }
    const old = this.#time
    const before = this.#left()
    const wasRunning = this.#isRunning
    if (!old || time.now !== old.now) this.#sinceNow.set(long, true)
    this.#time = time
    this.#atNow = read.left
    this.#isRunning = read.isRunning
    this.#total = read.total ?? this.#total
    const left = this.#left()
    this.#whole = Math.max(this.#total ?? (before ? this.#whole : 0), left)

    // The server gives both ends, so what is added is exact. A pause has no end, but then the time that is left is exact.
    const end = (each: TimerTime) => Date.parse((each as { ends: string }).ends)
    const moved = old ? end(time) - end(old) : 0
    const added = Number.isNaN(moved) ? left - before : moved
    const isMore = before > 0 && added >= 5000 && wasRunning === this.#isRunning
    if (isMore) {
      this.#news = `${inWords(added)} added`
      const said = [`${this.#news}.`]
      this.#voice.say(() => said)
      clearTimeout(this.#newsTimer)
      this.#newsTimer = setTimeout(() => {
        this.#news = ''
        this.changed()
      }, 4000)
    } else if (before && left && wasRunning && !this.#isRunning) {
      this.#news = ''
      this.#voice.say(() => this.#isRunning ? [] : ['Paused.'])
    } else if (old && !before && left >= 5000) {
      // After the end nobody can say how much was added: one server counts from the old end, and another from now.
      this.#voice.say(() => [`${inWords(this.#left())} left.`])
    }
    // A correction does not say a warning again.
    const from = before && !isMore ? before : left
    this.#warnings = warningsFor(this.#whole).filter((warning) => warning < from)
    if (!old) this.#isUp = !left // the page opened after the end, so that is not news
    return true
  }

  /** One waking can be reported in three ways, and one of them after the next look at the clock. */
  #ask(): void {
    const now = Date.now()
    if (Math.abs(now - this.#asked) < 2000) return
    this.#asked = now
    queueMicrotask(() => this.send('ubc-time-ask', {}))
  }

  protected render(): void {
    clearTimeout(this.#tick)
    const focus = this.#focusBelow()
    if (this.#hasNewAttributes) {
      this.#hasNewAttributes = false
      this.#take({ now: this.now, ends: this.ends, left: this.left, total: this.total } as TimerTime)
    }
    const isOnStage = this.closest('ubc-stage') !== null
    const [chosenLook, finish] = Object.entries(choices).map(([name, words]) => {
      const word = this.getAttribute(name)
      if (word === null || words.includes(word)) return word
      this.warn(`has a ${name} that it does not know: ${name} is "${words.join('", "')}".`)
      return null
    })
    const look = chosenLook ?? (isOnStage ? 'clock' : 'line')
    this.#strip.hidden = !this.#time
    if (!this.#time) return
    if (!isOnStage && this.#whole < 20 * 60 * minute && !this.exception && !this.querySelector('form, [data-ubc-more]'))
      this.warn('has no form for more time (WCAG 2.2.1). Add one, or exception="open" when nothing closes at the end. "live" and "essential" are only for the two exceptions there.')

    const left = this.#left()
    const isRunning = this.#isRunning
    const isUp = !left
    const isNewlyUp = isUp && !this.#isUp
    this.#isUp = isUp
    const isLast = !isUp && isRunning && left <= minute && this.#whole > minute
    const isHid = isHidden && !isUp
    const due = this.#warnings.filter((warning) => warning >= left)
    if (isNewlyUp) this.#voice.say(() => ['Time is up.'])
    else if (due.length && isRunning) {
      this.#warnings = this.#warnings.filter((warning) => warning < left)
      this.#voice.say(() => this.#warning(due.at(-1)!))
    }

    const states = { clock: look === 'clock', line: look === 'line', sentence: look === 'sentence', last: isLast, paused: !isUp && !isRunning, up: isUp, hid: isHid, large: isUp && isOnStage && finish !== 'quiet' }
    for (const [state, isOn] of Object.entries(states)) this.#states[isOn ? 'add' : 'delete'](state)

    this.#figures.hidden = isUp || isHid
    setText(this.#figures, figures(left))
    this.#figures.ariaLabel = `${inWords(left)} left`
    this.#line.hidden = this.#figures.hidden || !this.#total
    this.#line.style.inlineSize = `${left / this.#whole * 100}%`
    const said = isUp ? 'Time is up' : this.#news || (isLast ? 'Last minute' : isHid ? 'Time hidden' : isRunning ? 'left' : 'Paused')
    const isSentence = look === 'sentence' && !this.#figures.hidden
    setText(this.#lead, !isSentence || said === 'left' ? '' : said === 'Paused' ? 'Paused, with' : `${said}.`)
    setText(this.#words, isSentence ? 'left.' : look === 'sentence' ? `${said}.` : said)
    setText(this.#button, isHid ? 'Show the time' : 'Hide the time')

    for (const part of this.#atEnd.assignedElements() as HTMLElement[]) if (isUp || !part.matches(':focus-within')) part.hidden = !isUp
    this.#figures.classList.toggle('long', this.#figures.textContent!.length > 5)
    this.#putParts()

    if (isRunning && !isUp) this.#tick = setTimeout(() => this.changed(), left % 1000 || 1000)
    const needs = `${Object.values(states)}${said}${this.#figures.textContent!.length}`
    const isOther = needs !== this.#needs
    this.#needs = needs
    if (isOther || this.#isMoved) this.#put(look, isOnStage, focus)
    if (isOther) this.send('ubc-refit', null)
    if (isNewlyUp) this.send('ubc-time-up', {})
  }

  #move(): void {
    this.#isMoved = true
    this.changed()
  }

  /** Puts the parts of the app in their place. When the timer is not a strip, that is the row, before "Hide the time". */
  #putParts(isStrip = this.#isStrip): void {
    this.#isStrip = isStrip
    const has = (state: string) => this.matches(`:state(${state})`)
    // The button for more time is in the strip when it matters, and it does not leave under a person who is on it.
    const isInStrip = this.querySelector('[data-ubc-more]') && (has('last') || has('up') || (this.#parts.parentElement === this.#inStrip && this.querySelector(':focus')))
    const place = isStrip ? isInStrip ? this.#inStrip : this.#below : has('up') ? this.#inStrip : this.#row
    if (this.#parts.parentElement !== place) place.insertBefore(this.#parts, place === this.#row ? this.#button : null)
  }

  /** Puts the strip at the edges of the window, when nothing of the page is beside it. A width of 100vw would be too wide by a
   * scrollbar. Then it finds whether the strip can stay: it must leave three quarters of the window, and 30rem, for the page. */
  #put(look: string, isOnStage: boolean, focus: FocusBelow | undefined): void {
    this.#isMoved = false
    const parent = this.parentElement
    // A timer can be in the form of the answers. Then its button for more time sends them too.
    const page = parent?.localName === 'form' ? parent.parentElement : parent
    const area = !isOnStage && (page === document.body ? page
      : page?.localName === 'ubc-app' && !page.querySelector(':scope > [slot="aside"]') && page.shadowRoot?.querySelector('[part="content"]')) || this.#below
    const root = document.documentElement
    const [strip, below] = [this.#strip, this.#below]
    const inner = below.getBoundingClientRect()
    const isClock = look === 'clock' && !isOnStage
    const isSentence = look === 'sentence'
    strip.className = `strip look-${look} ${look}-on-${isOnStage ? 'stage' : 'page'}${this.matches('ubc-stage:not(:has(> :not([slot="timer"], [slot="side"], [slot="aside"], [hidden]))) > *') ? ' alone' : ''}${isSentence && this.#news && !this.querySelector('p :is(a, button, input)') ? ' news' : ''}`
    strip.style.blockSize = below.style.blockSize = ''
    if (!isClock) this.#tall = 0
    else if (this.#tall) {
      // It measures the clock large and thin. So the page does not move, the two have no height, and .below has all of it.
      strip.style.blockSize = '0'
      below.style.blockSize = `${this.#tall}px`
    }
    this.#putParts(!isSentence)
    const outer = area.getBoundingClientRect()
    const above = parseFloat(getComputedStyle(area).paddingTop)
    const [left, right] = [inner.left - outer.left, outer.right - inner.right]
    // With nothing above it, it goes up to the header. A sentence is ordinary words of the page.
    const was = parseFloat(strip.style.marginTop) || 0
    const top = !isSentence && strip.getBoundingClientRect().top - was - outer.top - above < 1 ? above : 0
    strip.style.marginTop = top ? `${-top}px` : ''
    strip.style.marginRight = `${-right}px`
    strip.style.marginLeft = `${-left}px`
    // A strip that is only as wide as the content brings its own space.
    this.#inStrip.style.paddingInline = area === below ? '' : `${left}px ${right}px`
    const windowHeight = visualViewport!.height
    // Two strips would cover each other, so only the first timer that shows can stay.
    const first = this.#all().find((each) => !each.closest('ubc-stage') && each.#strip.getClientRects().length > 0)
    // A sentence stays in the last minute only, or as long as a person is on a button in it.
    const canStay = first === this && (!isSentence || this.matches(':state(last)') || (this.#stays && this.matches(':focus-within')))
    strip.classList.toggle('stays', canStay)
    const { height } = isClock ? this.#inStrip.getBoundingClientRect() : strip.getBoundingClientRect()
    const stays = canStay && windowHeight >= Math.max(4 * height, 30 * parseFloat(getComputedStyle(root).fontSize))
    strip.classList.toggle('stays', stays)
    if (!first || first === this) root.style.setProperty(room, stays ? `${height + extra}px` : '')
    this.#scrolled?.disconnect()
    if (isClock) this.#showClock(stays, height)
    if (stays !== this.#stays) {
      this.#stays = stays
      for (const each of this.#all()) if (each !== this) each.#move()
    }
    // A browser can move the page itself when something in it grows, and it does that after this frame.
    if (stays && focus) requestAnimationFrame(() => this.#uncover(focus))
  }

  /** Shows the large clock, or its strip of this height when the page scrolled past it. Together with .below, the two have the
   * same height, so the page does not move, and the one starts where the other ends. */
  #showClock(stays: boolean, height: number): void {
    const { classList, style } = this.#strip
    const below = this.#below.style
    const isPast = stays && this.#isPast
    classList.add('face')
    this.#putParts(false)
    const tall = this.#inStrip.getBoundingClientRect().height
    style.blockSize = below.blockSize = ''
    if (isPast) {
      classList.remove('face')
      this.#putParts(true)
      below.blockSize = `${tall - height}px`
    } else classList.remove('stays')
    // The large clock changed above what the person reads. Safari does not keep the page in its place.
    if (isPast && !CSS.supports('overflow-anchor', 'auto')) scrollBy({ top: tall - this.#tall, behavior: 'instant' })
    this.#tall = tall
    if (!stays) return
    // It looks at the end of the clock, and at all of the page below: a page can go from the top to the end in one step.
    this.#scrolled = new IntersectionObserver(([entry]) => {
      if (this.#isPast === !entry!.isIntersecting) return
      this.#isPast = !this.#isPast
      this.#move()
    }, { rootMargin: `${-Math.floor(height)}px 0px 1000000px` })
    this.#scrolled.observe(this.#below)
  }

  /** The part of the page with the focus, when it is not wholly under the strip, and how far below the strip it starts. */
  #focusBelow(): FocusBelow | undefined {
    const part = document.activeElement
    if (!part || part === document.body || this.contains(part)) return undefined
    const bottom = Math.max(0, this.#strip.getBoundingClientRect().bottom)
    const box = part.getBoundingClientRect()
    return box.bottom > bottom ? { part, distance: box.top - bottom } : undefined
  }

  /** The strip grew. The page scrolls by as much as the strip came over the part with the focus. The browser would do this
   * only when the focus moves. In a tall field, the line that a person writes in stays in sight too. */
  #uncover({ part, distance }: FocusBelow): void {
    if (part !== document.activeElement) return
    const now = part.getBoundingClientRect().top - this.#strip.getBoundingClientRect().bottom
    const hidden = Math.min(distance, extra) - now
    if (hidden > 0) scrollBy({ top: -hidden, behavior: 'instant' })
  }

  /** The words are asked for when they are said. In a tab that was in the background, that can be much later. */
  #warning(due: number): Words {
    const left = this.#left()
    const words = `${inWords(due - left < 2000 ? due : left)} left.`
    const more = this.querySelector('[data-ubc-more]')
    return more ? [`${words} To get more time, press “`, { theirs: more.textContent!.trim() }, '”.'] : [words]
  }
}
