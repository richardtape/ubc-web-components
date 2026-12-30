// What the parts of ubc-timer give to each other. The element makes the parts, and gives each one the desk: all of them together.
// A part on this page reads another one only when it works, and never imports its file. So this page is the map of who owns what.
// The other files are helpers that a part may import: parts.ts, room.ts and words.ts. Only the element uses these three: hidden.ts (one
// choice for all timers of the visit), looks.ts (the styles) and press.ts (a press that was not meant for the button for more time).
import type { TimerTime } from '../elements/timer.ts'
import type { Parts } from './parts.ts'

/** How the timer looks: the setting `look`, with its default. */
export type Look = 'clock' | 'line' | 'sentence'

/** What the parts need of the element. */
export type Host = {
  /** When the element came into the page, if that was before its script. An element that a script makes later has none. See `came` in extras.ts. */
  readonly came: number | undefined
  /** Whether the element has this state, such as `up`. */
  isOn(state: string): boolean
  /** Turns states of the element on and off. The styles read them. */
  setStates(states: Record<string, boolean>): void
  /** Tells the developer what is wrong, in the console. */
  warn(text: string): void
  /** Draws in the next frame. */
  changed(): void
  /** Asks the app for the time of the server: `ubc-time-ask`. */
  tellAsk(): void
  /** The desks of all timers of this page, in its order. This one is in it while it is in the page. */
  all(): Desk[]
}

/** What a new time changed. Times are in ms. */
export type Change = {
  /** There was no time before. */
  isFirst: boolean
  /** It is a time for something else: another `round`. */
  isNew: boolean
  /** What was left before, and what is left now. */
  before: number
  left: number
  /** How much time the server gave. It is under 0 when it took time away. */
  added: number
  wasRunning: boolean
}

/** time.ts owns the clock of the server, as far as this page can know it, and the time that is left. */
export type Time = {
  /** The time that the app gave last. */
  readonly value: TimerTime | undefined
  readonly isRunning: boolean
  /** The whole time in ms, as well as we know it. `total` is the one that the app gave. */
  readonly whole: number
  readonly total: number | undefined
  /** The ms that are left, never under 0. */
  left(): number
  /** Starts from a new time. It returns false when the time is wrong, or an answer that comes late, and then the old one goes on. */
  take(time: TimerTime, isAnswer?: boolean): boolean
  /** The first drawing is here: what comes from now on is not older than this script. */
  forgetCame(): void
  /** Asks the app for the time, but only once for one waking. */
  ask(): void
  /** The network is back: asks, also when a question went a moment ago. */
  askAgain(): void
}

/** news.ts owns what is said: the voice, the warnings that are still to come, and "1 minute added". */
export type News = {
  /** Put it in the shadow root. */
  readonly region: HTMLElement
  /** "1 minute added", for 4 s. Else it is empty. */
  readonly words: string
  /** The app gave a new time, and `time` has it already. */
  hear(change: Change): void
  /** This much time is left now. Says a warning or the end when it is due. It is true when the time ended since the last look. */
  check(left: number): boolean
  /** The element is out of the page. */
  stop(): void
}

/** What the timer shows now. */
export type Moment = {
  look: Look
  isOnStage: boolean
  left: number
  isRunning: boolean
  isUp: boolean
  /** The last minute of a longer time. */
  isLast: boolean
  /** The person hid the time, and it is not up. */
  isHid: boolean
}

/** What decides which part is where. */
export type Layout = {
  look: Look
  isOnStage: boolean
  /** The large clock on a page. */
  isFace: boolean
  /** A sentence has its usual words: those of the app, and the time that is left. */
  isUsual: boolean
}

/** draw.ts writes the figures, the words and the line. It has no state. */
export type Drawing = {
  /** Shows this moment. It returns the words beside the figures, such as "left". */
  show(moment: Moment): string
}

/** order.ts puts the parts in their places, for each look. It owns whether the buttons of the app fit in the strip. */
export type Order = {
  /** Finds the parts of the app that are only words, and gives them their own place. */
  sort(): void
  put(layout: Layout): void
  /** The strip would be too high with the buttons of the app, so they go below it. It takes effect at the next `put`. */
  setCompact(isCompact: boolean): void
}

/** place.ts owns the strip on a page: how wide and high it is, whether it stays at the top, and when the large clock becomes a strip. */
export type Place = {
  /** The page around the timer is new, or has another size. So the next drawing measures. */
  readonly isMoved: boolean
  /** The next drawing measures. */
  markMoved(): void
  /** Draws again, and measures. */
  move(): void
  /** This timer is on a page, not on a stage, and it shows. The first one can stay at the top. */
  isOnPage(): boolean
  /** Whether the clock is large now. Any other look starts large when it becomes a clock. */
  isFace(isClock: boolean): boolean
  /** The strip of the clock can have another height now. */
  forgetHeight(): void
  /** Puts the timer in its place, and all parts in theirs. `before` is the page before the drawing. */
  put(layout: Layout, before?: Before): void
  onFocusOut(): void
  /** The element is in the page. */
  arrive(): void
  /** The element is out of the page, so another timer can stay now. */
  leave(): void
}

/** What has the focus below the strip: how far below it starts, and where the strip ended then, in px. */
export type FocusBelow = { part: Element; distance: number; stripBottom: number }
/** The page before a drawing: how far it is scrolled, the focus, where the timer ends when that is above what the person reads, and whether the buttons of the app
 * are in a strip that stays. */
export type Before = { focus: FocusBelow | undefined; end: number | undefined; isInStrip: boolean; y: number }

/** still.ts keeps the page under the timer in its place, and what has the focus in sight. It has no state. */
export type Still = {
  /** The page as it is now. A tick measures nothing, so then `isChange` is false. `hasPlace`: the timer was drawn on this page before. */
  read(isChange: boolean, hasPlace: boolean): Before
  /** After a drawing: scrolls by what moved. `stays` is whether the strip stays at the top. */
  settle(before: Before, stays: boolean, isClock: boolean): void
}

/** stage.ts chooses the layout on a stage, and tells its styles what they need. It has no state. */
export type Stage = {
  /** Chooses the layout of a "clock" and a "line" in the slot of a stage. */
  choose(isOnStage: boolean): void
  /** The styles of a stage read these. `share` is the part of the time that is left. It is 0 without a line, so hidden time does not
   * tell where it is. */
  tellStyles(share: number): void
}

/** All parts of one timer. */
export type Desk = {
  host: Host
  parts: Parts
  time: Time
  news: News
  draw: Drawing
  order: Order
  place: Place
  still: Still
  stage: Stage
}
