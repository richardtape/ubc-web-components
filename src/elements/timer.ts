import { UbcElement, type Setting } from '../base.ts'
import { came } from '../extras.ts'
import type { Before, Desk, Host, Layout, Look, Moment } from '../timer/desk.ts'
import { makeDrawing } from '../timer/draw.ts'
import { changeHidden, isTimeHidden, readHidden } from '../timer/hidden.ts'
import { timerStyles } from '../timer/looks.ts'
import { makeNews } from '../timer/news.ts'
import { makeOrder } from '../timer/order.ts'
import { makeParts } from '../timer/parts.ts'
import { makePlace } from '../timer/place.ts'
import { makePresses } from '../timer/press.ts'
import { makeStage } from '../timer/stage.ts'
import { makeStill } from '../timer/still.ts'
import { makeTime } from '../timer/time.ts'

export type TimerTime =
  | { now: string; ends: string; total?: number; round?: string | number }
  | { now: string; left: number; total?: number; round?: string | number }

/** The settings of the look, with their defaults. */
type View = { look: Look; finish: string | null; isOnStage: boolean }

const minute = 60_000
/** The words that a setting can have. */
const choices = {
  look: ['clock', 'line', 'sentence'],
  finish: ['large', 'quiet'],
  exception: ['live', 'essential', 'open'],
}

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
 * @fires {CustomEvent<{}>} ubc-time-ask - The page shows again, the computer slept, the network is back, or the script came late. Get the time from your server, and set `time`.
 * @fires {CustomEvent<{}>} ubc-time-up - The time ended while the page was open.
 * @fires {CustomEvent<null>} ubc-refit - The timer needs more or less space than before. `<ubc-stage>` uses this.
 * @slot - The end in words, and forms.
 * @slot words - Do not use it. The timer puts your paragraphs here itself, and each other part without a link, button or field.
 * @slot up - Words for after the end. Write them with `hidden`: the timer shows them at the end.
 */
export class UbcTimer extends UbcElement {
  static tag = 'ubc-timer'
  static observedAttributes = ['ends', 'now', 'left', 'total', 'look', 'finish', 'exception']
  // The settings, as properties. `define` makes them from the attributes.
  declare ends: Setting
  declare now: Setting
  declare left: Setting<number>
  declare total: Setting<number>
  declare look: 'clock' | 'line' | 'sentence' | null | undefined
  declare finish: 'large' | 'quiet' | null | undefined
  declare exception: 'live' | 'essential' | 'open' | null | undefined
  static styles = timerStyles

  #states = this.attachInternals().states
  /** The parts. src/timer/desk.ts says what each one owns. */
  #desk = this.#makeDesk()
  #presses = makePresses(this)
  /** The time settings changed, so the next drawing reads the attributes. */
  #hasNewAttributes = true
  /** Only the whole time changed. The clock and the end stay as they are. */
  #hasNewTotal = false
  /** What decides how much room the timer needs. */
  #needs = ''
  #tick: ReturnType<typeof setTimeout> | undefined
  #listening: AbortController | undefined

