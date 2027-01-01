// Knows the layouts: their names, which one is in use, and the file of each. desk.ts says what a layout can do.
import { besideStyles, makeBeside } from './beside.ts'
import type { Desk, Layout, LayoutPart } from './desk.ts'
import { pageStyles } from './looks.ts'
import type { Kind } from './order.ts'
import { makePiles, pilesStyles } from './piles.ts'
import { makeStrip, stripStyles } from './strip.ts'

/**
 * Each layout, with what makes it. Its behaviour and its styles are in one file with its name.
 */
const makers: Readonly<Record<Layout, (desk: Desk) => LayoutPart>> = {
  // All that `turn` needs is in the parts that each layout shares.
  turn: () => ({}),
  piles: makePiles,
  beside: makeBeside,
  strip: makeStrip,
}

/** The styles for the cards in the page. A layout adds its own here, after those that it shares. */
export const cardStyles = [pageStyles, besideStyles, pilesStyles, stripStyles].join('')

/** The cards that are in the way in a layout. Only here does the order of the cards hear of a layout. */
export const kindOf = (layout: Layout): Kind => (layout === 'piles' ? 'piles' : 'row')

/** Makes the part of a layout. */
export const makeLayout = (layout: Layout, desk: Desk): LayoutPart => makers[layout](desk)

/** The layout that is really in use. It warns when that is not the one that the app wrote. */
export function layoutOf(element: HTMLElement, warn: (text: string) => void): Layout {
  const written = element.getAttribute('layout') ?? 'turn'
  if (!Object.hasOwn(makers, written)) {
    warn(`has no layout="${written}". It has: ${Object.keys(makers).join(', ')}.`)
    return 'turn'
  }
  if (written === 'piles' && !element.querySelector(':scope > [data-choices] button')) {
    // An app can still be writing the cards. The choices come after them.
    if (document.readyState !== 'loading' && element.querySelector(':scope > :is(ol, ul) > li'))
      warn('needs a <div data-choices> with a <button> for each pile, for layout="piles".')
    return 'turn'
  }
  return written as Layout
}
