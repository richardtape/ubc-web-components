// Puts the parts of the header and of the menu in their places, for the layout that choose.ts chose.
import { arrange, setText } from '../base.ts'
import type { Desk, Layout, LinksPlace, Place, Wanted } from './desk.ts'
import { isBelowName, isNameCut, rem } from './measure.ts'

const places: LinksPlace[] = ['bar', 'column', 'menu']

type Needs = Pick<Desk, 'host' | 'parts' | 'menu'>

class PlaceOfApp implements Place {
  #desk: Needs

  constructor(desk: Needs) {
    this.#desk = desk
  }

  clear(at: string): void {
    const { thing, header } = this.#desk.parts
    thing.className = `thing at-${at}`
    // The last drawing must not change what this one measures. "full" hides the scrollbar of the page.
    header.className = ''
    this.#desk.host.states.delete('full')
  }

  show({ place, isPhone }: Layout): void {
    for (const each of places) this.#desk.host.states[each === place ? 'add' : 'delete'](each)
    this.#desk.host.states[isPhone ? 'add' : 'delete']('phone')
  }

  putWho(parent: Element): void {
    const { who } = this.#desk.parts
    if (who.parentElement !== parent) parent.append(who)
  }

  /** Puts the parts in their place. Their order is the order that a person sees, so the Tab key follows it. */
  put(layout: Layout, { at, menu, links }: Wanted): void {
    const { name, nav, thing, button, list, full, dialog, top, close, header, body } = this.#desk.parts
    const { place, isPhone } = layout
    const isMenu = place === 'menu'
    if (!isMenu) this.#desk.menu.set(false)
    nav.hidden = false // the thing can be in it still
    button.hidden = !isMenu
    const inPhone = isMenu && isPhone ? menu : '' // which of the phone's menus
    const isFull = inPhone === 'full'
    this.#fillList(inPhone, links.length)
    const isLast = isPhone ? this.#isOnSecondLine(isMenu) : at === 'end'
    this.#showFullName(inPhone)
    this.show(layout)
    nav.hidden = !isMenu && !links.length

    // The menu opens below the whole bar. So a thing after the button is between the button and the list.
    const isInNav = isMenu && isLast && !isFull
    if (isFull) {
      arrange(top, [full, close])
      arrange(dialog, [top, list])
    }
    arrange(nav, isFull ? [button, dialog] : [button, ...(isInNav ? [thing] : []), list])
    const rest = this.#afterName(layout)
    if (!isInNav) rest.splice(this.#placeOfThing(rest, isLast), 0, thing)
    arrange(header, [name, ...rest])
    if (place === 'column') arrange(body, [nav, body.lastElementChild!])
    this.#desk.menu.showList(isMenu)
    if (!isFull) dialog.remove() // a page without it has one button in its header, as a test of the app expects
    this.#warnWhenBelow()
  }

  /** Puts the full name, the links and the person in the list, in the order of this menu. Outside the phone's menus the person is in the header. */
  #fillList(inPhone: string, howMany: number): void {
    const { nav, list, full, count, header, who, links: linksSlot } = this.#desk.parts
    list.className = `links is-${inPhone}`
    setText(count, inPhone === 'push' && howMany ? ` (${howMany})` : '')
    nav.style.inlineSize = ''
    this.putWho(inPhone ? list : header)
    if (inPhone === 'push') arrange(list, [full, who, linksSlot])
    else if (inPhone === 'full') arrange(list, [linksSlot, who])
    else if (inPhone) arrange(list, [full, linksSlot, who])
  }

  /** On a phone the thing goes to a second line when it leaves too little room for the name. */
  #isOnSecondLine(isMenu: boolean): boolean {
    const { parts } = this.#desk
    const { name, thing, header } = parts
    thing.className = 'thing'
    this.show({ place: 'menu', isPhone: true }) // the name is on one line, so it shows how much of it has room
    const isLast = !thing.hidden && isNameCut(parts) && name.clientWidth < (isMenu ? 3 : 8) * rem()
    if (isLast) header.className = 'two'
    return isLast
  }

  /** The menu starts with the whole name when the bar cuts it. "full" always does. */
  #showFullName(inPhone: string): void {
    const { parts } = this.#desk
    const { name, full } = parts
    const isFull = inPhone === 'full'
    full.hidden = !(isFull || (inPhone && isNameCut(parts)))
    setText(full, full.hidden ? '' : name.textContent) // else a test of the app finds the name twice
    full.ariaHidden = isFull ? null : 'true' // the name in the bar has all its words for a screen reader, but nobody reads the bar behind the dialog
  }

  /** The parts after the name, without the thing. */
  #afterName({ place, isPhone }: Layout): HTMLElement[] {
    const { nav, who } = this.#desk.parts
    if (place === 'column') return [who]
    if (place === 'bar') return [nav, who]
    return isPhone ? [nav] : [who, nav]
  }

  #placeOfThing(rest: HTMLElement[], isLast: boolean): number {
    const { thing, who } = this.#desk.parts
    if (isLast) return rest.length
    return thing.classList.contains('at-person') ? rest.indexOf(who) : 0
  }

  #warnWhenBelow(): void {
    const { parts } = this.#desk
    const { thing } = parts
    if (thing.offsetHeight && isBelowName(parts, thing))
      this.#desk.host.warn(
        'has too little room for the thing in its bar slot, so the bar has a second line. Put something shorter there, or fewer links.',
      )
  }
}

/** Makes what puts the parts of one ubc-app in their places. */
export const makePlace = (desk: Needs): Place => new PlaceOfApp(desk)
