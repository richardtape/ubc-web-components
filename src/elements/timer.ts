import { UbcElement, setText, type Setting } from '../base.ts'
import { makeVoice } from '../announce.ts'
import { figures, inWords, makeClock, readTime, warningsFor } from '../clock.ts'
import type { Words } from '../language.ts'
import { quietButton } from '../quiet.ts'

export type TimerTime = { now: string; ends: string; total?: number } | { now: string; left: number; total?: number }

const minute = 60_000
const timeSettings = ['ends', 'now', 'left', 'total']
const key = 'ubc-timer-hidden'

/** Whether the person hid the time, in every timer of this visit. */
let isHidden = false
/** The browser can keep nothing for this page. Then the choice is only for this page. */
const inStorage = (use: (storage: Storage) => void) => { try { use(sessionStorage) } catch {} }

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
  static styles = `
  `
  #line = document.createElement('div')
  #figures = document.createElement('span')
  #words = document.createElement('span')
  #button = document.createElement('button')
  #strip = document.createElement('div')
  #parts = document.createElement('slot')
  #atEnd = Object.assign(document.createElement('slot'), { name: 'up' })
  #below = document.createElement('div')
  #voice = makeVoice('status')
  #states = this.attachInternals().states
  #clock = makeClock(() => this.#ask())

  #time: TimerTime | undefined
  /** The time settings changed, so the next drawing reads the attributes. */
  #hasNewAttributes = true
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
  #room = ''
  #listening: AbortController | undefined

  constructor() {
    super()
    const row = document.createElement('div')
    row.className = 'row'
    row.lang = 'en'
    this.#line.className = 'line'
    this.#figures.className = 'figures'
    this.#figures.role = 'timer'
    this.#figures.ariaLive = 'off'
    this.#words.className = 'words'
    this.#button.type = 'button'
    this.#button.addEventListener('click', () => {
      isHidden = !isHidden
      inStorage((storage) => isHidden ? storage.setItem(key, '1') : storage.removeItem(key))
      for (const each of document.querySelectorAll<UbcTimer>(UbcTimer.tag)) each.changed()
      this.changed()
    })
    this.#button.addEventListener('blur', () => this.changed())
    row.append(this.#figures, this.#words, this.#button)
    this.#strip.className = 'strip'
    this.#strip.append(this.#line, row, this.#atEnd, this.#voice.region)
    this.#below.className = 'below'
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
    addEventListener('pageshow', (event) => { if (event.persisted) wake() }, { signal })
  }

  disconnectedCallback(): void {
    this.#listening?.abort()
    clearTimeout(this.#tick)
    clearTimeout(this.#newsTimer)
    this.#news = ''
    this.#voice.stop()
  }

  attributeChangedCallback(name: string, before: string | null, after: string | null): void {
    if (before !== after && timeSettings.includes(name)) this.#hasNewAttributes = true
    super.attributeChangedCallback(name, before, after)
  }

  /** Sets `now`, `ends` or `left`, and `total` together. An end that is later says "1 minute added". */
  get time(): TimerTime | undefined { return this.#time }
  set time(value: TimerTime) {
    this.#hasNewAttributes = false
    this.#take(value ?? {})
    this.changed()
  }

  #take(time: TimerTime): void {
    const read = readTime(time)
    if (typeof read !== 'object') return this.warn(read ?? 'has no time: give now and ends, or left.')
    const { left, isRunning, total } = read
    const old = this.#time
    const before = old && this.#clock.left()
    // The server gives both ends, so what is added is exact. A pause has no end, but then the time that is left is exact.
    const end = (each: TimerTime) => Date.parse((each as { ends: string }).ends)
    const moved = old ? end(time) - end(old) : 0
    // After the end, one server counts from the old end, and another counts from now.
    const added = Number.isNaN(moved) ? left - before! : before ? moved : Math.min(moved, Math.ceil(left / minute) * minute)
    const isMore = added >= 5000 && isRunning === this.#clock.isRunning
    if (isMore) {
      this.#news = `${inWords(added)} added`
      const said = [`${this.#news}.`]
      this.#voice.say(() => said)
      clearTimeout(this.#newsTimer)
      this.#newsTimer = setTimeout(() => {
        this.#news = ''
        this.changed()
      }, 4000)
    } else if (before && left && !isRunning && this.#clock.isRunning) {
      this.#news = ''
      this.#voice.say(() => ['Paused.'])
    }
    this.#total = total
    this.#whole = Math.max(total ?? (before ? this.#whole : 0), left)
    // A correction does not say a warning again.
    const from = before && !isMore ? before : left
    this.#warnings = warningsFor(this.#whole).filter((warning) => warning < from)
    if (!old) this.#isUp = !left // the page opened after the end, so that is not news
    this.#time = time
    this.#clock.set(left, isRunning)
  }

  /** One waking can be reported in three ways, and one of them after the next look at the clock. */
  #ask(): void {
    const now = Date.now()
    if (Math.abs(now - this.#asked) < 2000) return
    this.#asked = now
    queueMicrotask(() => this.send('ubc-time-ask', {}))
  }

  /** The word of a setting, or undefined. */
  #word(name: string, words: string[]): string | undefined {
    const word = this.getAttribute(name) ?? undefined
    if (word === undefined || words.includes(word)) return word
    this.warn(`has a ${name} that it does not know: ${name} is "${words.join('", "')}".`)
    return undefined
  }

  protected render(): void {
    clearTimeout(this.#tick)
    if (this.#hasNewAttributes) {
      this.#hasNewAttributes = false
      this.#take(Object.fromEntries(timeSettings.map((name) => [name, this.getAttribute(name) ?? undefined])) as unknown as TimerTime)
    }
    const isOnStage = this.closest('ubc-stage') !== null
    const look = this.#word('look', ['clock', 'line', 'sentence']) ?? (isOnStage ? 'clock' : 'line')
    const finish = this.#word('finish', ['large', 'quiet'])
    this.#word('exception', ['live', 'essential', 'open'])
    this.#strip.hidden = !this.#time
    if (!this.#time) return
    if (!isOnStage && this.#whole < 20 * 60 * minute && !this.exception && !this.querySelector('form'))
      this.warn('has a limit and no way to get more time (WCAG 2.2.1). Put a form for more time in it. Or write exception="open" when nothing closes at the end. Or, only when it is true, exception="live" or "essential".')

    const left = this.#clock.left()
    const { isRunning } = this.#clock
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
    setText(this.#words, isUp ? 'Time is up' : this.#news || (isLast ? 'Last minute' : isHid ? 'Time hidden' : isRunning ? 'left' : 'Paused'))
    setText(this.#button, isHid ? 'Show the time' : 'Hide the time')
    this.#button.hidden = isUp && this.shadowRoot.activeElement !== this.#button // the focus never goes with it

    for (const part of this.#atEnd.assignedElements() as HTMLElement[]) if (isUp || !part.matches(':focus-within')) part.hidden = !isUp
    // The button for more time is in the strip when it matters, and it does not leave under a person who is on it.
    const place = this.querySelector('[data-ubc-more]') && (isLast || isUp || (this.#parts.parentElement === this.#strip && this.querySelector(':focus'))) ? this.#strip : this.#below
    if (this.#parts.parentElement !== place) place.append(this.#parts)

    if (isRunning && !isUp) this.#tick = setTimeout(() => this.changed(), left % 1000 || 1000)
    const room = `${Object.values(states)}${this.#words.textContent}${this.#figures.textContent!.length}`
    if (room !== this.#room) {
      this.#room = room
      this.send('ubc-refit', null)
    }
    if (isNewlyUp) this.send('ubc-time-up', {})
  }

  /** The words are asked for when they are said. In a tab that was in the background, that can be much later. */
  #warning(due: number): Words {
    const left = this.#clock.left()
    const words = `${inWords(due - left < 2000 ? due : left)} left.`
    const more = this.querySelector('[data-ubc-more]')
    return more ? [`${words} To get more time, press “`, { theirs: more.textContent!.trim() }, '”.'] : [words]
  }
}
