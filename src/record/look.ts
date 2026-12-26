// What a layout of ubc-record gets, and what it gives back. The element keeps the microphone, the field, the time, the
// problems and the words below. A layout only puts parts in place.
import type { Recording } from '../microphone.ts'
import type { WordName } from './words.ts'

/** The element gives this to its layout. */
export type Desk = {
  /** It records now. */
  readonly isOn: boolean
  /** The recording that the form posts. A new one comes here by itself, and a reset takes it away. */
  readonly take: Recording | undefined
  /** The most seconds of a recording. */
  readonly max: number
  /** Puts another recording in the form, or none. It draws again. */
  use(take?: Recording): void
  /** The button that starts and stops. The element hears its press. The layout writes its words, and never takes it out of the page. */
  main: HTMLButtonElement
  /** For when there is no recording: "Nothing recorded yet", or the error of the form. */
  hint: HTMLElement
  /** For when it records: the word "Recording" with its sign, the bars and the time. */
  meter: HTMLElement
  /** Listen, a line and the length. One recording always has the same part. A layout can add a `.voice` part to its button, such as "take 2". */
  player(take: Recording): HTMLElement
  /** Puts our words in a part, or those of the app. */
  write(part: HTMLElement, name: WordName, seconds?: number): void
}
/**
 * It fills `face` once, and returns `draw`. The element calls `draw` after each change. `face` is hidden while there is no
 * microphone and no recording. When a recording is new, `draw` can move the focus from `main` to another part.
 */
export type Look = (desk: Desk, face: HTMLElement) => () => void
