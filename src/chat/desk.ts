// What the parts of ubc-chat give to each other. The element makes the parts, and gives each one the desk: all of them together.
// A part on this page reads another one only when it works, and never imports its file. So this page is the map of who owns what.
// The other files are helpers that a part may import: data.ts, looks.ts, make.ts, merge.ts, reading.ts (only for talks.ts) and words.ts.
import type { Send } from '../elements/chat.ts'
import type { Look, UbcTurn } from '../elements/turn.ts'
import type { endings } from '../read-reply.ts'
import type { Turn } from '../turns.ts'
import type { Talk } from './merge.ts'

/** What the parts need of the element. */
export type Host = {
  /** A setting of the element: the text of its attribute, or null. */
  setting(name: 'by' | 'links' | 'heading' | 'start' | 'name'): string | null
  /** A setting that has a few values. It warns about any other value. */
  oneOf<T extends string>(name: string, values: readonly T[]): T | undefined
  /** Tells the developer what is wrong, in the console. */
  warn(text: string): void
  /** Draws in the next frame. */
  changed(): void
  /** Gives a message to the app: `ubc-send`. It is false when the app stopped it. */
  tellSend(detail: Send): boolean
  /** Tells the app that the person stopped a reply: `ubc-stop`. */
  tellStop(detail: { id: string; text: string }): void
  /** The thing that has the focus, also inside our elements. */
  focused(): Element | null
  /** Tells a message how it shows. */
  placeTurn(turn: UbcTurn, look: Look): void
  /** The heading of a message, which can get the focus. */
  headingOf(turn: UbcTurn): HTMLElement
  /** How many words a text has. */
  countWords(text: string): number
}

/** list.ts owns the list of the app, and knows which ids the app has seen. */
export type List = {
  /** The messages that the server wrote in the page were read. */
  readonly hasPage: boolean
  /** The app gave a list, so the messages in the page are not the list any more. */
  readonly isGiven: boolean
  /** All messages that show, in order: the list of the app with the talks that it does not have yet. */
  all(): Turn[]
  /** A copy of all messages for the app. From now on it knows them. */
  read(): Turn[]
  /** The app gives a new list. A wrong one warns, and the old one stays. */
  set(value: Turn[]): void
  /** The messages that the server wrote in the page. */
  takePage(list: Turn[]): void
  /** The next number for an id of ours. Each one comes once. */
  nextNumber(): number
}

/** What became of a message that the element gave to the app. With `nobody`, no listener called `answer`. With `refused`, the app stopped it. */
export type Sent = 'sent' | 'nobody' | 'refused'

/** talks.ts owns the talks. Only it adds one or takes one out, and only one at a time waits for its answer. */
export type Talks = {
  readonly all: readonly Talk[]
  /** The talk that waits for its answer. */
  readonly now: Talk | undefined
  /** The key of the element of a message. It stays when the id changes. */
  keyOf(turn: Turn): string
  /** Sends a new message. `begin` runs when the app takes it, and returns what to do when the server has it. */
  send(text: string, data: FormData, begin: () => (() => void) | undefined): Sent
  /** The person pressed *Try again* on the message or the reply with this id. */
  sendAgain(id: string): void
  /** Stops the reply that arrives, or the message that is on its way. */
  stop(): void
  /** The person pressed *Stop*, so the app hears of it. */
  stopByPerson(): void
  /** A new list of the app: takes out the talks that it has now. `known` holds the ids that the app knew before. */
  compare(list: readonly Turn[], known: ReadonlySet<string>): void
  /** A message gets the id that the server gave it. Its element stays. */
  rename(turn: Turn, id: string): void
  /** An id for a message of ours. */
  newId(): string
  /** This talk waits for nothing more. */
  end(talk: Talk): void
}

