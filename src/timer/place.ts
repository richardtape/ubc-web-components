// The place of ubc-timer: the strip at the edges of the window, whether it stays at the top, and the large clock that becomes a strip.
import type { Before, Desk, Layout, Look, Place } from './desk.ts'
import { keepRoom } from './room.ts'

type Needs = Pick<Desk, 'host' | 'parts' | 'order' | 'still' | 'stage'>

/** The part of the page that the strip is as wide as, if nothing of the page is beside the timer. */
function areaOf(timer: HTMLElement): Element | null | undefined {
  const parent = timer.parentElement
  // A timer can be in the form of the answers. Then its button for more time sends them too.
  const page = parent?.localName === 'form' ? parent.parentElement : parent
  if (page === document.body) return page
  if (page?.localName !== 'ubc-app' || page.querySelector(':scope > [slot="aside"]')) return undefined
  return page.shadowRoot?.querySelector('[part="content"]')
}

/** The most that a strip can take from the window, in px. It is the window without the keyboard of a phone, which must not move the buttons. */
const mostHeight = () => innerHeight / 4

/** The window has room for a strip of this height that stays. It must leave three quarters of the window for the page, and the window must have 30rem. */
const hasRoom = (bar: number, rem: number) =>
  bar <= mostHeight() && visualViewport!.height >= Math.max(4 * bar, 30 * rem)

class PlaceOfTimer implements Place {
  #timer: HTMLElement
  #desk: Needs
  isMoved = true
  /** The strip stays at the top, or will when the page scrolls past the large clock. */
  #stays = false
  /** The page scrolled past the large clock, so its strip shows. */
  #isPast = false
  #scrolled: IntersectionObserver | undefined
  /** The heights of the large clock and of its strip, as each was when it showed. The strip has 0 until it did, after each change. */
  #tall = 0
  #thin = 0
  #sizes = new ResizeObserver(() => this.move())

  constructor(timer: HTMLElement, desk: Needs) {
    this.#timer = timer
    this.#desk = desk
  }

  markMoved(): void {
    this.isMoved = true
  }

  move(): void {
    this.isMoved = true
    this.#desk.host.changed()
  }

  isOnPage(): boolean {
    return !this.#timer.closest('ubc-stage') && this.#desk.parts.strip.getClientRects().length > 0
  }

  isFace(isClock: boolean): boolean {
    if (!isClock) this.#isPast = false
    return isClock && !this.#isPast
  }

  forgetHeight(): void {
    this.#thin = 0
  }

