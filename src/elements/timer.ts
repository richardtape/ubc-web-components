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

/** What a person can press or fill in. theme.css has the same list, for the time before the script comes. */
const controls = 'a, button, input, select, textarea, summary'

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
    .below { display: flow-root; margin-block-end: var(--ubc-space-3) }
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
    .time, .figures-box { display: contents }

    /* The looks "clock" and "line" on a stage: see #place. "placed" is both. "tall" is a column, with the figures over the words.
       "across" is a line at the top. Sizes follow the window here, so --ubc-timer-size and --ubc-timer-line-size are for a page only.
       The first rules are also for a small window, where a stage is an ordinary page. theme.css has the colours of a clock. */
    :host(:state(placed)) {
      --_ubc-word: clamp(24px, 10.4cqi, 4vw); /* the size of "left" */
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
    :host(:state(line):state(large)) { background: var(--ubc-color-action); color: var(--ubc-color-on-action); --ubc-color-focus: var(--ubc-color-on-action) }
    :host(:state(placed)) :is(.strip, .in) { display: contents; color: inherit }
    :host(:state(placed)) .line { position: absolute; z-index: -1; inset: 0 auto auto 0 }
    :host(:state(placed)) .below { margin: 0; --ubc-button-quiet-text: currentColor }
    :host(:state(placed)) button { max-inline-size: none; min-block-size: 44px; margin: 0 -0.5rem; padding-block: 0; font-size: max(20px, 1.5vw); white-space: nowrap }
    :host(:state(placed):state(up)) .words { font-weight: 800; line-height: 1; letter-spacing: -0.03em; white-space: nowrap }
    /* Until a large end, a paragraph and Hide the time keep their room when they go. So no button of the app moves, and the question
       does not. theme.css reads --_ubc-gone. */
    :host(:state(placed):not(:state(large))) { --_ubc-gone: block }
    :host(:state(placed):state(up):not(:state(large))) button:not(:focus) { display: block; visibility: hidden }

    /* A column: the time, the parts of the app, and Hide the time at the bottom. Only the box of the time gives up height, so the app can
       put more in the column. In that box the words take what they need, and the figures get the rest: with a second line of words they
       are smaller, and nothing below them moves. The box is as high for 10:00 as for 9:59, and stays when the time is hidden. */
    :host(:state(tall)) { display: flex; flex-direction: column }
    :host(:state(tall)) .row { display: contents }
    :host(:state(tall)) .time { display: flex; flex-direction: column; justify-content: center; flex: 0 1 calc(0.95 * min(43cqi, 90cqh - 24vh) + 1.5vh + 1.25 * var(--_ubc-word)) }
    :host(:state(tall)) .figures-box { flex: 1 1 0; container-type: size; display: grid; align-content: end }
    :host(:state(tall)) .figures { font-size: min(172cqi / var(--_ubc-count), 105cqh); line-height: 0.95; letter-spacing: -0.03em; white-space: nowrap }
    :host(:state(tall):state(clock)) .figures { font-weight: 500 }
    :host(:state(tall):state(clock):state(last)) .figures { font-weight: 800 }
    :host(:state(tall):state(clock):state(paused)) .figures { color: color-mix(in srgb, currentColor 75%, transparent) }
    :host(:state(tall)) .words { flex: none; margin-block-start: 1.5vh; min-block-size: 1lh; font-size: var(--_ubc-word); line-height: 1.25 }
    :host(:state(tall)) .below, :host(:state(tall)) .in > slot:not([name="up"]) { display: block; order: 1; flex: 1 1 0; padding-block-start: 0.5rem }
    :host(:state(tall)) .below:empty { display: none }
    :host(:state(tall)) button { order: 2; align-self: start }
    :host(:state(tall):state(clock)) .line { display: none }
    :host(:state(tall):state(clock)) :is(.strip, .below) { color-scheme: dark; --ubc-color-focus: var(--ubc-color-text) } /* for the buttons of the app */
    /* "Time is up" fits its part in any font: --_ubc-wide is how wide it is, in em. At a quiet end it is in the box of the time, with
       the words for the end below it. At a large end the box is as high as the words, and the space for the tail of the "p". */
    :host(:state(tall):state(up)) .figures-box { display: none }
    :host(:state(tall):state(up)) .words { align-self: start; margin: 0; font-size: min(18cqi, 95cqi / var(--_ubc-wide, 6)) }
    :host(:state(tall):state(up)) slot[name="up"] { display: block; margin-block-start: 0.5rem }
    :host(:state(tall):state(large)) .time { justify-content: start; flex: 0 1 min(1.15 * 95cqi / var(--_ubc-wide, 6), 82cqh); container-type: size }
    :host(:state(tall):state(large)) .words { font-size: min(95cqi / var(--_ubc-wide, 6), 100cqh / 1.15) }

    @media (width >= 48rem) and (height >= 30rem) {
      :host(:state(tall)) { container-type: size; padding: 1.5vh 2.5vw 2.4vh }
      :host(:state(alone)) { padding-inline: 6vw }
      :host(:state(line):state(large):not(:state(alone))) { block-size: 50vh; padding-inline: 4vw }
      /* With the space above it, as high as Hide the time and the space below it. So the time is in the middle, until the app puts much below it. */
      :host(:state(tall))::before { content: ""; flex: 1 1000 calc(44px + 0.9vh) }
      :host(:state(tall):state(large))::before { flex-basis: 0 }

      /* The strip has one height, also when the line is thicker. theme.css has the same height, for the time before the script comes.
         What the app puts in it can make it higher. */
      :host(:state(across)) {
        --_ubc-size: min(6.2vw, 11vh);
        --_ubc-word: max(24px, min(2.6vw, 4.6vh));
        display: grid;
        grid-template: 1fr auto / auto minmax(0, 1fr) auto;
        min-block-size: calc(4.8vh + 1.05 * var(--_ubc-size));
        padding: 4.8vh 4vw 0;
      }
      :host(:state(across)) .line { --size: 3.2vh }
      :host(:state(across):state(last)) .line { --size: 4.8vh }
      :host(:state(across):state(paused)) .line { border-width: min(0.5vh, var(--size) / 2) }
      :host(:state(across)) .row { display: contents }

      /* The parts of the app and Hide the time are at the right. They are at the left while the line ends in the right half ("far"), and
         always when the app has a control in the timer ("still"). */
      :host(:state(across)) .below, :host(:state(across)) .in > slot:not([name="up"]) { display: block; grid-area: 1 / 3; place-self: end; max-inline-size: 28vw; text-align: end }
      :host(:state(across)) button { grid-area: 2 / 3; justify-self: end; margin-block-start: -1.1rem }
      :host(:state(across)) :is(.far, .still) :is(.in > slot:not([name="up"]), button), :host(:state(across)) :is(.far, .still) ~ .below { grid-column: 1; justify-self: start; text-align: start }
      :host(:state(across)) .still > .in > slot:not([name="up"]), :host(:state(across)) .still ~ .below { max-inline-size: 40vw }
      :host(:state(across)) .still button { margin-block-start: -0.5rem } /* a button of the app is above it */

      /* The word "left" ends where the line ends, and other words begin where "left" begins. So they do not move the figures.
         Left half: the box of the figures goes from the edge of the page to the word. With 40% left, the line ends 40vw from the edge of
         the window, so the box is 40vw, less 4vw for the edge of the page, 1.6vw for the gap and the 1.5em of "left".
         Right half: the box of the words goes from there to the other edge. With 84% left, the line ends 16vw from the edge of the
         window, so the box is 16vw, less 4vw, and the 1.5em of "left".
         0.62em is the room for one letter. "Last minute" has 11 of them, 6.8em, and the box of the words is never smaller in the right half.
         If there is no room, first the empty space goes, and then long words get a second line, over the first. */
      :host(:state(across)) .time { display: flex; align-items: last baseline; gap: 1.6vw; grid-area: 1 / 1 / -1 / 3; align-self: end; margin-inline-end: 2vw }
      :host(:state(across)) .figures-box { display: block; flex: 0 1000 calc(var(--_ubc-share) * 100vw - 4vw - 1.6vw - 1.5 * var(--_ubc-word)); min-inline-size: max-content; text-align: end }
      :host(:state(across)) .figures-box:has([hidden]) { display: none }
      :host(:state(across)) .figures { font-size: var(--_ubc-size); line-height: 1.05; letter-spacing: -0.03em; white-space: nowrap }
      :host(:state(across)) .words { flex: 0 1 calc(0.62em * var(--_ubc-letters)); font-size: var(--_ubc-word) }
      :host(:state(across)) :is(.far, .still) .time { grid-column: 2 / -1; justify-content: end; margin-inline: 2vw 0 }
      :host(:state(across)) :is(.far, .still) .figures-box { flex: none }
      :host(:state(across)) .far .words { flex-basis: max(6.8em, 0.62em * var(--_ubc-letters), (1 - var(--_ubc-share)) * 100vw - 4vw + 1.5em) }
      :host(:state(across)) .still .words { flex-basis: max(6.8em, 0.62em * var(--_ubc-letters)) }

      /* A quiet end. The words for the end have the place between "Time is up" and the parts of the app, over the whole height. */
      :host(:state(across):state(up)) .words { flex: none; font-size: min(5.2vw, 9.2vh); line-height: 1.2 }
      :host(:state(across):state(up)) .time { grid-column: 1 }
      :host(:state(across):state(up)) slot[name="up"] { display: block; grid-area: 1 / 2 / -1 / -1; place-self: end; margin-block-end: -0.5rem; text-align: end }
      :host(:state(across):state(up)) .in:has(button:focus) slot[name="up"] { grid-row: 1 } /* the button shows while a person is on it */
      :host(:state(across):state(up)) .still .time { grid-column: 3 }
      :host(:state(across):state(up)) .still slot[name="up"] { grid-column: 2; justify-self: start; margin-inline-start: 2vw; text-align: start }

      /* A line alone: the whole window is the line. Its end goes behind the words, so they have an edge in the colour of the page. */
      :host(:state(alone)) .line { --size: 0.7vw; block-size: 100%; border-width: 0 var(--size) 0 0; background: var(--ubc-color-surface) }
      :host(:state(alone):state(paused)) .line { border-width: var(--size) var(--size) var(--size) 0; background: none }
      :host(:state(alone):state(line):not(:state(up))) { text-shadow: 0 0 3px var(--ubc-color-page), 0 0 3px var(--ubc-color-page), 0 0 6px var(--ubc-color-page) }
    }
  `
  #line = make('div', 'line')
  /** The figures and the words. On a stage, the figures have a box that says how large they can be. */
  #timeLeft = make('span', 'time')
  #figuresBox = make('span', 'figures-box')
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
  /** Only the whole time changed. The clock and the end stay as they are. */
  #hasNewTotal = false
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
    this.#figuresBox.append(this.#figures)
    this.#timeLeft.append(this.#figuresBox, this.#words)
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
    if (before !== after && timeSettings.includes(name)) {
      if (name === 'total' && this.#time) this.#hasNewTotal = true
      else this.#hasNewAttributes = true
    }
    super.attributeChangedCallback(name, before, after)
  }

  /** Sets `now`, `ends` or `left`, and `total` together. An end that is later says "1 minute added", when there was still time left, or in a pause. */
  get time(): TimerTime | undefined { return this.#time }
  set time(value: TimerTime) {
    if (this.#take(value ?? {}, true)) this.#hasNewAttributes = this.#hasNewTotal = false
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

  /** Starts from a new time. It returns false when the time is wrong, or an answer that comes late, and then the old one goes on. */
  #take(time: TimerTime, isAnswer = false): boolean {
    const read = readTime(time)
    if (typeof read !== 'object') {
      this.warn(read ?? 'has no time: give now and ends, or left.')
      return false
    }
    const end = (each: TimerTime) => Date.parse((each as { ends: string }).ends)
    const old = this.#time
    const now = Date.parse(time.now)
    // The server's later state is known already. But a script can change the time that the timer shows, whose `now` can be older.
    if (isAnswer && now < this.#now && time.now !== old?.now) return false
    const before = this.#left()
    const wasRunning = this.#isRunning
    // The server's clock never goes back. An older `now` is an attribute that did not change: its end still counts.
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
      this.#hasNewAttributes = this.#hasNewTotal = false
      this.#take({ now: this.now, ends: this.ends, left: this.left, total: this.total } as TimerTime)
    } else if (this.#hasNewTotal) {
      this.#hasNewTotal = false
      this.#take({ ...this.#time, total: this.total } as TimerTime)
    }
    const isOnStage = this.closest('ubc-stage') !== null
    const [chosenLook, finish] = Object.entries(choices).map(([name, words]) => {
      const word = this.getAttribute(name)
      if (word === null || words.includes(word)) return word
      this.warn(`has a ${name} that it does not know: ${name} is "${words.join('", "')}".`)
      return null
    })
    const look = chosenLook ?? (isOnStage ? 'clock' : 'line')
    const looks = { clock: look === 'clock', line: look === 'line', sentence: look === 'sentence' }
    // On a stage it takes its place before it has a time, so nothing moves when the time comes.
    this.#strip.hidden = !this.#time && !isOnStage
    this.#strip.style.visibility = this.#time ? '' : 'hidden'
    if (!this.#time) {
      const isOther = look !== this.#needs
      if (isOnStage && (isOther || this.#isMoved)) {
        this.#needs = look
        this.#set(looks)
        this.#put(isOnStage, undefined)
        if (isOther) this.send('ubc-refit', null)
      }
      return
    }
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

    const states = { ...looks, last: isLast, paused: !isUp && !isRunning, up: isUp, hid: isHid, large: isUp && isOnStage && finish !== 'quiet' }
    const focus = this.#isMoved || !this.#needs.startsWith(`${Object.values(states)}`) ? this.#focusBelow() : undefined // before anything changes
    this.#set(states)

    this.#figures.hidden = isUp || isHid
    setText(this.#figures, figures(left))
    this.#figures.ariaLabel = `${inWords(left)} left`
    this.#line.hidden = this.#figures.hidden || !this.#total
    this.#line.style.inlineSize = `${left / this.#whole * 100}%`
    setText(this.#words, isUp ? 'Time is up' : this.#news || (isLast ? 'Last minute' : isHid ? 'Time hidden' : isRunning ? 'left' : 'Paused'))
    setText(this.#button, isHid ? 'Show the time' : 'Hide the time')
    if (isOnStage) this.#tellStyles(this.#line.hidden ? 0 : left / this.#whole)

    for (const part of this.#atEnd.assignedElements() as HTMLElement[]) if (part.hidden === isUp && (isUp || !part.matches(':focus-within'))) part.hidden = !isUp // each write is a change for the stage
    // The button for more time is in the strip when it matters, and it does not leave under a person who is on it.
    const place = this.querySelector('[data-ubc-more]') && (isLast || isUp || (this.#parts.parentElement === this.#inStrip && this.querySelector(':focus'))) ? this.#inStrip : this.#below
    if (this.#parts.parentElement !== place) place.append(this.#parts)

    if (isRunning && !isUp) this.#tick = setTimeout(() => this.changed(), left % 1000 || 1000)
    const needs = `${Object.values(states)}${this.#words.textContent}${this.#figures.textContent!.length}`
    const isOther = needs !== this.#needs
    this.#needs = needs
    if (isOther || this.#isMoved) this.#put(isOnStage, focus)
    if (isOther) this.send('ubc-refit', null)
    if (isNewlyUp) this.send('ubc-time-up', {})
  }

  /** The styles of a stage read these. `share` is the part of the time that is left. It is 0 without a line, so hidden time does not
   * tell where it is. */
  #tellStyles(share: number): void {
    const hasControl = this.querySelector(controls) !== null
    this.#strip.classList.toggle('still', hasControl) // a button must not move away from a person who goes to it
    this.#strip.classList.toggle('far', !hasControl && share >= 0.5)
    for (const [name, value] of Object.entries({ share, count: this.#figures.textContent!.length, letters: this.#words.textContent!.length }))
      this.#strip.style.setProperty(`--_ubc-${name}`, String(value))
  }

  #set(states: Record<string, boolean>): void {
    for (const [state, isOn] of Object.entries(states)) this.#states[isOn ? 'add' : 'delete'](state)
  }

  #move(): void {
    this.#isMoved = true
    this.changed()
  }

  /** Puts the strip at the edges of the window, when nothing of the page is beside it. A width of 100vw would be too wide by a
   * scrollbar. Then it finds whether the strip can stay: it must leave three quarters of the window, and 30rem, for the page. */
  #put(isOnStage: boolean, focus: FocusBelow | undefined): void {
    this.#isMoved = false
    this.#place(isOnStage)
    if (isOnStage) return
    const parent = this.parentElement
    // A timer can be in the form of the answers. Then its button for more time sends them too.
    const page = parent?.localName === 'form' ? parent.parentElement : parent
    const area = (page === document.body ? page
      : page?.localName === 'ubc-app' && !page.querySelector(':scope > [slot="aside"]') && page.shadowRoot?.querySelector('[part="content"]')) || this.#below
    const root = document.documentElement
    const [strip, inner] = [this.#strip, this.#below.getBoundingClientRect()]
    const outer = area.getBoundingClientRect()
    const above = parseFloat(getComputedStyle(area).paddingTop)
    const [left, right] = [inner.left - outer.left, outer.right - inner.right]
    // Where the strip starts with no margin, also while it stays at the top. The margins of the app's
    // parts stay in .below (flow-root), so its top shows this. A margin that goes for a moment would scroll the page in Safari.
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

  /** Chooses the layout of a "clock" and a "line" in the slot of a stage. The stage gives the timer its place, so the styles do the rest.
   * The states `placed`, `tall`, `across` and `alone` are only for the styles above, and not for a page: they can change. */
  #place(isOnStage: boolean): void {
    const isPlaced = isOnStage && this.slot === 'timer' && !this.#states.has('sentence')
    // A tall part fills its place, so it shows how large the place is.
    this.#set({ placed: isPlaced, tall: isPlaced, across: false, alone: isPlaced })
    if (!isOnStage) return
    this.#strip.classList.remove('stays')
    this.#strip.style.margin = this.#inStrip.style.padding = ''
    // A clock beside a question is at most 64% of the window wide, and a line at most 50% high. With no question it is larger than both,
    // also with a line below it or a side. In a small window it is only as high as its words, and never alone.
    const isAlone = isPlaced && getComputedStyle(this).containerType === 'size' && this.clientWidth > 0.7 * innerWidth && this.clientHeight > 0.55 * innerHeight
    const isTall = isPlaced && (isAlone || this.#states.has('clock') || this.#states.has('large'))
    this.#set({ tall: isTall, across: isPlaced && !isTall, alone: isAlone })
    // At a quiet end the words for the end are in the box of the time, which has room. At a large end they are below it.
    const place = isTall && !this.#states.has('large') ? this.#timeLeft : this.#inStrip
    if (this.#atEnd.parentElement !== place) place.append(this.#atEnd)
    // A width in em is the same at each size.
    if (isTall && this.#isUp && this.#words.offsetWidth) this.#strip.style.setProperty('--_ubc-wide', String(this.#words.offsetWidth / parseFloat(getComputedStyle(this.#words).fontSize)))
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
