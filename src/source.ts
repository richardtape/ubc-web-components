// What a text can cite. The reader, ubc-cite and startReply share these types.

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
