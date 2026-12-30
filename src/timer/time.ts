// The time that is left, on the clock of the server. The sums are in ../clock.ts.
import { instant, makeClock, readTime } from '../clock.ts'
import type { TimerTime } from '../elements/timer.ts'
import type { Desk, Time } from './desk.ts'

type Needs = Pick<Desk, 'host' | 'news'>

/** Longer than any page is open, in ms. */
const long = 1e12
/** When a time ends, on the server's clock. A pause has no end, and gives NaN. */
const endOf = (time: TimerTime) => Date.parse((time as { ends: string }).ends)

class TimeOfServer implements Time {
  #timer: HTMLElement
  #desk: Needs
  // The server's clock decides, and nobody gets back time that has passed. This is the rule, in five parts:
  // 1. A `now` was true when the server wrote it. So when it arrives, the server's clock is at least there, and nobody can say how much
  //    farther. The timer keeps the latest that it knows, and lets it run on. An answer moves that clock forward only, and a slow one does not move it.
  // 2. The time left is `ends` less that clock. So only a new `ends` or `left` gives time.
  // 3. The page can be older than this script. Then the clock has run since the page came: see `came` in extras.ts.
  // 4. The computer slept, or somebody set its clock: nobody can say which. The timer counts it as a sleep, so it shows less time, not more, and asks.
  // 5. That part and the one of 3 are a guess. Only an answer to our question can take it back: the server wrote its `now` after we asked, so
  //    the server's clock is at most that `now` and the time since the question. When that time was long, much is still a guess, and it asks
  //    again. Each question must make the guess smaller, so the questions end.
  /** The server's clock is here less what `#since` has, in ms. That counts down from `long`. */
  #from = -Infinity
  #since = makeClock((jump) => {
    this.#guess += jump
    this.ask()
  })
  /** How much of the server's clock is only a guess, in ms. */
  #guess = 0
  /** When the element came into the page, until the first drawing. An element that a script makes later has none. */
  #came: number | undefined
  /** When it asked for the time last. */
  #asked = -Infinity

  value: TimerTime | undefined
  /** The latest `now` of the server, in ms. */
  #now = -Infinity
  /** When the time ends, on the server's clock. While it is paused, `#rest` is what is left. */
  #end = 0
  #rest = 0
  isRunning = false
  whole = 0
  total: number | undefined

  constructor(timer: HTMLElement, desk: Needs) {
    this.#timer = timer
    this.#desk = desk
    this.#came = desk.host.came
  }

  left(): number {
    return this.isRunning ? Math.max(0, this.#end - this.#server()) : this.#rest
  }

  /** One waking can be reported in three ways, and one of them after the next look at the clock. */
  ask(): void {
    if (Math.abs(Date.now() - this.#asked) < 2000) return
    this.#asked = Date.now()
    queueMicrotask(() => this.#desk.host.tellAsk())
  }

  askAgain(): void {
    this.#asked = -Infinity // a question of a moment ago had no network
    this.ask()
  }

  forgetCame(): void {
    this.#came = undefined
  }

  take(time: TimerTime, isAnswer = false): boolean {
    const read = readTime(time)
    if (typeof read !== 'object') {
      this.#desk.host.warn(read ?? 'has no time: give now and ends, or left.')
      return false
    }
    const old = this.value
    const now = Date.parse(time.now)
    // The server's later state is known already. But a script can change the time that the timer shows, whose `now` can be older.
    if (isAnswer && now < this.#now && time.now !== old?.now) return false
    const wait = Date.now() - this.#asked // first, because the next line can find a sleep, and ask
    const before = this.left()
    const wasRunning = this.isRunning
    this.#startFromPage(time)
    // An older `now` is an attribute that did not change: its end still counts.
    if (now > this.#now) {
      this.#now = now
      this.#hear(now, wait)
    }
    const isNew = old !== undefined && time.round !== old.round
    this.value = time
    if (read.isRunning) this.#end = endOf(time)
    else this.#rest = read.left
    this.isRunning = read.isRunning
    const left = this.left()
    this.#setWhole(read.total, isNew, before, left)

    // The server gives both ends, so what is added is exact. A pause has no end, but then the time that is left is exact.
    const moved = old ? endOf(time) - endOf(old) : 0
    const added = Number.isNaN(moved) ? left - before : moved
    this.#desk.news.hear({ isFirst: !old, isNew, before, left, added, wasRunning })
    return true
  }

  /** A later time without a total keeps the one from before, but not for something else. */
  #setWhole(total: number | undefined, isNew: boolean, before: number, left: number): void {
    this.total = total ?? (isNew ? undefined : this.total)
    this.whole = Math.max(this.total ?? (before && !isNew ? this.whole : 0), left)
  }

  /** The server's clock, as far as this page can know it. */
  #server(): number {
    return this.#from - this.#since.left()
  }

  /** The server's clock runs from here. A part of it can be a guess. */
  #start(server: number, guess: number): void {
    this.#from = server + long
    this.#guess = guess
    this.#since.set(long, true)
  }

  /** The first time of a page that is older than this script: the server's clock has run since the page came. */
  #startFromPage(time: TimerTime): void {
    const first = instant(this.#timer.getAttribute('now') ?? time.now)
    if (this.#came !== undefined && first) {
      // The first HTML came with the answer to the request of the page.
      const waited =
        performance.now() -
        (this.#came ||
          (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.responseStart ||
          0)
      this.#start(first + waited, waited)
      if (waited > 2000) this.ask()
    }
    this.#came = undefined
  }

  /** The server's clock is at least at `now`, and at most this `wait` farther. See the rule above. */
  #hear(now: number, wait: number): void {
    const server = this.#server()
    const least = Math.max(server - this.#guess, now)
    const guess = Math.max(0, Math.min(server, now + wait) - least)
    const isSmaller = guess < this.#guess - 1000
    this.#start(least + guess, guess)
    // An answer that took long can leave as much to guess as before. A quick one to the next question does not.
    if (guess > 2000 && (isSmaller || wait > 10_000)) this.ask()
  }
}

/** Makes the clock of one timer. */
export const makeTime = (timer: HTMLElement, desk: Needs): Time => new TimeOfServer(timer, desk)
