// Keeps the focus of a person when the layout of the header changes.
import type { Desk, Focus, Focused } from './desk.ts'

/** Makes what keeps the focus in one ubc-app. */
export function makeFocus({ host, parts }: Pick<Desk, 'host' | 'parts'>): Focus {
  const { nav, header, button, close, dialog, sign } = parts
  let isMoving = false

  /** Whether the focus is on the button, on a link or on Sign out, and whether the page can scroll to show where the focus goes
   * next. It cannot when a person has scrolled away from the focus. In a column the links stay in view while a person reads
   * further down, so there it cannot either. */
  function read(links: HTMLAnchorElement[]): Focused | undefined {
    const part =
      [button, close, sign].find((each) => each === host.root.activeElement) ??
      links.find((each) => each === document.activeElement)
    if (!part) return undefined
    const { top, bottom } = part.getBoundingClientRect()
    return { part, canScroll: bottom > 0 && top < innerHeight && nav.parentElement === header }
  }

  function whileMoving(work: () => void): void {
    isMoving = true
    work()
    isMoving = false
  }

  /** The focus stays on its part. When that part does not show now, the focus goes to the button, or to the first link. */
  function keep(focused: Focused | undefined, links: HTMLAnchorElement[]): void {
    if (!focused) return
    const next = focused.part.checkVisibility() ? focused.part : insteadOfHidden(links)
    if (next === host.root.activeElement || next === document.activeElement) return
    next.focus({ preventScroll: !focused.canScroll })
  }

  function insteadOfHidden(links: HTMLAnchorElement[]): HTMLElement {
    if (dialog.open) return close
    return button.hidden ? (links[0] ?? sign) : button
  }

  return {
    get isMoving() {
      return isMoving
    },
    read,
    whileMoving,
    keep,
  }
}
