// What the parts of ubc-record give to each other. The element makes the parts, and gives each one `Parts`: all of them together.
// A part on this page reads another one only when it works, and never imports its file. So this page is the map of who owns what.
// Do not mix `Parts` up with the `Desk` in look.ts: that one is what a layout gets, and layout.ts makes it.
// The other files are helpers that a part may import: looks.ts (the styles, and the layouts by name: line.ts, button.ts and takes.ts),
// file.ts (the file field), player.ts (Listen), heard.ts (after it is sent), stand-in.ts (only the element) and words.ts.
import type { Theirs } from '../language.ts'
import type { MicProblem, Recording } from '../microphone.ts'
import type { RecordWords, WordName } from './words.ts'

/** What the parts need of the element. */
export type Host = {
  /** The most seconds of a recording: `max-seconds`. */
  readonly max: number
  /** The most recordings that `takes` keeps: `max-takes`. */
  readonly most: number
  /** The form needs a recording: `required`. */
  readonly isRequired: boolean
  /** Tells the developer what is wrong, in the console. */
  warn(text: string): void
  /** Asks for one drawing, in the next frame. */
  changed(): void
  /** Looks at the input again, and shows or removes the error of the form. */
  refresh(): void
  /** Tells the app about a new recording: `ubc-recorded`. */
  tellRecorded(take: Recording): void
  /** Brings the whole element into view, when it has the focus. */
  bringIntoView(): void
}

/** sound.ts owns what plays in this element. Only one records or plays at a time, on the page and in the element. */
export type Sound = {
  /** Stops what goes on here, and keeps what there is. */
  halt(): void
  /** Stops the others of the page, and what goes on here. This one is next. */
  takeOver(): void
  /** A sound begins. It gives the function that stops it. */
  claim(stop: () => void): void
  /** Stops the sound that plays here. */
  hush(): void
}

/** taking.ts owns the microphone, and why there is none. Only it starts and ends a recording. */
export type Taking = {
  /** It records now. */
  readonly isOn: boolean
  /** It waits for the browser and the person. */
  readonly isAsking: boolean
  /** Why there is no microphone. */
  readonly problem: MicProblem | undefined
  /** A person pressed the button that starts and stops (`isMain`), or Try again. */
  press(isMain: boolean): void
  /** Lets the microphone go, and keeps what there is. */
  letGo(): void
  /** Lets the microphone go, and keeps nothing. */
  drop(): void
  /** Ends the recording that goes on now. It gives true when the recording is kept. */
  finish(): Promise<boolean> | undefined
  /** The person did something else, so the problem is old. */
  forgetProblem(): void
}

/** form.ts owns the input of the page, and the recording that is in it. */
export type Form = {
  readonly input: HTMLInputElement | null
  /** The recording that the form posts. */
  readonly take: Recording | undefined
  /** The file that a person chose. The form posts it until there is a recording. */
  readonly chosen: File | undefined
  /** There is no microphone and no recording, so the person can only choose a file. */
  readonly isOff: boolean
  /** The error of the form, when it was there one time. */
  readonly error: HTMLElement | undefined
  /** Finds the input in the page. */
  find(): HTMLInputElement | null
  /** Sets our message on the input, or takes it away. */
  check(): void
  /** The error is in its place, or gone. */
  afterRefresh(): void
  /** Puts the error in the page. */
  place(error: HTMLElement): void
  /** Puts another recording in the form, or none. */
  use(take?: Recording): void
  /** Puts the recording in a new input, when the page wrote its HTML again. */
  fillNew(): void
  onSubmit(event: Event): void
  onReturn(event: PageTransitionEvent): void
  onLeave(event: BeforeUnloadEvent): void
}

/** note.ts owns the words of the app, and the line below that says what goes on. */
export type Note = {
  /** Put it in the shadow root. */
  readonly part: HTMLElement
  /** The app's own words, by name. */
  words: RecordWords
  /** The names of the words that are said now. */
  readonly said: readonly WordName[]
  /** One of our words, or that of the app. `amount` is a length in seconds, or the number in the words. */
  word(name: WordName, amount?: number): string | Theirs
  /** Puts our words in a part, or those of the app. With no name, the part gets empty. */
  write(part: HTMLElement, name: WordName | '', amount?: number): void
  /** Says these words below. `amount` is the time or the number in them, and `chosen` is the number of the take that is chosen now. */
  say(names: WordName[], amount?: number, chosen?: number): void
  /** Shows the line. `press` is what the button says, for the words that name it. */
  draw(press: string): void
}

/** layout.ts owns the look that is in use, and the parts that it puts in place. */
export type Layout = {
  /** The part that a look fills. */
  readonly face: HTMLElement
  /** The button that starts and stops. */
  readonly main: HTMLButtonElement
  /** The name of the look that is in use. */
  readonly name: string
  /** Takes the look of the setting, when it is another one than before. */
  choose(): void
  /** Brings the look up to date. */
  draw(): void
  /** Writes the words that each look has. */
  write(): void
  /** Forgets the look, so that it begins again. A look can keep more than one recording. */
  forget(): void
  /** Gives a new recording to the look. It gives back the one that the form posts. */
  keep(take: Recording): Recording
  /** Shows how long the recording is. */
  showTime(seconds: number): void
  /** Shows how loud the person speaks, from 0 to 1. */
  showLevel(level: number): void
}

/** draw.ts owns what is in the shadow root, and decides which part shows. */
export type Drawing = {
  /** Put it in the shadow root. */
  readonly all: HTMLElement
  /** The button that a person needs now: the one to record, or the one to choose a file. */
  readonly button: HTMLButtonElement
  /** The file field shows. */
  readonly hasFile: boolean
  /** The file that the field shows. */
  readonly shownFile: File | undefined
  /** The page opened, or came back, with this file. */
  putBack(file: File | undefined): void
  /** Brings all parts up to date. */
  draw(): void
}

/** All parts of one ubc-record. */
export type Parts = {
  host: Host
  sound: Sound
  taking: Taking
  form: Form
  note: Note
  layout: Layout
  draw: Drawing
}
