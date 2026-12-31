// What a layout of ubc-record gets, and what it gives back. The element keeps the microphone, the field, the time, the
// problems and the words below. A layout only puts parts in place.
import type { Recording } from '../microphone.ts'
import type { WordName } from './words.ts'

/** The element gives this to its layout. */
export type ForLook = {
  /** The takes of the layout `takes`. The element holds them, so they are there again after another layout. A reset empties them. */
  kept: { number: number; recording: Recording }[]
  /** It records now. */
  readonly isOn: boolean
  /** The recording that the form posts. A new one comes here by itself, and a reset takes it away. */
  readonly take: Recording | undefined
  /** The most recordings that a person can keep: `max-takes`. */
  readonly most: number
  /** A layout that keeps several recordings sets this. It gets each new one at once, and gives back the one that the form posts. */
  add: ((take: Recording) => Recording) | undefined
  /** The most seconds of a recording. */
  readonly max: number
  /** Puts another recording in the form, or none. It draws again. */
  use(take?: Recording): void
  /** The button that starts and stops. The element hears its press. The layout writes its words, and never takes it out of the page. */
  main: HTMLButtonElement
  /** For when there is no recording: "Nothing recorded yet", or the error of the form. With a recording, the element shows the error below. */
  hint: HTMLElement
  /** For when it records: the word "Recording" with its sign, the bars and the time. */
  meter: HTMLElement
  /** Listen, a line and the length. One recording always has the same part. With a number, a screen reader hears "Listen to take 2". */
  player(take: Recording, number?: number): HTMLElement
  /** Puts our words in a part, or those of the app. `amount` is a length in seconds, or the number in the words. */
  write(part: HTMLElement, name: WordName, amount?: number): void
  /** After a person changed the recordings: it stops the sound, takes a problem away, and says these words below. `chosen` is the number of the take that is chosen now. */
  say(name: WordName, amount: number, chosen?: number): void
}
/**
 * It fills `face` once, and returns `draw`. The element calls `draw` after each change. `face` is hidden while there is no
 * microphone and no recording. When a recording is new, `draw` can move the focus from `main` to another part.
 */
export type Look = (given: ForLook, face: HTMLElement) => () => void
