// The list in words of a drawing: whether it is open, and who opened or closed it last.
import type { Host } from './host.ts'

/** The list of one element. The base calls `hear` for each `toggle`, and `open` for each drawing. */
export class WordsList {
  readonly #host: Host
  /** The list that shows, and whether we opened it. */
  #list: HTMLDetailsElement | undefined
  #isOpen = false
  /** A person opened or closed it, so it stays. It is undefined before the first list. */
  #isTheirs: boolean | undefined

  constructor(host: Host) {
    this.#host = host
  }

  /** A person pressed it, or the browser tells us what we did ourselves. */
  hear = () => {
    if (!this.#list || this.#list.open === this.#isOpen) return
    this.#isOpen = this.#list.open
    this.#isTheirs = true
  }

  /** The app asks for `open` now, and that is newer than what the reader did. */
  hearApp(): void {
    this.hear() // its event can still come
    this.#isTheirs = false
  }

  /** Opens or closes the list that is in `root` now. A person can open the one of the server before the script comes. */
  open(root: Element): void {
    this.hear()
    const list = root.querySelector<HTMLDetailsElement>('details.ubc-words') ?? undefined
    this.#list = list
    if (!list) return
    const wants = this.#host.wantsOpen(list)
    if (this.#isTheirs === undefined) {
      this.#isOpen = list.open
      this.#isTheirs = root === this.#host.element && list.open !== wants && list.open !== this.#host.leftOpen(list)
    }
    if (!this.#isTheirs) this.#isOpen = wants
    list.open = this.#isOpen
  }

  /** Whether the look around it is another one now, and wants it the other way. No person touched it. */
  isOutdated(): boolean {
    return !!this.#list?.isConnected && !this.#isTheirs && this.#host.wantsOpen(this.#list) !== this.#isOpen
  }
}