/** voice.ts says what a person with a screen reader hears. A new sentence takes the place of an old one of the same kind. */
export type Voices = {
  /** Put it in the shadow root. */
  readonly region: HTMLElement
  /** The person must wait for the reply. */
  wait(words: string): void
  /** The server has the message. Without a reply, no AI answers it. */
  sent(reply?: Turn): void
  /** The reply still arrives. `text` gives the words that came, and it is asked for only when it is time to say them. */
  still(reply: Turn, text: () => string): void
  /** The reply ended, so nobody hears any more that it still arrives. */
  dropStill(): void
  /** The reply is complete: its words, or how long it is. */
  finished(reply: Turn): void
  /** The reply is not complete, or the message did not arrive. */
  broke(talk: Talk, state: keyof typeof endings): void
  /** New messages of others. */
  news(turns: Turn[]): void
  /** The element is out of the page. */
  stop(): void
}

/** bar.ts owns the part at the bottom: the box of the page, *Stop*, and the lines below them. */
export type Bar = {
  /** The bar itself. */
  readonly part: HTMLElement
  /** The form to write in. */
  readonly form: HTMLFormElement | null
  /** The bar fills half of the window, so it does not stay at the bottom. */
  readonly isHigh: boolean
  /** How much of the bottom of the window the bar covers, in px. */
  cover(): number
  focusBox(): void
  draw(all: readonly Turn[]): void
  /** Puts the buttons in line with the box, and measures the bar. */
  fit(): void
  /** Says that the reply comes first. */
  askToWait(): void
  onKey(event: KeyboardEvent): void
  onSubmit(event: SubmitEvent): void
}

/** How the conversation looks now, from the settings. */
export type View = {
  layout: 'transcript' | 'study' | 'round' | 'facing'
  /** The sources show, and do not fold. */
  isOpen: boolean
  /** Only the last exchange shows, until the person asks for the others. */
  isLastOnly: boolean
}

/** draw.ts owns the elements of the messages, and whether the earlier ones show. */
export type Drawing = {
  /** What goes in the shadow root. */
  readonly part: HTMLElement
  /** The part around the messages. scroll.ts gives it room below the last one. */
  readonly box: HTMLElement
  /** The elements of the messages, in order. */
  readonly turns: readonly UbcTurn[]
  turnOf(turn: Turn): UbcTurn | undefined
  /** Reads the messages that the server wrote in the page. Their elements stay. */
  takePage(): void
  /** Shows everything as it is now, with the bar. */
  draw(all: Turn[], view: View): void
  /** Hides the earlier messages again, when the settings say so. */
  fold(): void
  /** Marks a bar that does not stay at the bottom. */
  markHigh(isHigh: boolean): void
}

/** What scroll.ts must know of a drawing: how it was before. */
export type Before = {
  isFirst: boolean
  /** The first message before the drawing. */
  wasFirst: UbcTurn | undefined
  /** The person saw the end, and no reply was on its way. */
  wasAtEnd: boolean
  isLastOnly: boolean
}

/** scroll.ts owns the place of the reader, and the button that goes to the newest message. */
export type Scroll = {
  readonly latest: HTMLElement
  /** When something above the reader changed its height, the page scrolls by the difference. */
  hold(): void
  /** The next drawing starts from a new place, because the person changes what shows. */
  forgetPlace(): void
  isEndSeen(): boolean
  /** This message goes to the top of the window after the next drawing. */
  goTo(turn: Turn): void
  /** After a drawing: the page goes where it must, or the reader keeps the place. */
  settle(before: Before): void
  /** Measures these parts when their size changes, and no longer those from before. */
  watch(before: readonly Element[], now: readonly Element[]): void
  /** New messages of others came. Those that are not in the list any more go. */
  addNews(news: readonly Turn[], list: readonly Turn[]): void
  /** The person sends a message, so the new ones of others are seen. */
  forgetNews(): void
  /** What has the focus is never behind the bar. */
  uncover(): void
  onScroll(): void
  onResize(): void
}

/** All parts of one conversation. */
export type Desk = {
  host: Host
  list: List
  talks: Talks
  voice: Voices
  bar: Bar
  draw: Drawing
  scroll: Scroll
}
