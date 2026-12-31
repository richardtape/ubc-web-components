// What the parts of ubc-app give to each other. The element makes the parts, and gives each one the desk: all of them together.
// A part on this page reads another one only when it works, and never imports its file. So this page is the map of who owns what.
// The other files are helpers that a part may import: measure.ts and parts.ts. Only the element uses these two: looks.ts (the styles) and
// slots.ts (what the app put in the slots).
import type { Parts } from './parts.ts'

/** Where the links are: along the top, in a column on the left, or behind the Menu button. */
export type LinksPlace = 'bar' | 'column' | 'menu'

/** What fits: the place of the links, and whether the header is the phone's bar. */
export type Layout = { place: LinksPlace; isPhone: boolean }

/** What the app asks for in this drawing. */
export type Wanted = {
  /** The setting `layout` is "side". */
  isSide: boolean
  /** The setting `bar-place`: "name", "person" or "end". */
  at: string
  /** The setting `menu`: "over", "push" or "full". */
  menu: string
  /** The links that the app does not hide. */
  links: HTMLAnchorElement[]
  isSignedIn: boolean
  /** There is an address to sign in or to sign out. */
  hasSign: boolean
}

/** What the parts need of the element. */
export type Host = {
  readonly root: ShadowRoot
  /** The states of the element. The styles read them. */
  readonly states: CustomStateSet
  /** Tells the developer what is wrong, in the console. */
  warn(text: string): void
  /** Whether a part of the page in this element is a band. */
  hasBand(): boolean
}

/** choose.ts chooses a bar, a column or a menu, by the room and the words. It has no state. */
export type Choose = {
  /** It puts everything along the top for a moment, to measure. So `place.put` must follow. */
  choose(wanted: Wanted): Layout
}

/** place.ts puts the parts of the header and of the menu in their places. It has no state. */
export type Place = {
  /** Takes away what the last drawing left on the header, so it does not change what this one measures. */
  clear(at: string): void
  /** Tells the styles which layout there is. */
  show(layout: Layout): void
  /** Puts the person and Sign out in this part. */
  putWho(parent: Element): void
  put(layout: Layout, wanted: Wanted): void
}

/** menu.ts owns whether the menu is open, and the listeners of the open menu. */
export type Menu = {
  /** Listens to the button, to Close, and to a press on a link. Call it once. */
  listen(): void
  /** Opens or closes the menu. The focus stays where it is. */
  set(isOpen: boolean): void
  /** Shows or hides the list. It is always there when the links are not behind the button. */
  showList(isMenu: boolean): void
  /** Keeps the height of the page and the scroll of the menu while the element measures. Call what it returns after that. */
  hold(): () => void
}

/** What has the focus, and whether the page can scroll to show where the focus goes next. */
export type Focused = { part: HTMLElement; canScroll: boolean }

/** focus.ts keeps the focus of a person when the layout changes. It owns whether the element moves the focus now. */
export type Focus = {
  /** This element moves the focus now, and not a person. */
  readonly isMoving: boolean
  /** The focus before the drawing, when it is on the button, on a link or on Sign out. */
  read(links: HTMLAnchorElement[]): Focused | undefined
  /** Does this work. A focus that moves in it is not a person who leaves the menu. */
  whileMoving(work: () => void): void
  /** Gives the focus back after the drawing. `links` are the ones that show. */
  keep(focused: Focused | undefined, links: HTMLAnchorElement[]): void
}

/** mark.ts owns the mark on the link to this page, and which marked link the column showed last. */
export type Mark = {
  put(links: HTMLAnchorElement[]): void
  /** A tall column scrolls to the link to this page when the mark is new. */
  showInColumn(links: HTMLAnchorElement[]): void
}

/** bands.ts owns the width that a band has now. */
export type Bands = {
  fit(): void
}

/** All parts of one frame. */
export type Desk = {
  host: Host
  parts: Parts
  choose: Choose
  place: Place
  menu: Menu
  focus: Focus
  mark: Mark
  bands: Bands
}
