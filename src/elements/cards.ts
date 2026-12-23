import { UbcElement, drawEach, setText } from '../base.ts'
import { makeVoice, voiceStyles } from '../announce.ts'

export type CardItem = { id: string; text: string; by?: string | null; hidden?: boolean | null }

const isItems = (value: unknown): value is CardItem[] =>
  Array.isArray(value) && value.every((item) =>
    typeof item?.id === 'string' && typeof item.text === 'string' && ['string', 'undefined'].includes(typeof (item.by ?? undefined)) && ['boolean', 'undefined'].includes(typeof (item.hidden ?? undefined)))

const noWords = 'No words'
const letters = new Intl.Segmenter()

/** The start of the words, for the name of a button. It ends between two words where it can, and never inside a letter or an emoji. */
function startOf(words: string): string {
  const all = [...letters.segment(words.replace(/\s+/g, ' ').trim().slice(0, 1200))].map(({ segment }) => segment)
  if (all.length <= 60) return all.join('')
  const cut = all.slice(0, 60)
  const space = cut.lastIndexOf(' ')
  return `${cut.slice(0, space > 30 ? space : 60).join('')}…`
}

/** The part of the page that scrolls this element. */
function scrollerOf(element: Element): Element {
  let each: Element | null = element
  while (each) {
    if (/auto|scroll/.test(getComputedStyle(each).overflowY) && each.scrollHeight > each.clientHeight) return each
    each = each.assignedSlot ?? each.parentElement ?? (each.getRootNode() as ShadowRoot).host ?? null
  }
  return document.scrollingElement!
}

type Card = HTMLLIElement & { parts: { text: HTMLElement; state: HTMLElement; by: HTMLElement; button: HTMLButtonElement } }

/**
 * What people wrote, as a list. It fills a `<ubc-stage>`.
 *
 * The words can be in any language. They are always shown as words, never as HTML.
 *
 * The content of the element shows until `items` is set, and when the script does not load. Put a `<ul>` there, with each name in `<small>`.
 * @element ubc-cards
 * @attr {boolean} moderate - Adds a button to hide or show each card, and shows the hidden ones. Use it only on a page that the class does not see.
 * @fires {CustomEvent<{ id: string, hidden: boolean }>} ubc-hide - A person pressed Hide or Show. The card does not change until `items` says so.
 * @fires {CustomEvent<null>} ubc-refit - The list needs more or less space. `<ubc-stage>` uses it.
 * @slot - What shows until `items` is set.
 * @slot empty - What shows when there are no cards. The default is "No answers yet."
 * @csspart list - The list.
 * @csspart card - One card.
 */
