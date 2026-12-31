// What the parts of ubc-menu give to each other. The element makes the parts, and gives each one the desk: all of them together.
// A part on this page reads another one only when it works, and never imports its file. So this page is the map of who owns what.
// The other files are helpers that a part may import: lines.ts (makes the lines of the app ready), looks.ts (the layouts and the
// styles), make.ts, read.ts (reads the page) and send.ts (what a form sends, and the sending).
// sheet.ts, card.ts and strip.ts are the layouts, and place.ts helps two of them. A layout gets `Menu` from parts.ts, and not the desk.
import type { Layout, MenuAsk } from '../elements/menu.ts'

/** What the parts need of the element. */
export type Host = {
  /** Tells the developer what is wrong, in the console. */
  warn(text: string): void
  /** Draws at once. */
  draw(): void
  /** Tells the app about a dangerous action: `ubc-menu-ask`. It returns false when the app asks in its own dialog. */
  tellAsk(detail: MenuAsk): boolean
}

/** parts.ts owns the button, the panel, the heading in it, and the layout. Only it makes them. */
export type Parts = {
  /** Without a list in the page, there is none. */
  readonly button: HTMLButtonElement | undefined
  /** It holds the list, or the question. Before the first button, there is none. */
  readonly panel: HTMLElement
  readonly layout: ReturnType<Layout>
  /** Makes the parts, when the app wrote a new `<details>`, or when the layout is another one. */
  refresh(): void
  /** Writes the words of the button, and the name of the panel. */
  writeWords(): void
  /** Writes the name of the thing and the word of Close, for a layout that shows them. */
  writeHead(): void
}

/** open.ts owns whether the menu is open, what it listens to then, and where the focus goes after it. */
export type Opening = {
  readonly isOpen: boolean
  /** Opens the menu, and closes the other one of the page. */
  show(): void
  /** Closes the menu. Without `takeFocus`, the focus stays where the person put it. */
  shut(takeFocus?: boolean): void
  /** A key in the menu. The arrows, Home and End go through the lines. */
  onKey(event: KeyboardEvent): void
}

/** ask.ts owns the question before a dangerous action. Only it sends one. */
export type Ask = {
  /** The question shows in the place of the list. */
  readonly isAsking: boolean
  /** A dangerous action. The app can ask in its own dialog, or the element asks here. */
  choose(line: HTMLButtonElement): void
  /** Takes the question away, and shows the lists again. */
  forget(): void
}

/** slips.ts owns the time from which a press on yes counts, and `data-waits`, which shows it. So a second press never deletes. */
export type Slips = {
  /** A press began. */
  onDown(event: PointerEvent): void
  /** Stops a press that is a slip, before anything else hears it, and says so. A press with a key, or of a script, has the detail 0, and it always counts. */
  stops(event: MouseEvent): boolean
  /** This is the yes of the question that shows now. It waits. */
  guard(yes: HTMLElement): void
  /** Each frame: yes looks ready when it counts. */
  look(): void
  /** The question is gone. */
  forget(): void
}

/** All parts of one ubc-menu. */
export type Desk = {
  host: Host
  parts: Parts
  opening: Opening
  ask: Ask
  slips: Slips
}