  constructor() {
    super()
    const { parts } = this.#desk
    parts.button.addEventListener('click', () => {
      changeHidden()
      for (const each of this.#all()) each.changed()
      this.changed()
    })
    this.shadowRoot.append(parts.strip, parts.below)
    this.shadowRoot.addEventListener('slotchange', () => this.changed())
    // A link that comes into a paragraph makes it a part that always shows.
    new MutationObserver(() => this.changed()).observe(this, { childList: true, subtree: true })
  }

  connectedCallback(): void {
    super.connectedCallback()
    readHidden()
    this.#listening = new AbortController()
    const { signal } = this.#listening
    this.#listenToPage(signal)
    this.addEventListener('focusout', () => this.#desk.place.onFocusOut(), { signal })
    this.#presses.listen(signal)
    this.#desk.place.arrive()
  }

  disconnectedCallback(): void {
    this.#listening?.abort()
    clearTimeout(this.#tick)
    this.#desk.news.stop()
    this.#desk.place.leave()
  }

  attributeChangedCallback(name: string, before: string | null, after: string | null): void {
    if (before !== after && !(name in choices)) {
      if (name === 'total' && this.#desk.time.value) this.#hasNewTotal = true
      else this.#hasNewAttributes = true
    }
    super.attributeChangedCallback(name, before, after)
  }

  /** Sets `now`, `ends` or `left`, and `total` together. An end that is later says "1 minute added", when there was still time left, or in a pause.
   * Give a time for something else, such as the next question, another `round`. Then nothing was added. Each answer has the `round` of its time. */
  get time(): TimerTime | undefined {
    return this.#desk.time.value
  }
  set time(value: TimerTime) {
    // A script can set `total` and then a time without one.
    const total = value?.total ?? (this.#hasNewTotal || this.#hasNewAttributes ? this.total : undefined)
    if (this.#desk.time.take({ ...value, total } as TimerTime, true)) this.#hasNewAttributes = this.#hasNewTotal = false
    this.changed()
  }

  /** The timers of the page, in order. */
  #all(): UbcTimer[] {
    return [...document.querySelectorAll(UbcTimer.tag)].filter((each) => each instanceof UbcTimer) // one can come before it is ready
  }

  /** The page shows again, the network is back, or the keyboard of a phone opens. */
  #listenToPage(signal: AbortSignal): void {
    const { time, place } = this.#desk
    const wake = () => {
      time.ask()
      this.changed()
    }
    document.addEventListener(
      'visibilitychange',
      () => {
        if (!document.hidden) wake()
      },
      { signal },
    )
    visualViewport!.addEventListener(
      'resize',
      () => {
        place.forgetHeight()
        place.move()
      },
      { signal },
    ) // the keyboard of a phone changes only this one
    addEventListener(
      'pageshow',
      (event) => {
        if (event.persisted) wake()
      },
      { signal },
    )
    addEventListener('online', () => time.askAgain(), { signal }) // after a sleep the network can come later than the page
  }

  protected render(): void {
    clearTimeout(this.#tick)
    this.#readTime()
    const { time, parts, order } = this.#desk
    time.forgetCame()
    const view = this.#readView()
    order.sort()
    // On a stage it takes its place before it has a time, so nothing moves when the time comes.
    parts.strip.hidden = !time.value && !view.isOnStage
    parts.strip.style.visibility = time.value ? '' : 'hidden'
    if (time.value) this.#draw(view)
    else if (view.isOnStage) this.#drawEmpty(view.look)
  }

  /** Reads the attributes of the time that changed. */
  #readTime(): void {
    const { time } = this.#desk
    if (this.#hasNewAttributes) {
      this.#hasNewAttributes = this.#hasNewTotal = false
      time.take({
        now: this.now,
        ends: this.ends,
        left: this.left,
        total: this.total,
        round: time.value?.round,
      } as TimerTime)
    } else if (this.#hasNewTotal) {
      this.#hasNewTotal = false
      time.take({ ...time.value, total: this.total } as TimerTime)
    }
  }

  #readView(): View {
    const isOnStage = this.closest('ubc-stage') !== null
    const [look, finish] = Object.entries(choices).map(([name, words]) => {
      const word = this.getAttribute(name)
      if (word === null || words.includes(word)) return word
      this.warn(`has a wrong ${name}. Use "${words.join('", "')}".`)
      return null
    })
    return { look: (look as Look | null) ?? (isOnStage ? 'clock' : 'line'), finish: finish ?? null, isOnStage }
  }

  /** A stage without a time yet: the timer has its place, and nobody sees it. */
  #drawEmpty(look: Look): void {
    const { place } = this.#desk
    const isOther = look !== this.#needs
    if (!isOther && !place.isMoved) return
    this.#needs = look
    this.#setStates(lookStates(look))
    place.put({ look, isOnStage: true, isFace: false, isUsual: true })
    if (isOther) this.send('ubc-refit', null)
  }

  /** Shows the time that is left, in this order: the voice, the page as it was, the words, the places, and what the app hears. */
  #draw({ look, finish, isOnStage }: View): void {
    const { news, draw, order, place } = this.#desk
    this.#checkExceptions(isOnStage)
    const moment = this.#readMoment(look, isOnStage)
    const { left, isRunning, isUp } = moment
    const isNewlyUp = news.check(left)
    const states = statesOf(moment, finish)
    const before = this.#readBefore(states, isOnStage)
    this.#setStates(states)

    const said = draw.show(moment)
    const isFace = place.isFace(look === 'clock' && !isOnStage)
    const layout: Layout = { look, isOnStage, isFace, isUsual: said === 'left' || (moment.isHid && isRunning) }
    order.put(layout)

    if (isRunning && !isUp) this.#tick = setTimeout(() => this.changed(), left % 1000 || 1000)
    const needs = `${String(Object.values(states))}${said}${this.#desk.parts.figures.textContent.length}`
    const isOther = needs !== this.#needs
    this.#needs = needs
    if (isOther) place.forgetHeight()
    if (isOther || place.isMoved) place.put(layout, before.page)
    if (before.more) this.#presses.compare(before.more.box, before.more.part.getBoundingClientRect())
    if (isOther) this.send('ubc-refit', null)
    if (isNewlyUp) this.send('ubc-time-up', {})
  }

  /** The time that is left now, and what that means for the drawing. */
  #readMoment(look: Look, isOnStage: boolean): Moment {
    const { time } = this.#desk
    const left = time.left()
    const { isRunning, whole } = time
    const isUp = !left
    const isLast = !isUp && isRunning && left <= minute && whole > minute
    return { look, isOnStage, left, isRunning, isUp, isLast, isHid: isTimeHidden() && !isUp }
  }

