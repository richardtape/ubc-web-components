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

/** A part of the page that can scroll, with the words that say how much more there is. */
function makePart(name: string, label: string, slotName: string, tag = 'div'): Part {
  const [area, scroller, slot, more] = [document.createElement(tag), document.createElement('div'), document.createElement('slot'), document.createElement('p')]
  area.className = name
  area.part.add(name)
  scroller.className = 'scroller'
  slot.name = slotName
  more.className = 'more'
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

const isTooTall = ({ scroller }: Part) => scroller.scrollHeight > scroller.clientHeight + 1
const isTooWide = ({ scroller }: Part) => scroller.scrollWidth > scroller.clientWidth + 1

const tableIn = (part: HTMLElement) => part instanceof HTMLTableElement ? part : part.localName === 'ubc-table' ? part.querySelector('table') : null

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
    isMoreBeside ? `${what} below, and there is more to the right. Scroll to see all of it.` : `${what} below. Scroll to see ${them}.`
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
 * @element ubc-stage
 * @attr {"light"|"dark"} scheme - The colours. The default is "light", also when the computer uses dark colours.
 * @slot title - The question, in a heading. A paragraph here is a smaller line below the question.
 * @slot - The answers. A chart or a table fills the space.
 * @slot aside - A line at the bottom, such as how to join. Put a code in `<code>`, or in an element with `class="join-code"`, as in the aside of ubc-app.
 * @csspart title - The area of the question.
 * @csspart content - The area of the answers.
 * @csspart aside - The line at the bottom.
 */
export class UbcStage extends UbcElement {
  static tag = 'ubc-stage'
  static observedAttributes = ['scheme']
  // The settings, as properties. `define` makes them from the attributes.
  declare scheme: 'light' | 'dark' | null | undefined
  // The elements in the slots belong to the page, so theme.css styles them. It also sets the colours of the page.
  static styles = `
    :host { display: block }
    .page { display: flex; flex-direction: column; block-size: 100dvh; padding: var(--ubc-stage-padding, 4.5vh 4vw 0) }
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

    .title, .content, .aside { display: flex; flex-direction: column; min-inline-size: 0; min-block-size: 0 }
    .scroller { flex: 1 1 auto; min-block-size: 0; display: flex; flex-direction: column }
    .scrolls > .scroller { margin: -0.375rem; padding: 0.375rem; overflow: auto; outline-offset: 0 } /* room for the ring of what is inside */
    .title { position: relative; isolation: isolate; font-size: var(--ubc-text-stage); line-height: 1.12; color: var(--ubc-stage-title-text, var(--ubc-color-text)) }
    /* The band. A shadow takes no space, so it reaches the edges of the window and makes nothing scroll. */
    .title::before {
      content: "";
      position: absolute;
      z-index: -1;
      inset: 0 0 -2.5vh;
      box-shadow: 0 0 0 200vmax var(--ubc-stage-title-background, transparent);
      background: var(--ubc-stage-title-background, transparent);
      clip-path: inset(-200vmax -200vmax 0);
    }
    .title .scroller { justify-content: space-between; padding-block-end: 0.08em } /* room for the tail of a g */
    .content { font-size: var(--ubc-stage-size, var(--ubc-text-m)); line-height: 1.25 }
    .content .scroller.has-loose-words { display: block }
    .content ::slotted(:is(table, ubc-cards, ubc-chart, ubc-table)) { flex: 1 0 auto }
    .more { flex: none; min-block-size: calc(1.25em + 0.5rem + 2px); margin: 0.75rem 0 0; padding-block-start: 0.5rem; border-block-start: 2px solid var(--ubc-color-text); font-size: max(24px, 1.5rem); line-height: 1.25; font-weight: 700 }

    .aside {
      flex: none;
      max-block-size: 40%;
      padding-block: 2.2vh 2.6vh;
      font-size: max(24px, min(2vw, 3.5vh));
      line-height: 1.25;
    }
    .aside .scroller { flex-flow: row wrap; align-items: baseline; justify-content: var(--ubc-stage-aside-align, space-between); gap: 0 5vw; margin-block-end: -0.2em; padding-block-end: 0.2em } /* room for the tail of a letter in a typeface that is tall */

    /* A phone, a small window, or a person who zooms in: an ordinary page, which scrolls. */
    @media (width < 48rem) or (height < 30rem) {
      .page { block-size: auto; min-block-size: 100dvh; padding: 1.5rem 1.25rem 0 }
      .body { display: flex; flex-direction: column; gap: 1.5rem }
      .title { font-size: max(var(--ubc-text-xl), 1.6 * var(--ubc-stage-size, var(--ubc-text-m))) }
      .title::before { inset-block-end: -0.75rem }
      .aside { max-block-size: none; padding-block: 1.25rem }
    }
  `
  #page = document.createElement('div')
  #body = document.createElement('div')
  #title = makePart('title', 'Question', 'title')
  #content = makePart('content', 'Content', '')
  #aside = makePart('aside', 'Details', 'aside', 'aside')
  #again = () => this.changed()
  /** This finds what the page does not say, such as a picture that arrives. */
  #sizes = new ResizeObserver(this.#again)

  constructor() {
    super()
    this.#page.className = 'page'
    this.#body.className = 'body'
    this.#body.append(this.#title.area, this.#content.area)
    this.#page.append(this.#body, this.#aside.area)
    this.shadowRoot.append(this.#page)
    for (const part of [this.#title, this.#content, this.#aside]) part.scroller.addEventListener('scroll', () => setText(part.more, whatIsLeft(part)))
    this.shadowRoot.addEventListener('slotchange', () => {
      this.#sizes.disconnect()
      for (const child of this.children) this.#sizes.observe(child)
      this.changed()
    })
    new MutationObserver(this.#again).observe(this, { subtree: true, childList: true, characterData: true, attributes: true })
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
    if (scheme !== null && scheme !== 'light' && scheme !== 'dark') this.warn('has a scheme that it does not know: scheme is "light" or "dark".')
    if (this.closest('ubc-app')) {
      this.warn('is a whole page, so it does not work inside <ubc-app>. Put it alone in the <body>.')
      this.#body.removeAttribute('role')
    } else mainUnlessThePageHasOne(this.#body)

    const content = contentOf(this.#content.slot)
    const hasTitle = contentOf(this.#title.slot).length > 0
    this.#title.area.hidden = !hasTitle
    this.#content.area.hidden = content.length === 0
    this.#aside.area.hidden = contentOf(this.#aside.slot).length === 0
    this.#content.scroller.classList.toggle('has-loose-words', content.some((node) => node instanceof Text))
    this.#fit(hasTitle && content.length > 0)
  }

  /**
   * Finds the largest size that fits. It starts from nothing each time, so the same window and content always give the
   * same size, and a fit that starts another fit ends there. All of it is in one frame, so no other size is ever seen.
   */
  #fit(hasBoth: boolean): void {
    const parts = [this.#title, this.#content].filter(({ area }) => !area.hidden)
    const all = [...parts, this.#aside]
    const places = all.map(({ scroller }) => [scroller.scrollLeft, scroller.scrollTop] as const)
    for (const { area } of all) area.classList.remove('scrolls')
    const body = this.#body.classList
    const title = this.#title.area.style
    body.remove('too-full', 'one-row')
    body.toggle('one-part', !hasBoth)
    title.removeProperty('font-size')

    const look = getComputedStyle(this.#body)
    const scrolls = look.display !== 'grid' // the small window in the styles
    let full = false
    if (scrolls) this.#page.style.setProperty('--ubc-stage-size', small)
    else {
      const columns = look.gridTemplateColumns.match(/[\d.]+px/g)?.length ?? 1
      body.toggle('one-row', !hasBoth || columns > 1)
      const largest = parseFloat(getComputedStyle(this.#title.area).fontSize)
      // From step 0 up, both grow. Below step 0 the answers stay at the least size, and only the question becomes smaller.
      const fits = (step: number) => {
        this.#size(least + Math.max(0, step))
        title.fontSize = `${Math.max(least, Math.min(largest, least * ratio + step * (step > 0 ? ratio : 1)))}px`
        return !parts.some((part) => isTooTall(part) || isTooWide(part))
      }
      let low = Math.floor(least - least * ratio)
      let high = Math.max(0, Math.floor(largest / ratio) - least)
      full = !fits(low)
      while (!full && low < high) {
        const middle = Math.ceil((low + high) / 2)
        if (fits(middle)) low = middle
        else high = middle - 1
      }
      fits(low)
      if (full) {
        // A smaller question does not help now. So it becomes smaller only when it does not fit in its own area.
        body.add('too-full')
        fits(0)
        if (isTooTall(this.#title)) fits(low)
      }
    }

    all.forEach((part, i) => {
      // The size of the aside does not depend on the fit, so it can scroll when the rest fits.
      this.#scroll(part, !scrolls && (full || part === this.#aside) && (isTooTall(part) || isTooWide(part)))
      part.scroller.scrollTo(...places[i]!)
      if (!part.more.hidden) setText(part.more, whatIsLeft(part))
    })
  }

  #size(size: number): void {
    this.#page.style.setProperty('--ubc-stage-size', `${size}px`)
  }

  /** Only a part that scrolls is a stop for the keyboard. */
  #scroll({ label, area, scroller, more }: Part, on: boolean): void {
    more.hidden = !on
    area.classList.toggle('scrolls', on)
    for (const [name, value] of [['tabindex', '0'], ['role', 'region'], ['aria-label', label], ['aria-describedby', more.id]] as const)
      if (!on) scroller.removeAttribute(name)
      else if (scroller.getAttribute(name) !== value) scroller.setAttribute(name, value)
  }
}
