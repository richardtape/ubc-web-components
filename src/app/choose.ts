// Chooses where the links are: along the top, in a column on the left, or behind the Menu button. And whether the header is the phone's bar.
// It decides by the room and the words only, never by where the parts are now. So the layout cannot
// alternate, and it is the same for a new page and for a window that changed its size.
// There is one exception, as in 0.1.0: from 48rem, the scrollbar that a long open menu makes on a short page takes room too.
import type { Choose, Desk, Layout, Wanted } from './desk.ts'
import { isBelowName, rem } from './measure.ts'

/** Makes the choice of one ubc-app. */
export function makeChoose(desk: Pick<Desk, 'parts' | 'place'>): Choose {
  const { parts } = desk
  const { name, nav, thing, list, full, dialog, frame, header, who } = parts

  /** The room is in rem, so large text counts: below 30rem it is always the phone's bar, and from 48rem never. Between them it is,
   * when the header needs more than one line. */
  function choose({ isSide, links, isSignedIn, hasSign }: Wanted): Layout {
    const room = roomOfHeader()
    const isSmall = room < 48 * rem()
    const hasLinks = links.length > 0
    who.hidden = (isSmall || !thing.hidden) && !isSignedIn && !hasSign
    if (isSide && hasLinks && room >= parts.room.offsetWidth) return { place: 'column', isPhone: false }
    putInHeader(isSmall)
    if (isSide && hasLinks) return { place: 'menu', isPhone: isSmall }
    if (isSmall) {
      const isPhone = isPhoneBar(room, links)
      return { place: isPhone && (hasLinks || isSignedIn) ? 'menu' : 'bar', isPhone }
    }
    // The links fit when they need at most two lines with the name. The line of the person does not count: a menu would keep it.
    return { place: hasLinks && linesAsBar(links, true) > 2 ? 'menu' : 'bar', isPhone: false }
  }

  /** A layout can be shorter than another, and then the scrollbar of the page can go and leave more room.
   * So this measures the room as if the page always has a scrollbar. */
  function roomOfHeader(): number {
    const missing =
      innerWidth > document.documentElement.clientWidth ? 0 : parts.room.offsetWidth - parts.room.clientWidth
    return header.clientWidth - missing
  }

  /** The links go back from the column to the header. In a wide window the person and the links leave the menu of the phone too. */
  function putInHeader(isSmall: boolean): void {
    if (nav.parentElement !== header) name.after(nav)
    if (isSmall) return
    desk.place.putWho(header)
    if (list.parentElement !== nav) nav.append(list)
  }

  function isPhoneBar(room: number, links: HTMLAnchorElement[]): boolean {
    frame.style.inlineSize = `${room}px`
    const isPhone = room < 30 * rem() || linesAsBar(links) > 1
    frame.style.inlineSize = ''
    return isPhone
  }

  /** Puts everything along the top for a moment, before the browser draws, and counts the lines: of the name and the links, or
   * whether all of it is on one line. The browser shows a scrollbar in that moment too, if the page needs one.
   * It moves no part: a slot that moves asks for a new drawing. So the person can be in the menu still, and counts there. */
  function linesAsBar(links: HTMLAnchorElement[], onlyLinks = false): number {
    desk.place.show({ place: 'bar', isPhone: false })
    full.hidden = true
    list.hidden = !links.length && who.parentElement !== list
    nav.hidden = list.hidden && !nav.contains(thing)
    // An open dialog is never in the line, so the nav has the width of its links.
    const isModal = dialog.open
    nav.style.inlineSize = isModal ? `${list.getBoundingClientRect().width}px` : ''
    if (!onlyLinks) return [thing, isModal ? nav : list, who].some((part) => isBelowName(parts, part)) ? 2 : 1
    const line = Math.min(...links.map((link) => link.getBoundingClientRect().height).filter((height) => height > 0))
    return Math.round(list.getBoundingClientRect().height / line) + Number(isBelowName(parts, list))
  }

  return { choose }
}
