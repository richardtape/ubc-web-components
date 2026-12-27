import { UbcElement, mainUnlessThePageHasOne, setText } from '../base.ts'

/** The least size of the words on a projector, in px. */
const least = 24
/**
 * Their size in a small window: a phone, or a projector page that a person zooms. The words follow the width, so that a zoom
 * makes them larger, up to more than twice their size on the projector. A line is as wide as 14 of its letters, at 320 px
 * too, because 2.5rem is the space at the two sides. There a name and a number of 12 characters fit.
 */
const small = 'clamp(20px, (100vw - 2.5rem) / 14, 48px)'
/** The question is this many times the size of its answers, up to --ubc-text-stage. */
const ratio = 1.6

type Part = { label: string; area: HTMLElement; scroller: HTMLElement; slot: HTMLSlotElement; more: HTMLElement }

/** The largest whole number from `low` to `high` that fits. `low` is the answer when nothing fits. */
function largestThat(fits: (size: number) => boolean, low: number, high: number): number {
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (fits(middle)) low = middle
    else high = middle - 1
  }
  return low
}

const makeBox = (name: string, tag = 'div') => Object.assign(document.createElement(tag), { className: name })

/** A part of the page that can scroll, with the words that say how much more there is. */
function makePart(name: string, label: string, slotName = name, tag?: string): Part {
  const [area, scroller, slot, more] = [
    makeBox(name, tag),
    makeBox('scroller'),
    document.createElement('slot'),
    makeBox('more', 'p'),
  ]
  area.part.add(name)
  slot.name = slotName
  more.lang = 'en'
  more.id = `${name}-more`
  more.hidden = true
  scroller.append(slot)
  area.append(scroller, more)
  return { label, area, scroller, slot, more }
}

/** Blank words between the tags, and hidden elements, are not content. */
const contentOf = (slot: HTMLSlotElement) =>
  slot.assignedNodes().filter((node) => (node instanceof HTMLElement ? !node.hidden : node.textContent!.trim() !== ''))

const sizeOf = ({ area }: Part) => parseFloat(getComputedStyle(area).fontSize)
const maths = 'math, ubc-formula'
/**
 * Chromium counts the signs of maths that reach a little below their line, such as the 2 of x₂. The area of the title is as high as its lines,
 * so such a title would not fit at any size. Below it there is always room for them.
 */
const reach = ({ area, slot }: Part) =>
  area.classList.contains('title') &&
  contentOf(slot).some((node) => node instanceof Element && (node.matches(maths) || node.querySelector(maths)))
const isTooTall = (part: Part) => {
  const over = part.scroller.scrollHeight - part.scroller.clientHeight
  return over > 1 && !(reach(part) && over <= 1 + sizeOf(part) / 4)
}
const isWhole = (part: Part) => !isTooTall(part) && part.scroller.scrollWidth <= part.scroller.clientWidth + 1

const tableIn = (part: HTMLElement) =>
  part instanceof HTMLTableElement ? part : part.localName === 'ubc-table' ? part.querySelector('table') : null

/** How much of a part a person does not see yet. */
function whatIsLeft({ scroller, slot }: Part): string {
  const { scrollTop, scrollHeight, clientHeight, scrollLeft, scrollWidth, clientWidth } = scroller
  const below = scrollHeight - clientHeight - scrollTop
  const isMoreBeside = scrollWidth - clientWidth - scrollLeft > 1
  if (below <= 1) {
    if (isMoreBeside) return 'There is more to the right. Scroll to see it.'
    const behind = [scrollTop > 1 && 'above', scrollLeft > 1 && 'to the left'].filter(Boolean)
    return `This is the end. There is more ${behind.join(' and ')}.`
  }
  const say = (what: string, them = 'it') =>
    isMoreBeside
      ? `${what} below, and there is more to the right. Scroll to see all of it.`
      : `${what} below. Scroll to see ${them}.`
  const [only, ...others] = contentOf(slot)
  if (!others.length && only instanceof HTMLElement && only.matches('table, ul, ol, ubc-chart, ubc-table')) {
    const edge = scroller.getBoundingClientRect().bottom + 8 // a row that loses only the space below its words is still readable
    const rows = [...(tableIn(only)?.rows ?? only.shadowRoot?.querySelectorAll('li') ?? only.children)]
    const count = rows.filter((row) => row.getBoundingClientRect().bottom > edge).length
    if (count) return say(`${count} more`, count === 1 ? 'it' : 'them')
  }
  return say(`The last ${Math.max(1, Math.round((below / scrollHeight) * 100))}% is`)
}

