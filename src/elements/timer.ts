import { UbcElement, setText, type Setting } from '../base.ts'
import { makeVoice } from '../announce.ts'
import { figures, inWords, makeClock, readTime, warningsFor } from '../clock.ts'
import type { Words } from '../language.ts'
import { quietButton } from '../quiet.ts'

export type TimerTime = { now: string; ends: string; total?: number } | { now: string; left: number; total?: number }

type FocusBelow = { part: Element; distance: number; stripBottom: number }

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
  // The look "sentence", and "clock" on a page, have no styles yet: they draw as "line".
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
    .time { display: contents }

    /* The looks "clock" and "line" on a stage. A "tall" part is a clock, or a timer alone in the window. "across" is a line at the top.
       Their sizes follow the window, so --ubc-timer-size and --ubc-timer-line-size are for a page only.
       The first rules are also for a small window, where a stage is an ordinary page. */
    :host(:is(:state(tall), :state(across))) {
      display: block;
      position: relative;
      isolation: isolate;
      container-type: inline-size;
      padding: 1.25rem;
      background: var(--ubc-timer-background, var(--ubc-color-page));
      color: var(--ubc-timer-text, var(--ubc-color-text));
      outline: 2px solid transparent; /* an edge, in forced colours only */
      outline-offset: -2px;
    }
    /* The colours of the page change places, and in the dark it is a surface. So both have contrast in each theme. */
    :host(:state(tall):state(clock)) {
      background: light-dark(var(--ubc-color-text), var(--ubc-color-surface));
      color: light-dark(var(--ubc-color-page), var(--ubc-color-text));
    }
    :host(:state(tall):state(clock)) :is(.strip, .below) { color-scheme: dark } /* for the buttons of the app */
    :host(:state(line):state(large)) { background: var(--ubc-color-action); color: var(--ubc-color-on-action) }
    .placed { position: static; margin: 0; border: 0; background: none; color: inherit }
    .placed ~ .below { margin: 0; --ubc-button-quiet-text: currentColor }
    .placed button { max-inline-size: none; min-block-size: 44px; margin: 0 -0.5rem; padding-block: 0; font-size: max(20px, 1.5vw); white-space: nowrap }
    .placed .line { position: absolute; z-index: -1; inset: 0 auto auto 0 }

    .tall .row { display: block; min-block-size: 0 }
    .tall :is(.figures, .words) { display: block }
    :host(:state(clock)) .tall .line { display: none }
    /* As wide as its part, for any number of figures. In a part that is low, there is room for the words below. */
    :host .tall .figures { font-size: min(172cqi / var(--_ubc-count), 90cqh - 26vh); line-height: 0.95; letter-spacing: -0.03em; white-space: nowrap }
    :host(:state(clock)) .tall .figures { font-weight: 500 }
    :host(:state(clock):state(last)) .tall .figures { font-weight: 800 }
    :host(:state(clock):state(paused)) .tall .figures { color: color-mix(in srgb, currentColor 75%, transparent) }
    .tall .words { margin-block-start: 1.5vh; font-size: clamp(24px, 10.4cqi, 4vw); line-height: 1.25 }
    :host(:state(up)) .tall .words { margin: 0; font-size: max(24px, min(18cqi, 45cqh)); font-weight: 800; line-height: 1; letter-spacing: -0.03em }
    :host(:state(large)) .tall .words { font-size: max(24px, min(21cqi, 45cqh)) }

    @media (width >= 48rem) and (height >= 30rem) {
      /* The figures are in the middle, and one line of the app below them does not move them. Hide the time is at the bottom. */
      :host(:state(tall)) { --_ubc-foot: calc(2.4vh + 44px); display: grid; grid-template: 1fr auto 1fr / minmax(0, 1fr); container-type: size; padding: 0 2.5vw }
      :host(:state(alone)) { padding-inline: 6vw }
      .tall { grid-row: 2 }
      .tall ~ .below { grid-row: 3; min-block-size: calc(1.25em + 1rem + var(--_ubc-foot)); padding-block: 0.5rem var(--_ubc-foot) }
      .tall button { position: absolute; inset-block-end: 2.4vh }

      /* The line has its place at the top, also when it is thicker. The figures go with its end, and Hide the time is at the other side.
         If there is no room for both, the figures go farther to the right. */
      :host(:state(across)) {
        --_ubc-size: min(6.2vw, 11vh);
        display: grid;
        grid-template: 1fr auto auto / auto minmax(0, 1fr) auto;
        min-block-size: calc(4.8vh + 1.05 * var(--_ubc-size));
        padding: 4.8vh 4vw 0;
      }
      .across, .across :is(.in, .row) { display: contents }
      .across .line { --size: 3.2vh }
      :host(:state(last)) .across .line { --size: 4.8vh }
      :host(:state(paused)) .across .line { border-width: min(0.5vh, var(--size) / 2) }
      .across .time { display: flex; align-items: baseline; gap: 1.6vw; grid-area: 1 / 2 / -1 / 4; place-self: end safe end; margin-inline: 2vw max(0px, (1 - var(--_ubc-share)) * 100vw - 4vw); white-space: nowrap }
      .across.near .time { grid-column: 1 / 3; justify-self: start; justify-content: end; min-inline-size: calc(var(--_ubc-share) * 100vw - 4vw); margin-inline: 0 2vw }
      .across .figures { font-size: var(--_ubc-size); line-height: 1.05; letter-spacing: -0.03em }
      .across .words { font-size: max(24px, min(2.6vw, 4.6vh)) }
      :host(:state(up)) .across .words { font-size: min(5.2vw, 9.2vh); font-weight: 800; letter-spacing: -0.03em }
      .across :is(button, slot), .across ~ .below { display: block; grid-area: 1 / 1; align-self: end }
      .across slot[name] { grid-row: 2 }
      .across button { grid-row: 3; justify-self: start; margin-block-start: -1.1rem }
      .across.near :is(button, slot), .across.near ~ .below { grid-column: 3; justify-self: end; text-align: end }

      /* The large end is a band. */
      :host(:state(across):state(large)) { grid-template: none / minmax(0, 1fr); align-content: center; block-size: 50vh; padding-block: 0 }
      :host(:state(large)) .across :is(.time, button, slot), :host(:state(large)) .across ~ .below { grid-area: auto / 1; justify-self: start; text-align: start }
      :host(:state(large)) .across .words { font-size: min(20vw, 36vh); line-height: 1; letter-spacing: -0.04em }

      /* Alone, the whole window is the line. */
      .tall .line { --size: 0.7vw; block-size: 100%; border-width: 0 var(--size) 0 0; background: var(--ubc-color-surface) }
      :host(:state(paused)) .tall .line { border-width: var(--size) var(--size) var(--size) 0; background: none }
      /* Its end goes behind these words, so they have an edge in the colour of the page. */
      :host(:state(line):not(:state(up))) .tall :is(.words, button), :host(:state(line):not(:state(up))) .tall ~ .below { text-shadow: 0 0 3px var(--ubc-color-page), 0 0 3px var(--ubc-color-page), 0 0 6px var(--ubc-color-page) }
    }
  `
  #line = make('div', 'line')
  /** The figures and the words. */
  #timeLeft = make('span', 'time')
  #figures = make('span', 'figures')
  #words = make('span', 'words')
  #button = make('button', '')
  /** It stays at the top of the page. The line is as wide as the strip, and the rest is as wide as the content of the page. */
  #strip = make('div', 'strip')
  #inStrip = make('div', 'in')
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
  /** The latest `now` of the server, in ms. */
  #now = -Infinity
  /** What was left then, in ms. */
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
  #sizes = new ResizeObserver(() => this.#move())
  #listening: AbortController | undefined

  constructor() {
    super()
    const row = make('div', 'row')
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
    this.#timeLeft.append(this.#figures, this.#words)
    row.append(this.#timeLeft, this.#button)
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
    for (const each of [this, this.#strip, this.#below]) this.#sizes.observe(each)
    this.#isMoved = true
    addEventListener('pageshow', (event) => { if (event.persisted) wake() }, { signal })
  }

  disconnectedCallback(): void {
    this.#listening?.abort()
    clearTimeout(this.#tick)
    clearTimeout(this.#newsTimer)
    this.#news = ''
    this.#voice.stop()
    this.#sizes.disconnect()
    this.#stays = false
    document.documentElement.style.setProperty(room, '')
    for (const each of this.#all()) each.#move() // the next one can stay now
  }

  attributeChangedCallback(name: string, before: string | null, after: string | null): void {
    if (before !== after && timeSettings.includes(name)) this.#hasNewAttributes = true
    super.attributeChangedCallback(name, before, after)
  }

  /** Sets `now`, `ends` or `left`, and `total` together. An end that is later says "1 minute added", when there was still time left, or in a pause. */
  get time(): TimerTime | undefined { return this.#time }
  set time(value: TimerTime) {
    if (this.#take(value ?? {})) this.#hasNewAttributes = false
    this.changed()
  }

  /** The timers of the page, in order. */
  #all(): UbcTimer[] {
    return [...document.querySelectorAll(UbcTimer.tag)].filter((each) => each instanceof UbcTimer) // one can come before it is ready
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
    const end = (each: TimerTime) => Date.parse((each as { ends: string }).ends)
    const old = this.#time
    const before = this.#left()
    const wasRunning = this.#isRunning
    // The server's clock never goes back. An older `now` is an attribute that did not change, or a late answer: its end still counts.
    const now = Date.parse(time.now)
    if (now > this.#now) {
      this.#now = now
      this.#sinceNow.set(long, true)
    }
    this.#time = time
    this.#atNow = read.isRunning ? end(time) - this.#now : read.left
    this.#isRunning = read.isRunning
    this.#total = read.total ?? this.#total
    const left = this.#left()
    this.#whole = Math.max(this.#total ?? (before ? this.#whole : 0), left)

    // The server gives both ends, so what is added is exact. A pause has no end, but then the time that is left is exact.
    const moved = old ? end(time) - end(old) : 0
    const added = Number.isNaN(moved) ? left - before : moved
    const isMore = before > 0 && added >= 5000 && wasRunning === this.#isRunning
    if (isMore) {
      this.#news = `${inWords(added)} added`
      this.#isMoved = true // these words can need another line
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
    const focus = this.#isMoved || !this.#needs.startsWith(`${Object.values(states)}`) ? this.#focusBelow() : undefined // before anything changes
    for (const [state, isOn] of Object.entries(states)) this.#states[isOn ? 'add' : 'delete'](state)

    this.#figures.hidden = isUp || isHid
    setText(this.#figures, figures(left))
    this.#figures.ariaLabel = `${inWords(left)} left`
    this.#line.hidden = this.#figures.hidden || !this.#total
    this.#line.style.inlineSize = `${left / this.#whole * 100}%`
    // On a stage the figures go with the end of the line. Without a line they are at the start, so hidden time does not tell where it is.
    const share = this.#line.hidden ? 0 : left / this.#whole
    if (isOnStage) for (const [name, value] of Object.entries({ share, count: this.#figures.textContent!.length })) this.#strip.style.setProperty(`--_ubc-${name}`, String(value))
    setText(this.#words, isUp ? 'Time is up' : this.#news || (isLast ? 'Last minute' : isHid ? 'Time hidden' : isRunning ? 'left' : 'Paused'))
    setText(this.#button, isHid ? 'Show the time' : 'Hide the time')

    for (const part of this.#atEnd.assignedElements() as HTMLElement[]) if (part.hidden === isUp && (isUp || !part.matches(':focus-within'))) part.hidden = !isUp // each write is a change for the stage
    // The button for more time is in the strip when it matters, and it does not leave under a person who is on it.
    const place = this.querySelector('[data-ubc-more]') && (isLast || isUp || (this.#parts.parentElement === this.#inStrip && this.querySelector(':focus'))) ? this.#inStrip : this.#below
    if (this.#parts.parentElement !== place) place.append(this.#parts)

    if (isRunning && !isUp) this.#tick = setTimeout(() => this.changed(), left % 1000 || 1000)
    const needs = `${Object.values(states)}${this.#words.textContent}${this.#figures.textContent!.length}`
    const isOther = needs !== this.#needs
    this.#needs = needs
    if (isOther || this.#isMoved) this.#put(isOnStage, focus)
    this.#strip.classList.toggle('near', isOnStage && share < 0.5) // Hide the time goes to the other side
    if (isOther) this.send('ubc-refit', null)
    if (isNewlyUp) this.send('ubc-time-up', {})
  }

  #move(): void {
    this.#isMoved = true
    this.changed()
  }

  /** Puts the strip at the edges of the window, when nothing of the page is beside it. A width of 100vw would be too wide by a
   * scrollbar. Then it finds whether the strip can stay: it must leave three quarters of the window, and 30rem, for the page. */
  #put(isOnStage: boolean, focus: FocusBelow | undefined): void {
    this.#isMoved = false
    const parent = this.parentElement
    // A timer can be in the form of the answers. Then its button for more time sends them too.
    const page = parent?.localName === 'form' ? parent.parentElement : parent
    const area = !isOnStage && (page === document.body ? page
      : page?.localName === 'ubc-app' && !page.querySelector(':scope > [slot="aside"]') && page.shadowRoot?.querySelector('[part="content"]')) || this.#below
    const root = document.documentElement
    const [strip, inner] = [this.#strip, this.#below.getBoundingClientRect()]
    strip.classList.remove('placed', 'tall', 'across')
    // On a stage the stage gives it its place. When there is no question and no content, that is nearly the whole window.
    // A tall part fills its place, so it shows how large the place is. It is a grid, but not in the small window in the styles.
    const isPlaced = isOnStage && this.slot === 'timer' && !this.#states.has('sentence')
    if (isPlaced) this.#states.add('tall')
    const isAlone = isPlaced && getComputedStyle(this).display === 'grid' && this.clientWidth > 0.7 * innerWidth && this.clientHeight > 0.55 * innerHeight
    const isTall = isPlaced && (isAlone || this.#states.has('clock'))
    for (const [state, isOn] of Object.entries({ tall: isTall, across: isPlaced && !isTall, alone: isAlone })) this.#states[isOn ? 'add' : 'delete'](state)
    if (isPlaced) strip.classList.add('placed', isTall ? 'tall' : 'across')
    if (isOnStage) {
      strip.classList.remove('stays')
      strip.style.margin = this.#inStrip.style.padding = ''
      return
    }
    const outer = area.getBoundingClientRect()
    const above = parseFloat(getComputedStyle(area).paddingTop)
    const [left, right] = [inner.left - outer.left, outer.right - inner.right]
    // Where the strip starts with no margin, also while it stays at the top. A margin that goes for a moment would scroll the page in Safari.
    const { marginTop, marginBottom } = getComputedStyle(strip)
    const start = inner.top - parseFloat(marginBottom) - strip.getBoundingClientRect().height - parseFloat(marginTop)
    // With nothing above it, it goes up to the header.
    const top = start - outer.top - above < 1 ? above : 0
    strip.style.margin = `${-top}px ${-right}px 0.75rem ${-left}px`
    this.#inStrip.style.padding = `0 ${right}px 0 ${left}px`
    const height = strip.offsetHeight
    const windowHeight = visualViewport!.height
    // Two strips would cover each other, so only the first timer that shows can stay.
    const first = this.#all().find((each) => !each.closest('ubc-stage') && each.#strip.getClientRects().length > 0)
    const stays = first === this && windowHeight >= Math.max(4 * height, 30 * parseFloat(getComputedStyle(root).fontSize))
    strip.classList.toggle('stays', stays)
    if (!first || first === this) root.style.setProperty(room, stays ? `${height + extra}px` : '')
    if (stays !== this.#stays) {
      this.#stays = stays
      for (const each of this.#all()) if (each !== this) each.#move()
    }
    // A browser can move the page itself when something in it grows, and it does that after this frame.
    if (stays && focus) requestAnimationFrame(() => this.#uncover(focus))
  }

  /** The part of the page with the focus, when it is not wholly under the strip, and how far below the strip it starts. */
  #focusBelow(): FocusBelow | undefined {
    const part = document.activeElement
    if (!part || part === document.body || this.contains(part) || part.closest('dialog[open]')) return undefined
    const { bottom } = this.#strip.getBoundingClientRect()
    const box = part.getBoundingClientRect()
    return box.bottom > bottom ? { part, distance: box.top - bottom, stripBottom: bottom } : undefined
  }

  /** The page scrolls by as much as the strip came over the part with the focus, and by no more than the strip grew: the rest is
   * the person, who scrolls. The browser would do this only when the focus moves. In a tall field, the line that a person writes in
   * stays in sight too. */
  #uncover({ part, distance, stripBottom }: FocusBelow): void {
    if (part !== document.activeElement) return
    const [box, strip] = [part.getBoundingClientRect(), this.#strip.getBoundingClientRect()]
    if (box.right <= strip.left || box.left >= strip.right) return
    const hidden = Math.min(Math.min(distance, extra) - (box.top - strip.bottom), strip.bottom - stripBottom)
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
