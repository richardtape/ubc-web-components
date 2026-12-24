// Where ubc-prose and ubc-sources find each other. The text and our words about it are in two elements, so that a text never stands in ours.
import type { Part } from './part.ts'

/** Our words about the text of each ubc-prose, after its last drawing. */
const notes = new WeakMap<Element, Part[]>()
/** Each ubc-sources in the page, and how to draw it again. */
const places = new Map<Element, () => void>()

/** The ubc-prose that a ubc-sources is about: the one that `for` names, or the last one before it in the same parent. */
export function proseOf(place: Element): Element | undefined {
  const id = place.getAttribute('for')
  let found = id ? (place.getRootNode() as Document | ShadowRoot).getElementById?.(id) : place.previousElementSibling
  while (!id && found && found.localName !== 'ubc-prose') found = found.previousElementSibling
  return found?.localName === 'ubc-prose' ? found : undefined
}

export const notesOf = (prose: Element | undefined): Part[] | undefined => prose && notes.get(prose)

/** Gives the notes of a text to its places in the page. It says whether there is one. A text that the server wrote has no notes here. */
export function tell(prose: Element, now?: Part[]): boolean {
  if (now) notes.set(prose, now)
  const own = [...places].filter(([place]) => proseOf(place) === prose)
  for (const [, draw] of own) draw()
  return own.length > 0
}

export const addPlace = (place: Element, draw: () => void) => { places.set(place, draw) }
export const removePlace = (place: Element) => { places.delete(place) }
