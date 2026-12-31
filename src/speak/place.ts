// Where the words of a recording go in the text of the box. It only works with text: it knows no page and no other part.

/** Where the words of this recording go: the text of the box without them, with the caret or the selection of the person. */
export type Place = {
  text: string
  start: number
  end: number
  /** What the person said, as it is in the box. */
  words: string
  /** The text of the last `input` event. The app and the draft know this one. */
  told: string
}

/** The text with the spoken words, what they added to it, and the caret after them. */
export function withWords({ text, end, words }: Place): { full: string; added: string; caret: number } {
  const before = text.slice(0, end),
    after = text.slice(end)
  const start = words && before && !/\s$/.test(before) ? ` ${words}` : words
  const added = words && after && !/^[\s.,;:!?)]/.test(after) ? `${start} ` : start
  return { full: before + added + after, added, caret: end + start.length }
}

/** Where the words that were added are in the text now, or -1. */
function findAdded(value: string, added: string, end: number): number {
  if (!added) return -1
  if (value.startsWith(added, end)) return end
  return value.split(added).length === 2 ? value.indexOf(added) : -1
}

/** Finds the place of the words again, when the app or the person changed the text around them. With no change, it is the same object. */
export function findAgain(place: Place, { value, selectionEnd }: HTMLTextAreaElement): Place {
  const { text, end } = place,
    { full, added } = withWords(place)
  if (value === text || value === full) return place
  const at = findAdded(value, added, end)
  return at < 0
    ? { text: value, start: selectionEnd, end: selectionEnd, words: '', told: value }
    : {
        text: value.slice(0, at) + value.slice(at + added.length),
        start: at,
        end: at,
        words: place.words,
        told: value,
      }
}
