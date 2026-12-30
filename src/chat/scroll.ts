// The place of the reader: what they look at stays where it is, and one button goes to the newest message.
import { setText } from '../base.ts'
import type { UbcTurn } from '../elements/turn.ts'
import type { Turn } from '../turns.ts'
import type { Before, Desk, Scroll } from './desk.ts'
import { make } from './make.ts'

/** The parts that the scrolling talks to. */
type Needs = Pick<Desk, 'host' | 'bar' | 'draw'>

/** The space above a message that goes to the top of the window, in px. */
const air = 16

/** A part of the page, and its place when we looked last. */
type Anchor = {
  part: Element
  top: number
  scrolled: number
  height: number
  /** The page keeps to this part until the person scrolls. */
  isFixed: boolean
}

class ScrollOfChat implements Scroll {
  #chat: HTMLElement
  #desk: Needs
  readonly latest = make('button', 'link latest', { type: 'button', part: 'latest', lang: 'en', hidden: true })
  /** New messages of others that the person did not see. */
  #fresh: string[] = []
  /** This message goes to the top of the window after the next drawing. */
  #goTo: Turn | undefined
  /** A part near the top of the window, and its place in the page. */
  #anchor: Anchor | undefined
  #sizes = new ResizeObserver(() => {
    this.hold()
    // The bar can change its size here, and it is measured itself. So that comes in the next frame.
    requestAnimationFrame(() => this.onResize())
  })

  constructor(chat: HTMLElement, desk: Needs) {
    this.#chat = chat
    this.#desk = desk
    this.latest.addEventListener('click', () => this.#goToLatest())
    this.latest.addEventListener('blur', () => this.#showLatest())
  }

  watch(before: readonly Element[], now: readonly Element[]): void {
    for (const part of before) if (!now.includes(part)) this.#sizes.unobserve(part)
    for (const part of now) if (!before.includes(part)) this.#sizes.observe(part)
  }

  onScroll(): void {
    this.hold()
    this.#showLatest()
  }

  onResize(): void {
    this.#desk.bar.fit()
    this.#showLatest()
  }

  goTo(turn: Turn): void {
    this.#goTo = turn
  }

  forgetPlace(): void {
    this.#anchor = undefined
  }

  addNews(news: readonly Turn[], list: readonly Turn[]): void {
    this.#fresh = [...this.#fresh, ...news.map(({ id }) => id)].filter((id) => list.some((turn) => turn.id === id))
  }

  forgetNews(): void {
    this.#fresh = []
  }

  settle({ isFirst, wasFirst, wasAtEnd, isLastOnly }: Before): void {
    const { turns } = this.#desk.draw
    if (this.#goTo) this.#scrollTo(this.#goTo, isLastOnly)
    else if (!isFirst) {
      // Older messages can come in above, also when the person is at the very top. They still grow after this, as a script draws their
      // words. So the page keeps to the same part until the person scrolls.
      const isOlderAbove = turns[0] !== wasFirst && !turns[0]?.hidden && !!wasFirst && turns.includes(wasFirst)
      if (this.#anchor && isOlderAbove) this.#anchor.isFixed = true
      this.#keep()
      if (wasAtEnd && this.#fresh.length) this.#showNews()
    }
    this.#goTo = undefined
    if (!this.#anchor?.isFixed || this.#anchor.scrolled !== scrollY) this.#mark()
    this.onResize()
  }

  isEndSeen(): boolean {
    const { bar, draw } = this.#desk
    const box = draw.turns.at(-1)?.getBoundingClientRect()
    return !box || (box.bottom > 0 && box.bottom <= innerHeight - bar.cover() + air)
  }

  hold(): void {
    if (this.#anchor) this.#keep() // with no place to keep, the next drawing marks one
  }

  /** The first block that starts in the window. When none does, it is the one that fills the window. */
  #mark(fixed?: Element): void {
    const part = fixed ?? topPartOf(this.#desk.draw.turns.filter((turn) => !turn.hidden))
    this.#anchor = part && {
      part,
      top: part.getBoundingClientRect().top,
      scrolled: scrollY,
      height: document.documentElement.scrollHeight,
      isFixed: !!fixed,
    }
  }

  /** When something above the reader changed its height, the page scrolls by the difference. Then the words stay in their place. */
  #keep(): void {
    const anchor = this.#anchor
    const isThere = !!anchor?.part.isConnected && anchor.part.getClientRects().length > 0
    if (!anchor || !isThere) return this.#mark()
    const isStill = scrollY === anchor.scrolled
    const moved = movedSince(anchor)
    if ((scrollY > 0 || anchor.isFixed) && Math.abs(moved) >= 1) scrollBy({ top: moved, behavior: 'instant' })
    this.#mark(isStill && anchor.isFixed ? anchor.part : undefined)
  }

  /** The message goes to the top of the window. When it is long, its last lines do. The reply grows below it, in room that is there already. */
  #scrollTo(turn: Turn, isFoldable: boolean): void {
    const { bar, draw } = this.#desk
    const element = draw.turnOf(turn)
    if (!element) return
    draw.box.style.minBlockSize = ''
    this.latest.hidden = true // it can take a row of the bar, and it goes when the page is at the end
    const [box, list] = [element.getBoundingClientRect(), draw.box.getBoundingClientRect()]
    const top = box.height > innerHeight / 3 ? box.bottom - innerHeight / 3 : box.top - air
    if (isFoldable) {
      if (box.top < 0 || box.bottom > innerHeight - bar.cover()) scrollBy({ top, behavior: 'instant' })
      return
    }
    // One row of the bar more, because Stop goes at the end of the reply. Then the page does not get shorter below the reader.
    draw.box.style.minBlockSize = `${Math.max(0, top - list.top + innerHeight - bar.cover() + 64)}px`
    scrollBy({ top, behavior: 'instant' })
  }

  /** The person was at the end, so the new messages come into view. The first of them never goes out at the top. */
  #showNews(): void {
    const { bar, draw } = this.#desk
    const first = draw.turns.find((turn) => turn.id === this.#fresh[0])
    const last = draw.turns.at(-1)
    if (!first || !last) return
    const by = Math.min(
      last.getBoundingClientRect().bottom + air - innerHeight + bar.cover(),
      first.getBoundingClientRect().top - air,
    )
    if (by > 0) scrollBy({ top: by, behavior: 'instant' })
  }

  #showLatest(): void {
    const { bar, draw } = this.#desk
    const box = draw.turns.at(-1)?.getBoundingClientRect()
    const isSeen = !box || (box.bottom > 0 && box.top < innerHeight - bar.cover() - air)
    if (isSeen) this.#fresh = []
    this.latest.hidden = !bar.cover() || (isSeen && this.#chat.shadowRoot!.activeElement !== this.latest)
    setText(
      this.latest,
      this.#fresh.length
        ? `${this.#fresh.length} new message${this.#fresh.length === 1 ? '' : 's'}`
        : 'Go to the newest message',
    )
    // The label of the box stands in the same line.
    this.#chat.style.setProperty('--_chat-latest', this.latest.hidden ? '0px' : `${this.latest.offsetWidth + 8}px`)
  }

  #goToLatest(): void {
    const { host, draw } = this.#desk
    const turn = draw.turns.find((each) => each.id === this.#fresh[0]) ?? draw.turns.at(-1)
    if (!turn) return
    scrollBy({ top: turn.getBoundingClientRect().top - air, behavior: 'instant' })
    host.headingOf(turn).focus({ preventScroll: true })
    this.#fresh = []
    this.#showLatest()
  }

  uncover(): void {
    const { host, bar, draw } = this.#desk
    const part = host.focused()
    if (
      !part ||
      (!this.#chat.contains(part) &&
        !draw.turns.some((turn) => turn.shadowRoot.contains(part) || turn.contains(document.activeElement)))
    )
      return
    if (bar.form?.contains(part)) return
    const { top, bottom } = part.getBoundingClientRect()
    const by = Math.min(bottom + 8 - innerHeight + bar.cover(), top - 8)
    if (by > 0 && bar.cover()) scrollBy({ top: by, behavior: 'instant' })
  }
}

/** How far a part moved by itself, in px: not because the person scrolled. */
function movedSince({ part, top, scrolled, height }: Anchor): number {
  // When the page got shorter, the browser itself cut the scroll position at the new end, and that is nobody's wish.
  const { scrollHeight } = document.documentElement
  const isCut = scrollHeight < height && scrollY < scrolled && scrollY >= scrollHeight - innerHeight - 1
  return part.getBoundingClientRect().top - top + (isCut ? 0 : scrollY - scrolled)
}

/** The message, or the block in it, that is first in the window. Each message is below the one before it. */
function topPartOf(turns: readonly UbcTurn[]): Element | undefined {
  let [from, to] = [0, turns.length]
  while (from < to) {
    const middle = (from + to) >> 1
    if (turns[middle]!.getBoundingClientRect().bottom <= 0) from = middle + 1
    else to = middle
  }
  let part: Element | undefined
  for (const turn of turns.slice(from, from + 2))
    for (const each of [turn, ...(turn.prose?.children ?? [])]) {
      const { top } = each.getBoundingClientRect()
      if (part && top > innerHeight) return part
      part = each
      if (top >= 0) return part
    }
  return part
}

/** Makes the scrolling of one conversation. */
export const makeScroll = (chat: HTMLElement, desk: Needs): Scroll => new ScrollOfChat(chat, desk)
