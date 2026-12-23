import { UbcElement, drawEach, setText } from '../base.ts'
import { makeVoice, voiceStyles } from '../announce.ts'

export type CardItem = { id: string; text: string; by?: string | null; hidden?: boolean | null }

const isItem = (item: CardItem | null | undefined): item is CardItem =>
  typeof item?.id === 'string' && typeof item.text === 'string' && (item.by == null || typeof item.by === 'string')

/** Hidden words must never show by mistake. So a value that only looks like "no", such as the text "false", hides the card. */
const isHidden = (hidden: unknown) => !(hidden === false || hidden === 0 || hidden == null)

/** A second press in this time, in ms, is part of the first one: a double-click, or a double tap. */
const doubleTime = 500
/** How far apart the two can be, in px. The next card is farther away. */
const doubleDistance = 24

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

type Card = HTMLLIElement & {
  parts: { text: HTMLElement; state: HTMLElement; by: HTMLElement; button: HTMLButtonElement }
  /** What the card shows now. It is undefined before the first drawing. The words can be translated, so do not read them. */
  isHiddenNow: boolean | undefined
  /** The name that the button got last. */
  name: string
  /** Until this time, a press was meant for what was here before. */
  quietUntil: number
}

/**
 * What people wrote, as a list. It fills a `<ubc-stage>`.
 *
 * The words can be in any language. They are always shown as words, never as HTML.
 *
 * The content of the element shows until `items` is set, and when the script does not load. Put a `<ul>` there, with each name in `<small>`.
 * @element ubc-cards
 * @attr {boolean} moderate - Adds a button to hide or show each card, and shows the hidden ones. Use it only on a page that the class does not see.
 * @attr {string} unit - What people wrote, in the plural. The default is "answers". It changes "New answers" and "No answers yet."
 * @fires {CustomEvent<{ id: string, hidden: boolean }>} ubc-hide - A person pressed Hide or Show. The card does not change until `items` says so. A double-click, a double tap or a held key sends one event.
 * @fires {CustomEvent<null>} ubc-refit - The list needs more or less space. `<ubc-stage>` uses it.
 * @slot - What shows until `items` is set.
 * @slot empty - What shows when there are no cards. The default is "No answers yet."
 * @csspart list - The list.
 * @csspart card - One card.
 */
export class UbcCards extends UbcElement {
  static tag = 'ubc-cards'
  static observedAttributes = ['moderate', 'unit']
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
  #none = document.createElement('p')
  /** Each card that was here before, so that a card is new only once. */
  #known: Set<string> | undefined
  #arrived = 0
  #arrivals = makeVoice('status', 5000)
  /** The cards that a person pressed, and that did not change yet. */
  #pressed = new Set<string>()
  #results: string[] = []
  #result = makeVoice('status')
  #last = { card: undefined as Card | undefined, x: NaN, y: NaN, time: -Infinity }
  #shown = ''

