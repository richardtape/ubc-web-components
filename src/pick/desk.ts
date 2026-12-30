// What the parts of ubc-pick give to each other. The element makes the parts, and gives each one the desk: all of them together.
// A part on this page reads another one only when it works, and never imports its file. So this page is the map of who owns what.
// The other files are helpers that a part may import: agree.ts (makes the boxes of the app ready), looks.ts (the layouts and the
// styles), make.ts, mark.ts (marks what is found), read.ts (reads one box) and search.ts (what a search finds).
// sheet.ts, list.ts and field.ts are the layouts. A layout gets `Parts` from the element, and not the desk. back.ts helps two of them.
import type { Choice, FoundChoice, Layout, PickFind } from '../elements/pick.ts'
import type { Words } from '../language.ts'

/** What the parts need of the element. */
export type Host = {
  /** The layout that shows now. Before the first drawing there is none. */
  readonly layout: ReturnType<Layout> | undefined
  /** The error shows now. */
  readonly isAsked: boolean
  /** What has the focus in the page of the element. */
  readonly focused: Element | null
  /** Tells the developer what is wrong, in the console. */
  warn(text: string): void
  /** Makes the boxes post what the element says, and hears when a script ticks one. */
  agree(): void
  /** Checks the boxes and draws, at once. */
  refresh(): void
  /** Draws in the next frame. */
  changed(): void
  /** Gives a question to the app: `ubc-pick-find`. */
  tellFind(detail: PickFind): void
}

/** choices.ts reads the boxes, and says what is chosen and how many can be. */
export type Choices = {
  /** All inputs that the browser checks: the boxes, and our empty one when it is there. */
  readonly controls: HTMLInputElement[]
  /** The boxes in the page now. */
  readonly boxes: HTMLInputElement[]
  /** The boxes are radio buttons, so a person chooses one. */
  readonly isOne: boolean
  /** `Infinity` when there is no limit. */
  readonly max: number
  /** What the choices are, in the plural. */
  readonly unit: Words[number]
  /** The words of the limit now, or none. */
  readonly limitWords: Words
  /** All choices, in the order of the page. */
  all(): Choice[]
  /** What is chosen, in the order in which the person chose. */
  chosen(): Choice[]
  /** What is chosen and will post. A box that the app closed does not. */
  sent(): Choice[]
  /** Chooses this input or takes it away, as a press does. It returns false when it is closed, or at the most. */
  set(input: HTMLInputElement, on: boolean): boolean
  /** What tells a choice from another one with the same words: its note, or its group, or both. */
  detailOf(choice: Choice): string
  /** Does one drawing, which reads the choices once. */
  once(draw: () => void): void
  /** A box came or went, so what was read is old. */
  forget(): void
  /** Sets the errors of `required` and of the limit on the boxes. */
  check(isRequired: boolean): void
  /** With no box in the page, `required` needs something that stops the form. This puts it in the page, or takes it away. */
  standIn(isRequired: boolean): void
}

/** boxes-made.ts owns the boxes that the element made from an answer of the app. Only it makes one, or removes one. */
export type Made = {
  has(input: HTMLInputElement): boolean
  /** Makes real boxes in the form of the app, and returns their values. A box that is there already stays the only one with its value. */
  add(list: readonly FoundChoice[], isChosen?: boolean): Set<string>
  /** Takes away the boxes that we made, and that nobody chose. */
  clear(): void
  /** Ties our boxes to their form by its id, for Chrome. */
  bind(): void
}

/** How the question to the app goes. It is empty when the app answered, or when nobody asked. */
export type State = '' | 'slow' | 'failed'

/** asking.ts knows who searches, the page or the app. It has at most one question to the app, and the last answer. */
export type Asking = {
  readonly state: State
  /** The app searches. Until the first question, only the HTML can tell. */
  readonly isLong: boolean
  /** Nobody can say yet that there is nothing: the app gave no answer, or nobody knows who searches. */
  readonly isUnsure: boolean
  /** What the person typed for the last answer of the app. */
  readonly answered: string | undefined
  /** What the page shows. On a server, that is the last answer, until the next one comes or is slow. */
  found(): Choice[]
  /** The person typed other words, so the question to the app goes after a short pause. */
  askSoon(): void
  /** Searches the words in the field, and asks the app soon. An older question ends here. */
  look(): void
  /** Asks the app now. When it does not answer, the search in the page counts. */
  ask(): void
  /** Ends the question to the app, and its timers. */
  stop(): void
  /** Asks again when the app wrote its boxes again. The old answer does not know them. */
  compare(): void
}

/** finding.ts owns the search as a person sees it: the field, what it hides and marks, and the words when nothing is there. */
export type Finding = {
  /** The label and the field. */
  readonly part: HTMLElement
  readonly input: HTMLInputElement
  /** Why the list is empty, with the button that helps. */
  readonly nothing: HTMLElement
  /** The words in the field. */
  readonly typed: string
  /** Hides what the search does not find. Nothing is removed or closed, so what is chosen still posts. */
  show(): void
  /** Takes the marks out of the page. */
  unmark(): void
}

/** voice.ts says one sentence at a time to a person with a screen reader. */
export type Voices = {
  /** The layout can move it. */
  readonly region: HTMLElement
  /** Says our words. They take the place of all older ones. */
  say(words: () => Words): void
  /** Says the words when the person stopped typing. */
  sayLater(words: () => Words): void
  /** Forgets the words that wait for the person to stop. */
  forgetLater(): void
  /** Forgets all words, and empties the region. */
  stop(): void
}

/** kept.ts owns what the browser keeps for Back and for a reload. */
export type Kept = {
  /** Gives the browser what the person changed. */
  save(choices: readonly Choice[]): void
  /** The person comes back: sets each box as it was. */
  restore(kept: unknown): void
}

/** draw.ts owns the list of what is chosen, the words of the limit, and what a control in the shadow root says about both. */
export type Drawing = {
  /** What is chosen, with a Remove button for each. */
  readonly chosen: HTMLElement
  /** The error and the limit, for a control in the shadow root. */
  readonly about: HTMLElement
  /** Makes a part with the words of the limit, for the layout. */
  makeLimit(): HTMLElement
  /** Another layout comes, so the parts of the old one go. */
  forgetLimits(): void
  /** Shows what is chosen now, and closes the other boxes at the most. */
  draw(): void
}

/** All parts of one element. */
export type Desk = {
  host: Host
  choices: Choices
  made: Made
  asking: Asking
  finding: Finding
  voice: Voices
  kept: Kept
  draw: Drawing
}
