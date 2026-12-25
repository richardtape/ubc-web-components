// What a text can cite. The reader, ubc-cite and startReply share these types.

/** The form of an id that we teach to a model: a number, or letters and then a number, such as `1` or `week3`. A mark of a model with such an id is
 * a mark also when the app does not know it. Any other one is words, because `[^a-z]` is a part of a program. */
export const isTaught = (id: string) => /^[a-z]*\d{1,6}$/i.test(id)

/** One place in a source. */
export type Place = {
  /** The page, as words: "14" or "14 to 16". */
  page?: string
  /** The words of the source. */
  quote?: string
  /** `quoteIsIn` found the quotation in the source. */
  checked?: boolean
}

/** A source, or a footnote. */
export type Source = {
  /** The name that a mark uses: `[^week3]`. Letters, digits, `_`, `.` and `-`, at most 64. */
  id: string
  /** The title. For a footnote, the note itself. */
  title: string
  by?: string
  href?: string
  /** The app itself found this source. Never copy it from what a model wrote. */
  known?: boolean
  places?: Place[]
}

/**
 * Makes a source from data that nobody checked, or `undefined` if it has no good id and title. It copies only the parts that a
 * source has. A wrong part is left out. `known` and `checked` count only as a real `true`. `wrong` is called for each mistake.
 */
export function readSource(data: unknown, wrong: (part: string) => void): Source | undefined {
  // Only what the data itself has. What other code put on every object does not count.
  const own = (part: unknown): Record<string, unknown> => Object.assign(Object.create(null), part)
  const { id, title, by, href, known, places } = own(data)
  if (typeof id !== 'string' || !/^[\w.-]{1,64}$/.test(id)) return void wrong('id')
  if (typeof title !== 'string' || !title.trim()) return void wrong('title')
  const words = <Name extends string>(name: Name, value: unknown): { [name in Name]?: string } => {
    if (typeof value === 'string') return { [name]: value } as { [name in Name]?: string }
    if (value != null) wrong(name)
    return {}
  }
  const yes = <Name extends string>(name: Name, value: unknown): { [name in Name]?: true } => {
    if (value === true) return { [name]: true } as { [name in Name]?: true }
    if (value != null && value !== false) wrong(name)
    return {}
  }
  const source: Source = { id, title, ...words('by', by), ...words('href', href), ...yes('known', known) }
  if (Array.isArray(places))
    source.places = places.map((place: unknown): Place => {
      // A mark counts the places, so a wrong place stays, with nothing in it.
      if (typeof place !== 'object' || !place) wrong('places')
      const { page, quote, checked } = own(place)
      return { ...words('page', page), ...words('quote', quote), ...yes('checked', checked) }
    })
  else if (places != null) wrong('places')
  return source
}