export class UbcCards extends UbcElement {
  static tag = 'ubc-cards'
  static observedAttributes = ['moderate']
  // theme.css has the same look for a <ul> inside the element.
  static styles = `
    ${voiceStyles}
    :host { display: flex; flex-direction: column; position: relative; font-size: max(var(--ubc-stage-size, var(--ubc-text-m)), 1.125 * var(--ubc-text-m)); line-height: 1.35 }
    ul {
      flex: 1 0 auto;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--ubc-cards-column, 17em)), 1fr));
      column-gap: 2em;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    ul.moderate { grid-template-columns: minmax(0, 1fr) }
    li {
      display: flex;
      flex-wrap: wrap;
      align-items: start;
      gap: 0.5rem 1rem;
      min-inline-size: 0;
      padding-block: 0.6em 0.8em;
      border-block-start: 1px solid var(--ubc-cards-line, var(--ubc-color-line));
    }
    .words { flex: 1 1 10em; min-inline-size: 0; overflow-wrap: anywhere; text-align: start } /* Firefox puts the words of a list on the side of the page's language */
    p { max-inline-size: 34em; margin: 0 }
    .text { font-weight: var(--ubc-cards-weight, 600); white-space: pre-line; text-wrap: pretty }
    .no-words, .is-hidden .text { color: var(--ubc-color-muted); font-weight: 400 }
    /* A name is 24 px or more on a projector, and 16 px on a page. */
    .about { margin-block-start: 0.15em; font-size: max(min(24px, var(--ubc-stage-size, var(--ubc-text-m))), 0.6em); color: var(--ubc-color-muted) }
    .state { margin-inline-end: 0.75em; color: var(--ubc-color-text); font-weight: 700 }
    button {
      min-block-size: var(--ubc-control-height, 3rem);
      min-inline-size: 4rem;
      margin-block: -0.7rem; /* its word is on the first line of the card */
      margin-inline-start: auto;
      padding: 0;
      border: 0;
      border-radius: var(--ubc-control-radius, var(--ubc-radius));
      background: none;
      color: var(--ubc-color-action);
      font: inherit;
      font-size: var(--ubc-text-m);
      font-weight: var(--ubc-button-weight, 700);
      line-height: 1.25;
      text-align: end;
      cursor: pointer;
    }
    button:hover { text-decoration: underline 2px; text-underline-offset: 0.3em }
    .all { flex: 1 0 auto; display: flex; flex-direction: column }
    .all:focus { outline: none } /* The focus comes here when the last button goes. It is not a control, so it has no ring. */
  `
  #items: CardItem[] | undefined
  #all = document.createElement('div')
  #list = document.createElement('ul')
  #before = document.createElement('slot')
  #empty = document.createElement('div')
  /** Each card that was here before, so that a card is new only once. */
  #known: Set<string> | undefined
  #arrived = 0
  #arrivals = makeVoice('status', 5000)
  #result = makeVoice('status')
  #shown = ''

  constructor() {
    super()
    this.#list.part.add('list')
    this.#list.role = 'list' // Safari takes the role away from a list with no bullets
    const slot = Object.assign(document.createElement('slot'), { name: 'empty' })
    slot.append(Object.assign(document.createElement('p'), { className: 'no-words', textContent: 'No answers yet.' }))
    this.#empty.className = 'empty'
    this.#empty.append(slot)
    this.#all.className = 'all'
    this.#all.tabIndex = -1
    this.#all.append(this.#before, this.#list, this.#empty)
    this.shadowRoot.append(this.#all, this.#arrivals.region, this.#result.region)
    this.#before.addEventListener('slotchange', () => this.#choose(this.#list.childElementCount))
  }

  connectedCallback(): void {
    super.connectedCallback()
    this.#choose(this.#list.childElementCount) // or the words for an empty list show until the first drawing
  }

  /** The cards, in the order to show them. Send a page that the class sees only the cards that the class may see. */
  get items(): CardItem[] { return this.#items ?? [] }
  set items(value: CardItem[]) {
    if (!isItems(value)) {
      this.warn('items must be a list of { id: string, text: string, by?: string, hidden?: boolean }. It keeps the last good ones.')
      return
    }
    this.#items = value
    this.changed()
  }

  protected render(): void {
    const canModerate = this.hasAttribute('moderate')
    const all = this.#items ?? []
    const items = canModerate ? all : all.filter(({ hidden }) => !hidden)
    if (items.length < all.length) this.warn('got a hidden card without the attribute moderate: hidden words should never have been sent to this page. Leave them out on the server.')
    this.#announce(items)

    // An app can set the same items again and again. Then there is nothing to draw, and nothing to fit.
    const shown = JSON.stringify([canModerate, !this.#items, items.map(({ id, text, by, hidden }) => [id, text, by, hidden])])
    if (shown === this.#shown) return
    this.#shown = shown

    this.#keepFocus(() => this.#keepPlace(() => {
      this.#choose(items.length)
      this.#list.classList.toggle('moderate', canModerate)
      drawEach(this.#list, items, ({ id }) => id, (id) => this.#make(id), (card, item) => this.#update(card, item, canModerate))
      this.send('ubc-refit', null)
    }))
  }

  /** Shows one of three: the content of the page until `items` is set, the list, or the words for an empty list. */
  #choose(count: number): void {
    const hasContent = this.#before.assignedNodes().some((node) => node instanceof Element || node.textContent!.trim())
    this.#before.hidden = Boolean(this.#items)
    this.#list.hidden = count === 0
    this.#empty.hidden = count > 0 || (!this.#items && hasContent)
  }

  #make(id: string): Card {
    const [words, text, about, state, by, button] = [document.createElement('div'), document.createElement('p'), document.createElement('p'), document.createElement('span'), document.createElement('bdi'), document.createElement('button')]
    const card = Object.assign(document.createElement('li'), { parts: { text, state, by, button } })
    card.part.add('card')
    words.className = 'words'
    words.dir = 'auto' // the side that the language of the words begins on
    text.className = 'text'
    about.className = 'about'
    state.className = 'state'
    by.className = 'by'
    button.type = 'button'
    // The person answers the word that they saw, so this reads the button and not the newest data.
    button.addEventListener('click', () => this.send('ubc-hide', { id, hidden: button.textContent === 'Hide' }))
    about.append(state, by)
    words.append(text, about)
    card.append(words, button)
    return card
  }

  #update(card: Card, { text, by, hidden }: CardItem, canModerate: boolean): void {
    const { parts } = card
    const hasWords = text.trim() !== ''
    const name = by?.trim() ?? ''
    const press = hidden ? 'Show' : 'Hide'
    if (parts.button.textContent && parts.button.textContent !== press && parts.button.matches(':focus')) this.#result.say(() => (hidden ? 'Hidden' : 'Shown'))
    setText(parts.text, hasWords ? text : noWords)
    parts.text.classList.toggle('no-words', !hasWords)
    card.classList.toggle('is-hidden', Boolean(hidden))
    setText(parts.state, hidden ? 'Hidden' : '')
    parts.state.hidden = !hidden
    setText(parts.by, name)
    parts.by.parentElement!.hidden = !name && !hidden
    setText(parts.button, press)
    parts.button.ariaLabel = `${press} “${hasWords ? startOf(text) : noWords}”${name && `, ${startOf(name)}`}`
    parts.button.hidden = !canModerate
  }