/**
 * A page for a projector. It fits its window with no scrolling, and makes its words as large as the space allows.
 *
 * It is a whole page, so it does not work inside `<ubc-app>`.
 *
 * It gives its size to its content as `--ubc-stage-size`. An element with parts in its own shadow root reads
 * `var(--ubc-stage-size, var(--ubc-text-m))`. When that element needs more or less space than before, it sends the event `ubc-refit`.
 * A timer sends it too when it needs another place, and not when only its figures change.
 *
 * The words in `side` become smaller when they do not fit, to 24 px and no less. Then the stage has the state `side-full`, so a page can hide a picture there:
 * `ubc-stage:state(side-full) .picture { display: none }`. If the rest does not fit then, the column scrolls. Its content can read its room as `100cqh`.
 * @element ubc-stage
 * @attr {"light"|"dark"} scheme - The colours. The default is "light", also when the computer uses dark colours.
 * @slot title - The question, in a heading. A paragraph here is a smaller line below the question.
 * @slot - The answers. A chart or a table fills the space.
 * @slot side - What is beside the question, such as how to join late. It stands in a column at the side, over the whole height of the window.
 * @slot timer - One `<ubc-timer>`. A clock is in the column at the side, above what is in `side`. A line is at the top, and a sentence is below the question.
 * @slot aside - A line at the bottom, such as how to join. Put a code in `<code>`, or in an element with `class="join-code"`, as in the aside of ubc-app.
 * @csspart title - The area of the question.
 * @csspart content - The area of the answers.
 * @csspart side - The column at the side.
 * @csspart aside - The line at the bottom.
 */
export class UbcStage extends UbcElement {
  static tag = 'ubc-stage'
  static observedAttributes = ['scheme']
  // The settings, as properties. `define` makes them from the attributes.
  declare scheme: 'light' | 'dark' | null | undefined
  // The elements in the slots belong to the page, so theme.css styles them. It also sets the colours of the page.
  // A page loads each word in this text, so what it needs to say is here:
  // - A part that scrolls has room for the ring of what is inside. The other small spaces are for the tail of a letter, such as g.
  // - `.title::before` is the band. A shadow takes no space, so it reaches the edges of the window and makes nothing scroll.
  // - The column at the side is not in the flow, so a large clock grows to the left and moves nothing below it.
  // - The space around the words in the column is a margin: words that go into a padding would still count as words that fit.
  // - The timer fills its place, to the edges, so it brings its own space around its words. What is below it in the column always gets one half, so no word of the timer moves it.
  // - The media query is for a phone, a small window, or a person who zooms in: an ordinary page, which scrolls.
  static styles = `
    :host { display: block }
    .all { display: flex; flex-direction: column; block-size: 100dvh }
    .rest { flex: auto; min-block-size: 0 }
    .rest, .timer { display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); position: relative }
    .page { --_ubc-side: var(--ubc-stage-side-width, 23%); display: flex; flex-direction: column; padding: var(--ubc-stage-padding, 4.5vh 4vw 0) }
    .page.wide { --_ubc-side: 33% }
    .body {
      flex: 1;
      display: grid;
      grid-template: fit-content(100%) minmax(0, 1fr) / var(--ubc-stage-columns, minmax(0, 1fr));
      gap: var(--ubc-stage-gap, 3.5vh 5vw);
      min-block-size: 0;
    }
    .body.one-row { grid-template-rows: minmax(0, 1fr) }
    .body.one-part { grid-template-columns: minmax(0, 1fr) }
    .body.too-full:not(.one-row) { grid-template-rows: fit-content(60%) minmax(0, 1fr) }

    .title, .content, .side, .aside { display: flex; flex-direction: column; min-inline-size: 0; min-block-size: 0 }
    .scroller { flex: 1 1 auto; min-block-size: 0; display: flex; flex-direction: column }
    .scrolls > .scroller { margin: -0.375rem; padding: 0.375rem; overflow: auto; outline-offset: 0 }
    .title { position: relative; isolation: isolate; font-size: var(--ubc-text-stage); line-height: 1.12; color: var(--ubc-stage-title-text, var(--ubc-color-text)) }
    .title::before {
      content: "";
      position: absolute;
      z-index: -1;
      inset: 0 0 -2.5vh;
      box-shadow: 0 0 0 200vmax var(--ubc-stage-title-background, transparent);
      background: var(--ubc-stage-title-background, transparent);
      clip-path: inset(-200vmax -200vmax 0);
    }
    .title .scroller { justify-content: space-between; padding-block-end: 0.08em }
    .content { font-size: var(--ubc-stage-size, var(--ubc-text-m)); line-height: 1.25 }
    .content .scroller.has-loose-words { display: block }
    .content ::slotted(:is(table, ubc-cards, ubc-chart, ubc-table)) { flex: 1 0 auto }
    .more { flex: none; min-block-size: calc(1.25em + 0.5rem + 2px); margin: 0.75rem 0 0; padding-block-start: 0.5rem; border-block-start: 2px solid var(--ubc-color-text); font-size: max(24px, 1.5rem); line-height: 1.25; font-weight: 700 }

    .aside, .side, .timer { font-size: max(24px, min(2vw, 3.5vh)); line-height: 1.25 }
    .aside, .timer { flex: none }
    .aside { max-block-size: 40%; padding-block: 2.2vh 2.6vh }
    .aside .scroller { flex-flow: row wrap; align-items: baseline; justify-content: var(--ubc-stage-aside-align, space-between); gap: 0 5vw; margin-block-end: -0.2em; padding-block-end: 0.2em }

    .side { position: absolute; inset-block: 0; inset-inline-end: 0; inline-size: var(--_ubc-side); background: var(--ubc-stage-side-background, var(--ubc-color-surface)) }
    .page:has(.side:not([hidden])) { margin-inline-end: var(--_ubc-side) }
    .body:not(:has(> .timer)):has(~ .side:not([hidden]) + [hidden]) { margin-block-end: 3vh }
    .side > .scroller { display: block; margin: 3vh 2vw; container-type: size }
    .side.scrolls > .scroller { margin: calc(3vh - 0.375rem) calc(2vw - 0.375rem) 0 }
    .side > .more { margin: 0 2vw 3vh }

    .timer { z-index: 1; min-block-size: 0 }
    .all > .large::slotted(*) { max-block-size: 50dvh }
    .side > .timer { flex-basis: 50% }
    .side > .timer:has(+ [hidden]) { flex-basis: 100% }
    .side > .large { inline-size: 64vw; align-self: end }
    .page:has(.side > .large) { margin-inline-end: 64vw }
    .page:has(.body > .timer) { padding: 0 }
    .page:has(.body > .timer) > .aside { padding-inline: 4vw }

    @media (width < 48rem) or (height < 30rem) {
      .all { block-size: auto; min-block-size: 100dvh }
      .page { margin: 0 !important; padding: 1.5rem 1.25rem 0 }
      .side { position: static; inline-size: auto; margin: 1.5rem -1.25rem 0 }
      .side > .scroller { margin: 1.25rem; container-type: inline-size }
      .body { display: flex; flex-direction: column; gap: 1.5rem; margin: 0 !important }
      .title { font-size: max(var(--ubc-text-xl), 1.6 * var(--ubc-stage-size, var(--ubc-text-m))) }
      .title::before { inset-block-end: -0.75rem }
      .aside { max-block-size: none; padding-block: 1.25rem }
    }
  `
  #all = makeBox('all')
  #page = makeBox('page')
  #body = makeBox('body')
  #title = makePart('title', 'Question')
  #content = makePart('content', 'Content', '')
  #side = makePart('side', 'Beside the question')
  #aside = makePart('aside', 'Details', 'aside', 'aside')
  #timer = makeBox('timer', 'slot') as HTMLSlotElement
  #states = this.attachInternals().states
  /** All of them, in the order of the page. */
  #parts = [this.#title, this.#content, this.#side, this.#aside]
  #again = () => this.changed()
  /** This finds what the page does not say, such as a picture that arrives. */
  #sizes = new ResizeObserver(this.#again)