  /** The page as it is before anything changes, and where the button for more time is. A tick measures nothing. */
  #readBefore(
    states: Record<string, boolean>,
    isOnStage: boolean,
  ): { page: Before; more: { part: Element; box: DOMRect } | undefined } {
    const { place, still } = this.#desk
    const isChange = place.isMoved || !this.#needs.startsWith(String(Object.values(states)))
    const page = still.read(isChange, this.#needs !== '' && !isOnStage)
    const part = isChange ? this.querySelector('[data-ubc-more]') : null
    return { page, more: part ? { part, box: part.getBoundingClientRect() } : undefined }
  }

  #checkExceptions(isOnStage: boolean): void {
    if (
      !isOnStage &&
      this.#desk.time.whole < 20 * 60 * minute &&
      !this.exception &&
      !this.querySelector('form, [data-ubc-more]')
    )
      this.warn(
        'has no form for more time (WCAG 2.2.1). Add one, or exception="open" when nothing closes. See "live" and "essential" in the docs.',
      )
  }

  #setStates(states: Record<string, boolean>): void {
    for (const [state, isOn] of Object.entries(states)) this.#states[isOn ? 'add' : 'delete'](state)
  }

  #makeDesk(): Desk {
    // Each part reads another part only when it works, and all of them are here by then. Only `parts` must be there when the others are made.
    const desk = { host: this.#makeHost() } as Desk
    desk.news = makeNews(this, desk)
    desk.parts = makeParts(desk.news.region)
    desk.time = makeTime(this, desk)
    desk.stage = makeStage(this, desk)
    desk.draw = makeDrawing(desk)
    desk.order = makeOrder(this, desk)
    desk.still = makeStill(this, desk)
    desk.place = makePlace(this, desk)
    return desk
  }

  /** What the parts need of the element. */
  #makeHost(): Host {
    return {
      came: (this as { [came]?: number })[came],
      isOn: (state) => this.#states.has(state),
      setStates: (states) => this.#setStates(states),
      warn: (text) => this.warn(text),
      changed: () => this.changed(),
      tellAsk: () => void this.send('ubc-time-ask', {}),
      all: () => this.#all().map((each) => each.#desk),
    }
  }
}

const lookStates = (look: Look) => ({ clock: look === 'clock', line: look === 'line', sentence: look === 'sentence' })

/** The states of the element, which the styles and an app can read. */
const statesOf = ({ look, isOnStage, isRunning, isUp, isLast, isHid }: Moment, finish: string | null) => ({
  ...lookStates(look),
  last: isLast,
  paused: !isUp && !isRunning,
  up: isUp,
  hid: isHid,
  large: isUp && isOnStage && finish !== 'quiet',
})
