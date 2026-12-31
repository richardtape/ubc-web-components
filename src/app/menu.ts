// The menu behind the button: it opens and closes, and gives the focus back to the button.
import type { Desk, Menu } from './desk.ts'

type Needs = Pick<Desk, 'host' | 'parts' | 'focus'>

class MenuOfApp implements Menu {
  #desk: Needs
  /** It is there while the menu is open. It stops the listeners of the open menu. */
  #open: AbortController | undefined

  constructor(desk: Needs) {
    this.#desk = desk
  }

  listen(): void {
    const { thing, button, list, dialog, close } = this.#desk.parts
    button.addEventListener('click', () => this.set(!this.#open))
    list.addEventListener(
      'click',
      (event) => {
        if (event.composedPath().some((each) => each instanceof HTMLAnchorElement)) this.#closeAndFocusButton()
      },
      true,
    ) // before the app hears it, so the app can put the focus somewhere else
    close.addEventListener('click', () => this.#closeAndFocusButton())
    dialog.addEventListener('cancel', (event) => {
      // the Back button of a phone
      event.preventDefault()
      this.#closeAndFocusButton()
    })
    thing.addEventListener('click', () => this.set(false)) // it can be between the button and the list
  }

  set(isOpen: boolean): void {
    const { button } = this.#desk.parts
    button.ariaExpanded = String(isOpen)
    if (isOpen === Boolean(this.#open)) return
    this.#open?.abort()
    this.#open = isOpen ? new AbortController() : undefined
    this.showList(true)
    if (this.#open) this.#listenToPage(this.#open.signal)
  }

  #listenToPage(signal: AbortSignal): void {
    const { dialog } = this.#desk.parts
    const listening = { signal, capture: true }
    for (const name of ['pointerup', 'click', 'keyup']) document.addEventListener(name, this.#closeOutside, listening)
    // A move inside this element shows only at its root.
    for (const each of [document, this.#desk.host.root]) each.addEventListener('focusin', this.#closeOutside, listening)
    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Escape' && !dialog.open) this.#closeAndFocusButton()
      },
      listening,
    ) // the browser tells an open dialog itself, and only the top one
  }

  /** The open menu covers the content, so it closes when the focus goes there. But "push" covers nothing, and the page moves when
   * it closes. So it waits until the press or the key has done its work: else a finger could press what moved under it.
   * A finger that scrolls the page sends no pointerup and no click, so the menu stays open then. */
  #closeOutside = (event: Event): void => {
    const { nav, list, dialog } = this.#desk.parts
    const isTab = (event as KeyboardEvent).key === 'Tab'
    const part = event.composedPath()[0] as Element
    if (event.type === 'keyup' && !isTab) return
    const isLate = isTab || event.type === 'click'
    if (
      !this.#desk.focus.isMoving &&
      !dialog.open &&
      isLate === list.matches('.is-push') &&
      !event.composedPath().includes(nav)
    ) {
      this.set(false)
      if (isTab) part.scrollIntoView({ block: 'nearest' }) // the page moved up
    }
    // Firefox does not scroll to a link that is only in part under the line of the person. A press must not move what it presses.
    if (event.type === 'focusin' && dialog.open && part.matches(':focus-visible'))
      part.scrollIntoView({ block: 'nearest' })
  }

  #closeAndFocusButton(): void {
    const { button } = this.#desk.parts
    if (!this.#open) return
    this.set(false) // first, because nothing behind an open dialog takes the focus
    button.focus()
  }

  /** A dialog that a move took out of the page is not modal any more, so it opens again. */
  showList(isMenu: boolean): void {
    const { list, dialog, top, who } = this.#desk.parts
    list.hidden = isMenu && !this.#open
    const isModal = Boolean(this.#open) && list.parentElement === dialog
    this.#desk.host.states[isModal ? 'add' : 'delete']('full')
    if (!isModal || !dialog.matches(':modal')) {
      dialog.close()
      if (isModal) dialog.showModal()
    }
    // The browser scrolls a link that gets the focus to above the line of the person, with room for the ring.
    const line = who.offsetHeight
    const isPinned = isModal && line * 4 < innerHeight - top.offsetHeight
    dialog.className = isPinned ? 'pin' : ''
    dialog.style.scrollPaddingBlockEnd = isPinned ? `${line + 8}px` : ''
  }

  hold(): () => void {
    const { list, dialog, header, frame } = this.#desk.parts
    // While the element measures, the open menu is out of its place. The page keeps its height, so the browser does not scroll it.
    if (this.#open) {
      const box = frame.getBoundingClientRect()
      header.style.minBlockSize = `${header.offsetHeight}px` // or Firefox scrolls when "push" is out of its place
      frame.style.minBlockSize = `${Math.max(box.bottom, list.getBoundingClientRect().bottom) - box.top}px`
    }
    const scrolled = dialog.scrollTop
    return () => {
      dialog.scrollTop = scrolled
      header.style.minBlockSize = ''
      frame.style.minBlockSize = ''
    }
  }
}

/** Makes the menu of one ubc-app. */
export const makeMenu = (desk: Needs): Menu => new MenuOfApp(desk)
