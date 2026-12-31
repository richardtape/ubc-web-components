// What the parts of ubc-speak give to each other. The element makes the parts, and gives each one the desk: all of them together.
// A part on this page reads another one only when it works, and never imports its file. So this page is the map of who owns what.
// The other files are helpers that a part may import: looks.ts (only the element and draw.ts), pieces.ts (only ask.ts), place.ts and words.ts.
import type { Heard, Speak } from '../elements/speak.ts'
import type { Words } from '../language.ts'
import type { Microphone } from '../microphone.ts'
import type { Place } from './place.ts'

/** With `asking`, the browser asks for the microphone. With `working`, the person stopped, and the words are on their way. */
export type State = 'ready' | 'asking' | 'listening' | 'working'

/** What the app gives to `answer`. */
export type Given = Promise<Heard> | AsyncIterable<Heard>

/** The answer of the app, or undefined when it failed. */
export type Answer = { heard: Partial<Heard> | null | undefined; isLive?: boolean } | undefined

/** What the parts need of the element. */
export type Host = {
  /** Tells the developer what is wrong, in the console. */
  warn(text: string): void
  /** Turns a state of the element on or off. ubc-writing and the styles read them. */
  setState(name: 'locked' | 'listening', isOn: boolean): void
  /** Gives a recording to the app: `ubc-speak`. */
  tellSpeak(detail: Speak): void
  /** Tells the other ubc-speak of the page that this one starts: `ubc-speaks`. */
  tellOthers(): void
}

/** recording.ts owns the state, the microphone, the sound that is kept and the text that a person can take back. Only it starts and ends a recording. */
export type Recordings = {
  readonly state: State
  /** From the press until the words are there, or until the person drops it. */
  readonly isOn: boolean
  /** After a recording, there is a sound for Try again, or there are words that the person can take out. */
  readonly hasRest: boolean
  /** The person pressed the button that starts and stops. */
  press(): void
  /** Gives the kept sound to the app once more. */
  again(): Promise<void>
  dropIt(): void
  /** Takes out what the person said. */
  undo(): void
  /** Ends all of it, and keeps nothing. The microphone goes off, also when it comes later. */
  leave(words?: string): void
  /** The app closed the box, so nothing can go in. A kept sound stays, because the app can open the box again. */
  onShut(): void
  /** The person left: ends what there is. With nothing there, it does nothing. */
  onLeave(): void
  /** The person speaks in another box now. */
  onOther(): void
  /** The person, or the app, changed the text of the box. */
  onInput(): void
}

/** ask.ts gives a recording to the app, and waits for its words. */
export type Ask = {
  /** The app reads the pieces. It is there when they begin. */
  readonly begun: Promise<void> | undefined
  /** Tells the app that a person speaks, and gives what the app answered. With no `mic`, the sound is there already. */
  ask(sound: Speak['recording'], signal: AbortSignal, mic?: Microphone): Given | undefined
  /** The words come while the person speaks. */
  isList(words: Given): boolean
  /** Waits for the last words of the app. The words of a list go in the box as they come. */
  settle(words: Given, signal: AbortSignal, isAgain?: boolean): Promise<Answer>
}

/** box.ts owns the textarea, and the place of the words in it. Only it changes the text. */
export type Box = {
  /** The ubc-writing around this element. */
  readonly writing: Element | null
  readonly textarea: HTMLTextAreaElement | null
  readonly place: Place
  /** The app closed the box, so nobody can write in it. Our own lock does not count. */
  readonly isShut: boolean
  /** The element stands in this ubc-writing now. */
  enter(writing: Element | null): void
  /** The person pressed or wrote in this textarea. */
  know(target: EventTarget | null): void
  /** Takes the textarea, when a person can write in it, and remembers where the words go. Else it is false, and nothing starts. */
  open(): boolean
  /** The textarea. The app can draw its form again while words are on their way, and then the new one waits for them. */
  find(): HTMLTextAreaElement | null
  /** Nobody can type while the words are not in the box. */
  lock(isOn: boolean): void
  /** The line below the frame describes the box. */
  describe(isOn: boolean): void
  /** Words of the app. Each time, `text` has all of them until now. An empty one takes nothing away. */
  hear(text: string): void
  /** Finds the place of the words again, when the app or the person changed the text around them. */
  lift(): void
  /** The words of an earlier recording are still there, at `place`. The new ones take their place. */
  replaceAt(place: Place): void
  /** Goes back to the place of an earlier recording. */
  putBack(place: Place): void
  /** When the new words are only a part of the ones before, the ones before stay. */
  keepLonger(before: string): void
  /** Takes away the words that came, and the next ones go to the same place. */
  takeAway(): void
  /** Tells the app about the words, when it does not know them yet. It returns the whole text. */
  tell(): string
  /** Changes the text as when a person writes, so that the count, the draft and the app know it. */
  change(text: string, start: number, end?: number): void
}

/** send.ts owns the buttons that wait. While the words are not in the box, nobody can send the form. */
export type Send = {
  readonly isHeld: boolean
  hold(isOn: boolean): void
  onSubmit(event: Event): void
}

/** What a person can press in the line below the frame. */
export type Choice = 'takeOut' | 'tryAgain' | 'forget'

/** below.ts owns the line below the frame, and what a person with a screen reader hears. */
export type Below = {
  /** Put it in the shadow root. */
  readonly region: HTMLElement
  /** Its words also describe the box while nobody can type in it. */
  readonly note: HTMLElement
  /** The window shows the end of the line. */
  readonly isSeen: boolean
  /** Words below the frame, and what the person can do. A screen reader says the words too. With no words, the line goes. */
  write(words: string | Words, ...choices: Choice[]): void
  /** Only a screen reader says these. */
  say(words: Words): void
  /** The words are the person's now, so nobody can take them out. The sound can still go. */
  offerDrop(): void
  scrollTo(): void
  /** The element is out of the page. */
  stop(): void
}

/** draw.ts owns the tools in the frame: the two buttons, the level and the time. */
export type Drawing = {
  /** What goes in the shadow root. */
  readonly part: HTMLElement
  /** The button that starts and stops has the focus. */
  readonly hasFocus: boolean
  focus(options?: FocusOptions): void
  /** Shows the state as it is now. */
  draw(): void
  /** Shows the time and the level of the microphone. */
  tick(mic: Microphone): void
  /** Call this before a change, and what it returns after it. When the part with the focus is gone then, our button gets the focus. */
  holdFocus(): () => void
}

/** All parts of one ubc-speak. */
export type Desk = {
  host: Host
  recording: Recordings
  ask: Ask
  box: Box
  send: Send
  below: Below
  draw: Drawing
}
