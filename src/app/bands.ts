// Tells theme.css how wide a band can be: a part of the content knows only the width of its column.
import type { Bands, Desk } from './desk.ts'

/** Makes the bands of one ubc-app. */
export function makeBands({ host, parts: { frame, content } }: Pick<Desk, 'host' | 'parts'>): Bands {
  /** The width that a band has now. */
  let bandRoom: number | undefined
  const room = () => content.parentElement!.getBoundingClientRect().width

  /** A page with no band pays nothing. While this measures, bands of the old width cannot make a scrollbar. It clips only the sides,
   * because an open menu can go below the frame. A tall picture in a band can need a scrollbar
   * only at the greater of two widths. Then the smaller one stays, so nothing scrolls sideways. */
  function fit(): void {
    if (host.hasBand() && bandRoom !== room()) {
      bandRoom = Infinity
      for (frame.style.overflowX of ['clip', ''])
        content.style.setProperty('--ubc-band-room', `${(bandRoom = Math.min(bandRoom, room()))}px`)
    }
  }

  return { fit }
}
