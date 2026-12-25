// Where ubc-prose and ubc-sources find each other. The text and our words about it are in two elements, so that a text never stands in ours.
import type { Passed } from './budget.ts'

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
export const drawPlaces = (): void => { for (const draw of places.values()) draw() }

/** Gives the notes of a text to its places in the page. It says whether there is one. */
export function tell(prose: Element, now: Passed[]): boolean {
  notes.set(prose, now)
  const own = [...places].filter(([place]) => proseOf(place) === prose)
  for (const [, draw] of own) draw()
  return own.length > 0
}

/** Somebody else replaced the text, so the old notes are about nothing. */
export function forget(prose: Element): void {
  notes.delete(prose)
  versions.set(prose, versionOf(prose) + 1)
  drawPlaces()
}

export const addPlace = (place: Element, draw: () => void) => { places.set(place, draw) }
export const removePlace = (place: Element) => { places.delete(place) }
