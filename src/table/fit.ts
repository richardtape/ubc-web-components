// The look of ubc-table in a small space: each row as a block, or a box that scrolls sideways. The focus and the names of the rows stay in view.
import { wordsIn } from '../table.ts'
import { setAttribute } from './complete.ts'
import type { Desk, Fit } from './desk.ts'
import { columnsOf } from './grid.ts'

/** A table narrower than this, in rem, shows each row as a block. */
const narrow = 30
/** The names of the rows take at most this share of a box that scrolls. When that is less than this many letters wide, they scroll away too. */
const nameShare = 0.4
const nameLetters = 6.5
/** The room for a focus ring, in px. */
const ringRoom = 8

type Needs = Pick<Desk, 'host' | 'tools' | 'sorting'>
/** What has the focus before the look changes: the column of a sort button, or -1, and the list of orders. */
type Focus = { column: number; isInOrders: boolean }

class FitOfTable implements Fit {
  #desk: Needs
  /** The width that the table needs to keep its columns. It is known when the table did not fit. */
  #needs = 0
  #isMerged = false
  /** A mouse or a finger is down. */
  #isPressed = false
  /** The column of the sort button that had the focus when the rows became blocks. */
  #focused = 0

  constructor(desk: Needs) {
    this.#desk = desk
  }

  draw(table: HTMLTableElement, isMerged: boolean): void {
    this.#isMerged = isMerged
    this.#needs = 0
    this.fit(table)
  }

  fit(table: HTMLTableElement): void {
    const { host } = this.#desk
    const space = host.element.clientWidth
    if (!space) return // it is hidden
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
    const scrolls = host.isOn('wide') || this.#isMerged
    const focus = this.#findFocus(table)
    const isStacked = this.#stack(table, space, { scrolls, rem })
    this.#showTools(table, isStacked, scrolls)
    this.#moveFocus(table, isStacked, focus)
    this.#fitBox(table, scrolls)
    host.dropChanges()
  }

  #findFocus(table: HTMLTableElement): Focus {
    const { host, tools } = this.#desk
    const column = table.contains(document.activeElement)
      ? columnsOf(table).findIndex((each) => each?.heading.querySelector('.ubc-sort') === document.activeElement)
      : -1
    return { column, isInOrders: host.element.shadowRoot!.activeElement === tools.orders }
  }

  /** Shows each row as a block, or as a row again. It returns whether they are blocks. */
  #stack(table: HTMLTableElement, space: number, { scrolls, rem }: { scrolls: boolean; rem: number }): boolean {
    const isNarrow = !scrolls && space < Math.max(narrow * rem, this.#needs)
    table.toggleAttribute('data-ubc-stacked', isNarrow)
    if (scrolls || isNarrow || table.offsetWidth <= space + 1 || this.#desk.host.element.closest('ubc-stage'))
      return isNarrow
    this.#needs = table.offsetWidth
    table.toggleAttribute('data-ubc-stacked', true)
    return true
  }

  #showTools(table: HTMLTableElement, isStacked: boolean, scrolls: boolean): void {
    const { tools, box, orders } = this.#desk.tools
    tools.classList.toggle('stacked', isStacked)
    box.classList.toggle('scrolls', scrolls)
    table.toggleAttribute('data-ubc-scrolls', scrolls)
    orders.parentElement!.hidden = !isStacked || orders.disabled
    tools.hidden = [...tools.children].every((part) => (part as HTMLElement).hidden)
  }

  /** The buttons and the list do the same, so the focus goes from one to the other. */
  #moveFocus(table: HTMLTableElement, isStacked: boolean, had: Focus): void {
    const { tools, sorting } = this.#desk
    if (had.column >= 0 && isStacked) {
      this.#focused = had.column
      tools.orders.focus()
    } else if (had.isInOrders && !isStacked) {
      const button = columnsOf(table)[sorting.column ?? this.#focused]?.heading.querySelector<HTMLElement>('.ubc-sort')
      if (button) button.focus()
      else this.keepFocus(table)
    }
  }

  /** Only a box that scrolls is a stop for the keyboard. */
  #fitBox(table: HTMLTableElement, scrolls: boolean): void {
    const { box } = this.#desk.tools
    box.style.setProperty('--ubc-table-box-size', `${box.clientWidth}px`)
    const nameCell = table.querySelector<HTMLElement>('[data-ubc-name]')
    const most = box.clientWidth * nameShare
    const least = nameCell ? parseFloat(getComputedStyle(nameCell).fontSize) * nameLetters : 0
    if (nameCell) box.style.setProperty('--ubc-table-name-size', `${Math.max(most, least)}px`)
    const isWide = scrolls && box.scrollWidth > box.clientWidth + 1
    const name = this.#desk.host.element.getAttribute('aria-label') ?? (table.caption && wordsIn(table.caption))
    const stays = isWide && nameCell !== null && least <= most
    table.toggleAttribute('data-ubc-stays', stays)
    box.style.scrollPaddingInline = `${(stays ? nameCell.offsetWidth : 0) + ringRoom}px ${ringRoom}px`
    this.markScrolled()
    setAttribute(box, 'tabindex', isWide ? '0' : undefined)
    setAttribute(box, 'role', isWide ? 'region' : undefined)
    setAttribute(box, 'aria-label', isWide ? name || 'Table' : undefined)
  }

  keepFocus(table: HTMLTableElement): void {
    const control = [table.querySelector<HTMLElement>('.ubc-sort'), this.#desk.tools.search].find(
      (each) => each?.getClientRects().length,
    )
    if (!control && !table.hasAttribute('tabindex')) {
      table.tabIndex = -1
      table.addEventListener('blur', () => table.removeAttribute('tabindex'), { once: true })
    }
    ;(control ?? table).focus()
  }

  press(): void {
    this.#isPressed = true
    for (const end of ['pointerup', 'pointercancel'])
      addEventListener(
        end,
        () => {
          this.#isPressed = false
        },
        { once: true },
      )
  }

  /** A browser does not scroll to a link that gets the focus when a part of it shows already. This shows all of it, with its ring, beside the names. */
  showWhole(focused: Element): void {
    // Not for a mouse: what it presses would move away under it.
    if (
      this.#isPressed ||
      !this.#desk.tools.box.hasAttribute('tabindex') ||
      focused.closest('[data-ubc-name]') ||
      !focused.closest('td, th')
    )
      return
    focused.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
  }

  markScrolled(): void {
    const { host, tools } = this.#desk
    const { table } = host
    table?.toggleAttribute(
      'data-ubc-scrolled',
      table.hasAttribute('data-ubc-stays') && Math.abs(tools.box.scrollLeft) > 1,
    )
  }
}

/** Makes the fit of one table. */
export const makeFit = (desk: Needs): Fit => new FitOfTable(desk)
