// Where ubc-prose and ubc-sources find each other. The text and our words about it are in two elements, so that a text never stands in ours.
import type { Passed } from './budget.ts'
import type { ProseOptions } from './markdown.ts'

/** Our words about the text of each ubc-prose, after its last drawing. */
const notes = new WeakMap<Element, Passed[]>()
/** How often the content of each ubc-prose was replaced by somebody else, such as the server. */
const versions = new WeakMap<Element, number>()
/** Each ubc-sources in the page, and how to draw it again. */
const places = new Map<Element, () => void>()

/** The ubc-prose that a ubc-sources is about: the one that `for` names, or the last one before it in the same parent. */
export function proseOf(place: Element): Element | undefined {
  const id = place.getAttribute('for')
  let found = id ? (place.getRootNode() as Document | ShadowRoot).getElementById?.(id) : place.previousElementSibling
  while (!id && found && found.localName !== 'ubc-prose') found = found.previousElementSibling
  return found?.localName === 'ubc-prose' ? found : undefined
}

export const notesOf = (prose: Element | undefined): Passed[] | undefined => prose && notes.get(prose)
export const versionOf = (prose: Element | undefined): number => (prose && versions.get(prose)) ?? 0

/** Draws each ubc-sources again: a text came, went or has another id, so each looks for its own. */
export const drawPlaces = (): void => {
  for (const draw of places.values()) draw()
}

// ---- For ubc-cite

/** With what each ubc-prose reads its text, and whether more words will come. `options` changes, and `sources` is what it had at that time. */
const readings = new WeakMap<Element, { options: ProseOptions; sources: ProseOptions['sources']; isOpen: boolean }>()
export const readingOf = (prose: Element) => readings.get(prose)
/** How to draw each ubc-cite again. */
const marks = new WeakMap<Element, () => void>()
export const addMark = (mark: Element, draw: () => void): void => void marks.set(mark, draw)
/** The ubc-sources that drew its words about each ubc-prose last. */
const lists = new WeakMap<Element, Element>()

export const drawMarks = (prose: Element): void => {
  for (const mark of prose.querySelectorAll('ubc-cite')) marks.get(mark)?.()
}

/** A ubc-sources drew its words, so the marks of its text look in them again. */
export function drew(place: Element, prose: Element): void {
  lists.set(prose, place)
  drawMarks(prose)
}

/** The item with this number: in the shadow root of ubc-sources, where no text can write. A person's notes are at the end of the text itself.
 * They count only when no script gave the text, and only after our own heading: no text can make a heading with a language. */
export function itemOf(prose: Element, number: number): HTMLElement | undefined {
  const place = lists.get(prose)
  const list =
    (place && proseOf(place) === prose && place.shadowRoot!.querySelector('ol')) ||
    (!readings.has(prose) && prose.querySelector(':scope > [lang="en"] + ol'))
  return list ? (list.children[number - 1] as HTMLElement | undefined) : undefined
}

// ---- What changes them

/** Gives the notes of a text to its places in the page, and its options to its marks. It says whether there is a place. */
export function tell(prose: Element, now: Passed[], options: ProseOptions, isOpen: boolean): boolean {
  notes.set(prose, now)
  const before = readings.get(prose)
  const { sources } = options
  readings.set(prose, { options, sources, isOpen })
  // A new mark draws itself. So the others draw only when their sources can be new, and not for each word that arrives.
  if (before && (before.sources !== sources || before.isOpen !== isOpen)) drawMarks(prose)
  const own = [...places].filter(([place]) => proseOf(place) === prose)
  for (const [, draw] of own) draw()
  return own.length > 0
}

/** Somebody else replaced the text, so the old notes are about nothing. */
export function forget(prose: Element): void {
  notes.delete(prose)
  readings.delete(prose)
  versions.set(prose, versionOf(prose) + 1)
  drawPlaces()
}

export const addPlace = (place: Element, draw: () => void) => {
  places.set(place, draw)
}
export const removePlace = (place: Element) => {
  places.delete(place)
}