  onFocusOut(): void {
    // A sentence can stay at the top only because a person is on a button in it.
    if (this.#stays && this.#desk.host.isOn('sentence')) this.move()
  }

  arrive(): void {
    const { strip, below } = this.#desk.parts
    for (const each of [this.#timer, strip, below]) this.#sizes.observe(each)
    this.isMoved = true
  }

  leave(): void {
    this.#sizes.disconnect()
    this.#scrolled?.disconnect()
    this.#stays = this.#isPast = false
    keepRoom()
    for (const each of this.#desk.host.all()) each.place.move() // the next one can stay now
  }

  put(layout: Layout, before?: Before): void {
    const { stage, parts } = this.#desk
    this.isMoved = false
    stage.choose(layout.isOnStage)
    this.#scrolled?.disconnect()
    parts.strip.classList.toggle('on-stage', layout.isOnStage)
    parts.strip.classList.toggle('on-page', !layout.isOnStage)
    if (layout.isOnStage) this.#putOnStage(layout)
    else this.#putOnPage(layout, before)
  }

  /** The stage gives the timer its place. */
  #putOnStage(layout: Layout): void {
    const { order, parts } = this.#desk
    const { strip, inStrip, below } = parts
    strip.classList.toggle(
      'alone',
      this.#timer.matches('ubc-stage:not(:has(> :not([slot="timer"], [slot="side"], [slot="aside"], [hidden]))) > *'),
    )
    strip.classList.remove('stays', 'face')
    strip.style.margin = strip.style.insetBlockStart = inStrip.style.padding = below.style.blockSize = ''
    order.setCompact(false)
    order.put(layout)
  }

  /** Puts the strip at the edges of the window, and all parts in their places. Then it finds whether the strip can stay. */
  #putOnPage(layout: Layout, before: Before | undefined): void {
    const { parts, still } = this.#desk
    const { strip } = parts
    const isClock = layout.look === 'clock'
    const area = areaOf(this.#timer) || parts.below
    // The height of the strip of the clock. Until it has shown, this is its row alone. A guess that is too high would show the strip
    // too early, and then the large clock again.
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
    const guess = this.#thin || 3.75 * rem
    strip.classList.toggle('face', layout.isFace)
    this.#keepHeight(layout, guess)
    this.#reachEdges(layout.look, area)

    const first = this.#desk.host.all().find((each) => each.place.isOnPage())?.place
    const canStay = first === this && this.#mayStay(layout.look)
    this.#fit(layout)
    const { empty, bar = guess } = this.#readHeights(layout)
    const stays = canStay && hasRoom(bar, rem)
    strip.style.insetBlockStart = stays && empty ? `${-empty}px` : ''
    strip.classList.toggle('stays', stays && !layout.isFace)
    if (!first || first === this) keepRoom(stays ? bar : undefined)
    if (isClock) this.#watchScroll(stays, bar)
    this.#tellOthers(stays)
    if (before) still.settle(before, stays, isClock)
  }

  /** The strip and .below are together as high as the large clock, so the page does not move. */
  #keepHeight({ look, isFace }: Layout, bar: number): void {
    this.#desk.parts.below.style.blockSize = look === 'clock' && !isFace ? `${this.#tall - bar}px` : ''
  }

  /** Puts the strip at the edges of `area`. A width of 100vw would be too wide by a scrollbar. */
  #reachEdges(look: Look, area: Element): void {
    const { strip, inStrip, below } = this.#desk.parts
    const [outer, inner] = [area.getBoundingClientRect(), below.getBoundingClientRect()]
    const above = parseFloat(getComputedStyle(area).paddingTop)
    const [left, right] = [inner.left - outer.left, outer.right - inner.right]
    // Where the strip starts with no margin, also while it stays at the top. The margins of the app's
    // parts stay in .below (flow-root), so its top shows this. A margin that goes for a moment would scroll the page in Safari.
    const { marginTop, marginBottom } = getComputedStyle(strip)
    const start = inner.top - parseFloat(marginBottom) - strip.getBoundingClientRect().height - parseFloat(marginTop)
    // With nothing above it, it goes up to the header. A sentence is ordinary words of the page.
    const top = look !== 'sentence' && start - outer.top - above < 1 ? above : 0
    strip.style.marginTop = top ? `${-top}px` : ''
    strip.style.marginInline = `${-left}px ${-right}px`
    // A strip that is only as wide as the content brings its own space.
    inStrip.style.paddingInline = area === below ? '' : `${left}px ${right}px`
  }

  /** Two strips would cover each other, so only the first timer that shows asks this.
   * A sentence stays in the last minute and at the end, and as long as a person is on a button in it. */
  #mayStay(look: Look): boolean {
    return (
      look !== 'sentence' ||
      this.#timer.matches(':is(:state(last), :state(up))') ||
      (this.#stays && this.#timer.matches(':focus-within'))
    )
  }

  /** The height of the empty lines above our words in a sentence, when our words are this high. */
  #emptyAbove(words: number): number {
    return Math.max(0, this.#desk.parts.usual.getBoundingClientRect().height - words)
  }

  /** The height of the strip, with or without the buttons of the app. A sentence of more lines counts as one line, as in the last minute.
   * So the buttons have one place from the start. */
  #measure(layout: Layout, isCompact: boolean): number {
    const { order, parts } = this.#desk
    order.setCompact(isCompact)
    order.put(layout)
    return (
      parts.strip.getBoundingClientRect().height -
      (layout.look === 'sentence' ? this.#emptyAbove(parseFloat(getComputedStyle(parts.sentence).lineHeight)) : 0)
    )
  }

  /** Puts all parts in their places. If the strip is too high only because of the buttons of the app, they go below it. */
  #fit(layout: Layout): void {
    const most = mostHeight()
    this.#desk.parts.strip.classList.toggle('stays', !layout.isFace)
    if (this.#measure(layout, false) > most && !layout.isFace && this.#measure(layout, true) > most)
      this.#measure(layout, false)
  }

  /** Remembers how high the timer is now. `bar` is the height of the strip that stays, and a large clock has none yet.
   * The empty lines above our words go out of the window when the sentence stays. */
  #readHeights(layout: Layout): { empty: number; bar?: number } {
    const { strip, timeLeft, sentence } = this.#desk.parts
    const { height } = strip.getBoundingClientRect()
    const empty = timeLeft.parentElement === sentence ? this.#emptyAbove(timeLeft.getBoundingClientRect().height) : 0
    if (layout.isFace) {
      this.#tall = height
      return { empty }
    }
    const bar = height - empty
    if (layout.look === 'clock') this.#thin = height
    this.#keepHeight(layout, bar)
    return { empty, bar }
  }

  /** The large clock shows while a part of it is in sight below a strip of this height. After that the strip shows, if it can stay. */
  #watchScroll(stays: boolean, bar: number): void {
    const show = (isPast: boolean) => {
      if (this.#isPast === isPast) return
      this.#isPast = isPast
      this.move()
    }
    if (!stays) return show(false)
    // It looks at the end of the clock, and at all of the page below: a page can go from the top to the end in one step.
    this.#scrolled = new IntersectionObserver(([entry]) => show(!entry!.isIntersecting), {
      rootMargin: `${-Math.floor(bar)}px 0px 1000000px`,
    })
    this.#scrolled.observe(this.#desk.parts.below)
  }

  /** The other timers can stay, or not any more, when this one changes. */
  #tellOthers(stays: boolean): void {
    if (stays === this.#stays) return
    this.#stays = stays
    for (const { place } of this.#desk.host.all()) if (place !== this) place.move()
  }
}

/** Makes the place of one timer. */
export const makePlace = (timer: HTMLElement, desk: Needs): Place => new PlaceOfTimer(timer, desk)
