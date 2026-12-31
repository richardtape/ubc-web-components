// Small questions about sizes, which more than one part of ubc-app asks. Each one measures, so the browser may lay out the page.
import type { Parts } from './parts.ts'

export const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize)

export const isBelowName = ({ name }: Parts, part: HTMLElement) =>
  part.offsetTop >= name.offsetTop + name.offsetHeight - 1 // a hidden part is at 0

export const isNameCut = ({ name }: Parts) => name.scrollWidth > name.clientWidth