  /** Says how many cards are new. The cards that come first are not news. */
  #announce(items: CardItem[]): void {
    if (!this.#items) return
    const isFirst = !this.#known
    this.#known ??= new Set()
    const before = this.#known.size
    for (const { id } of items) this.#known.add(id)
    const count = this.#known.size - before
    if (isFirst || !count) return
    this.#arrived += count
    this.#arrivals.say(() => {
      const words = `${this.#arrived} new ${this.#arrived === 1 ? 'answer' : 'answers'}. ${this.#list.childElementCount} in all.`
      this.#arrived = 0
      return words
    })
  }

  /** When the card with the focus goes, the focus moves to the next card, or else to the one before it, or else to the list. */
  #keepFocus(draw: () => void): void {
    const cards = [...this.#list.children] as Card[]
    const at = cards.findIndex(({ parts }) => parts.button.matches(':focus'))
    draw()
    // Firefox leaves the focus for a moment on a button that is hidden now.
    if (at < 0 || (cards[at]!.parts.button.matches(':focus') && !cards[at]!.parts.button.hidden)) return
    const next = [...cards.slice(at), ...cards.slice(0, at).reverse()].find((card) => card.isConnected && !card.parts.button.hidden)
    const place = next?.parts.button ?? this.#all
    place.focus({ preventScroll: true })
  }

  /** Keeps the card that a person reads where it is when cards above it come or go. A browser with scroll anchoring does this itself. */
  #keepPlace(draw: () => void): void {
    const scroller = CSS.supports('overflow-anchor', 'auto') ? undefined : scrollerOf(this)
    if (!scroller?.scrollTop) return draw()
    const edge = scroller === document.scrollingElement ? 0 : scroller.getBoundingClientRect().top
    const inView = [...this.#list.children].map((card) => ({ card, top: card.getBoundingClientRect().top, bottom: card.getBoundingClientRect().bottom })).filter(({ bottom }) => bottom > edge)
    draw()
    const stays = inView.find(({ card }) => card.isConnected)
    if (stays) scroller.scrollTop += stays.card.getBoundingClientRect().top - stays.top
  }
}
