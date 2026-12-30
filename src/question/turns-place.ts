// Where a person is in a question of the look "turns". New HTML of the same question makes a new look, and that one goes on from here.
import type { Question } from './model.ts'

/** The place of a person, to go on from there. */
export type Place = {
  /** The kind and the keys of the parts. */
  parts: string
  legend: string
  source: string
  /** The key and the answer of the part that a person opened. */
  opened: string | undefined
  value: string
  old: string
  /** The person is in this question. */
  isIn: boolean
  /** The key of the control with the focus. A field of the page has none. */
  control?: string | undefined
  /** Ends what the look hears outside its face. */
  end: AbortController
  /** Where the person was in the look before this one. It counts only until the element gives the focus back. */
  was?: Place | undefined
}
/** The place in each element. One for the page, because a new look asks for the place of the look before it. */
const places = new WeakMap<HTMLElement, Place>()
const wordsOf = (part: Element | null | undefined) => part?.textContent!.replace(/\s+/g, ' ').trim() ?? ''

/** The place of a new look. It ends what the look before it hears, and knows its place when that was in the same question. */
export function takePlace(question: Question): Place {
  const { host, kind, parts, source, fieldset, isClosed } = question
  const here: Place = {
    parts: JSON.stringify([kind, ...parts.map(({ key }) => key).sort()]),
    legend: wordsOf(fieldset.querySelector('legend')),
    source: wordsOf(source),
    opened: undefined,
    value: '',
    old: '',
    isIn: false,
    end: new AbortController(),
  }
  const was = places.get(host)
  was?.end.abort()
  places.delete(host)
  if (isClosed) return here
  places.set(host, here)
  // Another question can have the same names. But an app can also write "Saved" in the legend or beside a line.
  if (was && was.parts === here.parts && (was.source === here.source || (was.legend && was.legend === here.legend)))
    here.was = was
  queueMicrotask(() => {
    here.was = undefined
  })
  return here
}

/** The next look of this element begins with no old place. */
export const forgetPlace = (host: HTMLElement): void => {
  places.delete(host)
}
