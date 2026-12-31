// Small questions about sizes, which more than one part of ubc-app asks. Each one measures, so the browser may lay out the page.
import type { Parts } from './parts.ts'

/** The size of the text of the page, in px. */
export const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize)

/** The part is on a second line, because the name of the app takes the first one. */
export const isBelowName = ({ name }: Parts, part: HTMLElement) =>
  part.offsetTop >= name.offsetTop + name.offsetHeight - 1 // a hidden part is at 0

/** The name of the app has no room, so a person does not see its end. */
export const isNameCut = ({ name }: Parts) => name.scrollWidth > name.clientWidth