  constructor() {
    super()
    const rest = makeBox('rest')
    this.#timer.name = 'timer'
    this.#body.append(this.#title.area, this.#content.area)
    this.#page.append(this.#body, this.#side.area, this.#aside.area)
    rest.append(this.#page)
    this.#all.append(this.#timer, rest)
    this.shadowRoot.append(this.#all)
    for (const part of this.#parts) part.scroller.addEventListener('scroll', () => setText(part.more, whatIsLeft(part)))
    this.shadowRoot.addEventListener('slotchange', () => {
      this.#sizes.disconnect()
      for (const child of this.children) this.#sizes.observe(child)
      this.changed()
    })
    new MutationObserver(this.#again).observe(this, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    })
    // The element that sends this has drawn in this frame. So fit now, before the browser shows the frame.
    this.addEventListener('ubc-refit', () => this.render())
  }

  connectedCallback(): void {
    super.connectedCallback()
    addEventListener('resize', this.#again)
  }

  disconnectedCallback(): void {
    removeEventListener('resize', this.#again)
  }

  protected render(): void {
    const scheme = this.getAttribute('scheme')
    if (scheme !== null && scheme !== 'light' && scheme !== 'dark')
      this.warn('has a scheme that it does not know: scheme is "light" or "dark".')
    if (this.closest('ubc-app')) {
      this.warn('is a whole page, so it does not work inside <ubc-app>. Put it alone in the <body>.')
      this.#body.removeAttribute('role')
    } else mainUnlessThePageHasOne(this.#body)

    this.#arrange()
    this.#content.scroller.classList.toggle(
      'has-loose-words',
      contentOf(this.#content.slot).some((node) => node instanceof Text),
    )
    this.#fit()
  }

  /** Shows the parts that have content, and puts the timer where its look needs it. */
  #arrange(): void {
    // In the small window in the styles, the timer is always at the top.
    const [timer] = getComputedStyle(this.#body).display === 'grid' ? (contentOf(this.#timer) as HTMLElement[]) : []
    const is = (state: string) => !!timer?.matches(`:state(${state}), :not(:defined)[look=${state}]`)
    const isLarge = is('large')
    for (const { area, slot } of this.#parts) area.hidden = !contentOf(slot).length
    this.#side.scroller.hidden = this.#side.area.hidden
    const isAlone = this.#title.area.hidden && this.#content.area.hidden
    const place = !timer
      ? this.#all
      : isAlone
        ? this.#body
        : is('line')
          ? this.#all
          : is('sentence')
            ? this.#title.area
            : this.#side.area
    const isBelow = place === this.#title.area && !isLarge
    this.#timer.classList.toggle('large', isLarge)
    place.hidden = false
    // Only when it is not there: each move sends a slotchange, and that asks for a new fit.
    if (place[isBelow ? 'lastChild' : 'firstChild'] !== this.#timer) place[isBelow ? 'append' : 'prepend'](this.#timer)
    // A clock needs a wider column, unless the page has its own width for it.
    this.#page.classList.toggle(
      'wide',
      place === this.#side.area && !getComputedStyle(this).getPropertyValue('--ubc-stage-side-width'),
    )
  }

  /**
   * Finds the largest size that fits. It starts from nothing each time, so the same window and content always give the
   * same size, and a fit that starts another fit ends there. All of it is in one frame, so no other size is ever seen.
   */
  #fit(): void {
    const parts = [this.#title, this.#content].filter(({ area }) => !area.hidden)
    const hasBoth = parts.length > 1
    const places = this.#parts.map(({ scroller }) => [scroller.scrollLeft, scroller.scrollTop] as const)
    for (const { area, more } of this.#parts) {
      area.classList.remove('scrolls')
      area.style.removeProperty('font-size')
      more.hidden = true // or its own height counts, and the same content does not give the same size
    }
    const body = this.#body.classList
    const title = this.#title.area.style
    body.remove('too-full', 'one-row')
    body.toggle('one-part', !hasBoth)

    const look = getComputedStyle(this.#body)
    const scrolls = look.display !== 'grid' // the small window in the styles
    let full = false
    this.#states.delete('side-full')
    if (scrolls) this.#size(small)
    else {
      const columns = look.gridTemplateColumns.split('px').length - 1 // each column has its width in px here
      body.toggle('one-row', columns > 1 || !hasBoth)
      const largest = sizeOf(this.#title)
      // From step 0 up, both grow. Below step 0 the answers stay at the least size, and only the question becomes smaller.
      const fits = (step: number) => {
        this.#size(`${least + Math.max(0, step)}px`)
        title.fontSize = `${Math.max(least, Math.min(largest, least * ratio + step * (step > 0 ? ratio : 1)))}px`
        return parts.every(isWhole)
      }
      const low = Math.floor(least - least * ratio)
      full = !fits(low)
      if (full) {
        // A smaller question does not help now. So it becomes smaller only when it does not fit in its own area.
        body.add('too-full')
        fits(0)
        if (isTooTall(this.#title)) fits(low)
      } else fits(largestThat(fits, low, Math.max(0, Math.floor(largest / ratio) - least)))

      // The column has a size of its own: the question does not wait for it.
      const most = Math.floor(sizeOf(this.#side))
      const fitsSide = (size: number) => {
        this.#side.area.style.fontSize = `${size}px`
        return isWhole(this.#side)
      }
      if (!fitsSide(least)) this.#states.add('side-full') // now a page can hide a picture, so the next line measures again
      fitsSide(largestThat(fitsSide, least, most))
    }

    this.#parts.forEach((part, i) => {
      // The side and the aside do not depend on this fit, so each can scroll when the rest fits.
      this.#scroll(part, !scrolls && (full || !parts.includes(part)) && !isWhole(part))
      part.scroller.scrollTo(...places[i]!)
      if (!part.more.hidden) setText(part.more, whatIsLeft(part))
    })
  }

  #size(size: string): void {
    this.#page.style.setProperty('--ubc-stage-size', size)
  }

  /** Only a part that scrolls is a stop for the keyboard. */
  #scroll({ label, area, scroller, more }: Part, on: boolean): void {
    more.hidden = !on
    area.classList.toggle('scrolls', on)
    for (const [name, value] of [
      ['tabindex', '0'],
      ['role', 'region'],
      ['aria-label', label],
      ['aria-describedby', more.id],
    ] as const)
      if (!on) scroller.removeAttribute(name)
      else if (scroller.getAttribute(name) !== value) scroller.setAttribute(name, value)
  }
}