  constructor() {
    super()
    this.#list.part.add('list')
    this.#list.role = 'list' // Safari takes the role away from a list with no bullets
    const slot = Object.assign(document.createElement('slot'), { name: 'empty' })
    this.#none.className = 'no-words'
    slot.append(this.#none)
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

  /**
   * The cards, in the order to show them. Send a page that the class sees only the cards that the class may see.
   * An item that is not right is left out, and the others are drawn. A value that is not a list draws no cards.
   * The first list that has something in it is not announced. The cards that come after it are.
   */
  get items(): CardItem[] { return (this.#items ?? []).map((item) => ({ ...item })) }
  set items(value: CardItem[]) {
    // An old list can hold words that the app took away. So a mistake never keeps it.
    const all: unknown[] = Array.isArray(value) ? value : []
    if (all !== value) this.warn('items must be a list. It draws no cards now.')
    const good = (all as CardItem[]).filter(isItem)
    if (good.length < all.length) this.warn('left out an item that is not { id: string, text: string, by?: string, hidden?: boolean }.')
    this.#items = good.map(({ id, text, by, hidden }) => ({ id, text, by, hidden: isHidden(hidden) }))
    this.changed()
  }

  protected render(): void {
    const canModerate = this.hasAttribute('moderate')
    const all = this.#items ?? []
    const items = canModerate ? all : all.filter(({ hidden }) => !hidden)
    if (items.length < all.length) this.warn('got a hidden card without the attribute moderate: hidden words should never have been sent to this page. Leave them out on the server.')
    const unit = this.getAttribute('unit')?.trim() || 'answers'
    this.#announce(items, unit)

    // An app can set the same items again and again. Then there is nothing to draw, and nothing to fit.
    const shown = JSON.stringify([canModerate, unit, !this.#items, items.map(({ id, text, by, hidden }) => [id, text, by, hidden])])
    if (shown === this.#shown) return
    this.#shown = shown

    this.#keepFocus(() => this.#keepPlace(() => {
      setText(this.#none, `No ${unit} yet.`)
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
    const card = Object.assign(document.createElement('li'), { parts: { text, state, by, button }, isHiddenNow: undefined, name: '', quietUntil: 0 })
    card.part.add('card')
    words.className = 'words'
    words.dir = 'auto' // the side that the language of the words begins on
    text.className = 'text'
    about.className = 'about'
    state.className = 'state'
    by.className = 'by'
    button.type = 'button'
    button.addEventListener('click', (event) => this.#press(card, id, event))
    button.addEventListener('keydown', (event) => { if (event.repeat && event.key === 'Enter') event.preventDefault() }) // a held Enter presses again and again
    about.append(state, by)
    words.append(text, about)
    card.append(words, button)
    return card
  }

  /** One double press must not hide a card and show it again. So the second press does nothing, also when another card is there by then. */
  #press(card: Card, id: string, { detail, clientX, clientY }: MouseEvent): void {
    const time = performance.now()
    const isPointer = detail > 0
    const [x, y] = isPointer ? [clientX, clientY] : [NaN, NaN]
    const last = this.#last
    const isSecond = time - last.time < doubleTime && (card === last.card || Math.hypot(x - last.x, y - last.y) < doubleDistance)
    if (detail > 1 || isSecond || time < card.quietUntil) return
    this.#last = { card, x, y, time }
    this.#pressed.add(id)
    this.send('ubc-hide', { id, hidden: !card.isHiddenNow })
  }

  #update(card: Card, { id, text, by, hidden }: CardItem, canModerate: boolean): void {
    const { parts } = card
    const hasWords = text.trim() !== ''
    const name = by?.trim() ?? ''
    const start = `“${hasWords ? startOf(text) : noWords}”`
    const press = hidden ? 'Show' : 'Hide'
    if (card.isHiddenNow !== hidden) {
      parts.button.textContent = press
      if (card.isHiddenNow !== undefined) {
        card.quietUntil = performance.now() + doubleTime
        if (this.#pressed.delete(id)) this.#sayResult(`${hidden ? 'Hidden' : 'Shown'}: ${start}`)
      }
      card.isHiddenNow = Boolean(hidden)
    }
    setText(parts.text, hasWords ? text : noWords)
    parts.text.classList.toggle('no-words', !hasWords)
    card.classList.toggle('is-hidden', Boolean(hidden))
    setText(parts.state, hidden ? 'Hidden' : '')
    parts.state.hidden = !hidden
    setText(parts.by, name)
    parts.by.parentElement!.hidden = !name && !hidden
    const buttonName = `${press} ${start}${name && `, ${startOf(name)}`}`
    if (card.name !== buttonName) parts.button.ariaLabel = card.name = buttonName
    parts.button.hidden = !canModerate
  }

  /** Says what became of a card that a person pressed. Two cards can change together. */
  #sayResult(words: string): void {
    this.#results.push(words)
    this.#result.say(() => this.#results.splice(0).join(' '))
  }

  /** Says how many cards are new. The first list that has something in it is not news. */
  #announce(items: CardItem[], unit: string): void {
    if (!items.length) return
    const isFirst = !this.#known
    this.#known ??= new Set()
    const before = this.#known.size
    for (const { id } of items) this.#known.add(id)
    const count = this.#known.size - before
    if (isFirst || !count) return
    this.#arrived += count
    this.#arrivals.say(() => {
      const words = `New ${unit}: ${this.#arrived}. ${this.#list.childElementCount} in all.`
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
    if (next) next.quietUntil = performance.now() + doubleTime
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
