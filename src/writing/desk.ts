// What the parts of ubc-writing give to each other. The element makes the parts, and gives each one the desk: all of them together.
// A part on this page reads another one only when it works, and never imports its file. So this page is the map of who owns what.
// The other files are helpers: page.ts, which each part may import, and looks.ts (the styles), which only the element uses. What goes in
// storage and comes out of it is in src/draft.ts.
import type { Copy } from '../draft.ts'

/** What the parts need of the element. */
export type Host = {
  /** What has the focus in the page around the element. */
  readonly focused: Element | null
  /** Tells the developer what is wrong, in the console. */
  warn(text: string): void
  /** Looks at the words again: the count, the offer and the error. */
  refresh(): void
}

/** What a person can put back. A copy has `at`, the time when it was made. A draft that the box does not have has none. */
export type Offered = Copy | (Omit<Copy, 'at'> & { at?: undefined })

/** keep.ts owns the draft and the copy of this box: which key it has, when words are saved, and when they go. Of the parts, only it reads and writes storage. */
export type Keep = {
  /** The textarea whose words are kept, or undefined when nothing is kept. */
  readonly opened: HTMLTextAreaElement | undefined
  /** What the person can put back now. It is read from storage each time, so it is never older than storage. */
  readonly offered: Offered | undefined
  /** Finds the draft of this box, and puts it in the box. If it cannot go there, it is offered. */
  open(): void
  /** The address, `keep` or the name can be new. Finds the draft again, but puts nothing in the box. */
  follow(): void
  /** A key is on its way: remembers which words of the draft the box does not have. */
  beforeInput(): void
  /** Keeps the words that are in the box now. */
  save(): void
  /** Puts words in the box, as when a person writes. */
  fill(text: string): void
  removeCopy(): void
  removeDraft(): void
  /** The method `clear` of the element. */
  clear(): void
  /** The method `take` of the element. */
  take(): () => void
  /** The element is out of the page. It takes its key again when it returns. */
  leave(): void
  onSubmit(event: Event): void
  /** The page closes: `pagehide`. */
  onPageHide(): void
  /** The page is here again: `pageshow`. */
  onPageShow(event: PageTransitionEvent): void
}

/** offer.ts owns the words and the two buttons that put words back or remove them, and the hour after which they go. */
export type Offer = {
  /** Put it in the shadow root. */
  readonly part: HTMLElement
  /** Shows what the person can put back now, or hides the offer. */
  show(): void
  /** The element is out of the page. */
  stop(): void
}

/** count.ts owns how many characters are left, and the problem of a box with too many. */
export type Count = {
  /** Put it in the frame. */
  readonly part: HTMLElement
  /** The last tenth, and at least the last 20 characters. */
  readonly isNear: boolean
  /** Reads `max`, and describes the box with it. */
  prepare(textarea: HTMLTextAreaElement): void
  /** Writes how many are left. With no `max`, the box has no problem. */
  write(textarea: HTMLTextAreaElement, max: number | undefined): void
}

/** frame.ts owns the frame around the words and the tools, what is in it, and the height of the box. */
export type Frame = {
  /** Put it in the shadow root. */
  readonly part: HTMLElement
  /** Put it in the shadow root, below the frame: the page scrolls to it. */
  readonly end: HTMLElement
  /** With a tool, the textarea goes into the frame. It stays the same child of the page, so the form and its label have it. */
  arrange(textarea: HTMLTextAreaElement): void
  /** Puts the error of the base in the element. It stands below the frame. */
  place(error: HTMLElement): void
  /** Gives the box the height of its words. */
  fit(): void
  /** Scrolls to the line that a person writes. */
  showLastLine(): void
  /** The element is in the page. */
  arrive(): void
  /** The element is out of the page. */
  stop(): void
}

/** voice.ts owns what only a screen reader hears. */
export type Voice = {
  /** Put it in the shadow root. */
  readonly region: HTMLElement
  /** Says the words after some ms. New words take the place of words that wait. */
  say(words: () => string, after?: number): void
  /** The element is out of the page. */
  stop(): void
}

/** All parts of one ubc-writing. */
export type Desk = {
  host: Host
  voice: Voice
  count: Count
  frame: Frame
  keep: Keep
  offer: Offer
}
