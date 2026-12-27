import { UbcElement, drawEach, setText, type Setting } from '../base.ts'
import { makeVoice } from '../announce.ts'
import { setLanguage, setWords, type Theirs, type Words } from '../language.ts'

export type CardItem = {
  id: string | number
  text: string
  by?: string | null
  hidden?: boolean | 0 | 1 | null
  lang?: string | null
}

const isItem = (item: CardItem | null | undefined): item is CardItem =>
  item != null &&
  (typeof item.id === 'string' || Number.isFinite(item.id)) &&
  typeof item.text === 'string' &&
  (item.by == null || typeof item.by === 'string')

/** Hidden words must never show by mistake. So a value that only looks like "no", such as the text "false", hides the card. */
const isHidden = (hidden: unknown) => !(hidden === false || hidden === 0 || hidden == null)

/** Show needs this rest before a press, in ms. A person needs about as long to see that it is a new button. */
const restTime = 500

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
  parts: {
    text: HTMLElement
    about: HTMLElement
    last: HTMLElement
    by: HTMLElement
    hide: HTMLButtonElement
    show: HTMLButtonElement
  }
  /** Its id, as the app gave it last. */
  given: CardItem['id']
  /** What the card shows now. It is undefined before the first drawing. */
  isHiddenNow: boolean | undefined
  /** The start of its words. */
  start: Theirs
  /** What the names of its buttons say after Hide or Show. They are written only when this changes, because a name can be translated too. */
  which: string
  /** Until this time, a press on Show was meant for what was here before. */
  quietUntil: number
  /** The same, for a pointer: Show has just moved to this place. */
  stillFrom: number
}

/**
 * What people wrote, as a list. It fills a `<ubc-stage>`.
 *
 * The words can be in any language. They are always shown as words, never as HTML.
 *
 * The content of the element shows until `items` is set, and when the script does not load. Put a `<ul>` there, with each name in `<small>`.
 * @element ubc-cards
 * @attr {boolean} moderate - Adds a button to hide or show each card, and shows the hidden ones. Use it only on a page that the class does not see.
 * @attr {string} unit - What people wrote, in the plural. The default is "answers". It changes "New answers" and "No answers yet.", and it is the name of the list.
 * @fires {CustomEvent<{ id: string | number, hidden: boolean }>} ubc-moderate - A person pressed Hide or Show. `id` is as the app gave it last: a number stays a number. The card does not change until `items` says so. A double-click on one card, or a held key, sends one event. A second tap on Hide before `items` changes sends the same again.
 * @fires {CustomEvent<null>} ubc-refit - The list needs more or less space. `<ubc-stage>` uses it.
 * @slot - What shows until `items` is set.
 * @slot empty - What shows when there are no cards. The default is "No answers yet."
 * @csspart list - The list.
 * @csspart card - One card.
 */
export class UbcCards extends UbcElement {
  static tag = 'ubc-cards'
  static observedAttributes = ['moderate', 'unit']
  static switches = ['moderate']
  // The settings, as properties. `define` makes them from the attributes.
  declare moderate: boolean | null | undefined
  declare unit: Setting
  // theme.css has the same look for a <ul> inside the element.
  static styles = `
    :host { display: flex; flex-direction: column; position: relative; font-size: max(var(--ubc-stage-size, var(--ubc-text-m)), 1.125 * var(--ubc-text-m)); line-height: 1.35 }
    ul {
      flex: 1 0 auto;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--ubc-cards-column, 17em)), 1fr));
      gap: var(--ubc-cards-gap, 0px 2em);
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
      padding-inline: var(--ubc-cards-padding, 0px);
      border-block-start: 1px solid var(--ubc-cards-line, var(--ubc-color-line));
      border-radius: var(--ubc-cards-radius, 0px);
      background: var(--ubc-cards-background, transparent);
    }
    .words { flex: 1 1 10em; min-inline-size: 0; overflow-wrap: anywhere; text-align: start } /* Firefox puts the words of a list on the side of the page's language */
    p { max-inline-size: 34em; margin: 0 }
    .text { font-weight: var(--ubc-cards-weight, 600); white-space: pre-line; text-wrap: pretty }
    .last { flex: 1 0 100%; max-inline-size: none; display: flex; flex-wrap: wrap; align-items: center; column-gap: 0.75em; margin-block-start: calc(0.15em - 0.5rem) }
    .no-words, .is-hidden .text { color: var(--ubc-color-muted); font-weight: 400 }
    /* A name is 24 px or more on a projector, and 16 px on a page. */
    .about { margin-block-start: 0.15em }
    .about, .last { font-size: max(min(24px, var(--ubc-stage-size, var(--ubc-text-m))), 0.6em); color: var(--ubc-color-muted) }
    .state { color: var(--ubc-color-text) }
    .by { min-inline-size: 0; overflow-wrap: anywhere }
    button {
      min-block-size: var(--ubc-control-height, 3rem);
      min-inline-size: 2.75rem;
      margin-block: -0.7rem; /* its word is on the line of the words beside it */
      padding: 0;
      border: 0;
      border-radius: var(--ubc-control-radius, var(--ubc-radius));
      background: none;
      color: var(--ubc-color-action);
      font: inherit;
      font-size: var(--ubc-text-m);
      font-weight: var(--ubc-button-weight, 700);
      line-height: 1.25;
      text-align: start;
      cursor: pointer;
    }
    /* Hide is at the end of a card, and Show at the start of its last line, on the sides of the page's language. So a press
       that was meant for Hide never lands on Show, however the list moves. Hide keeps its room, so the words do not move. */
    .hide { min-inline-size: 4rem; margin-inline-start: auto; text-align: end }
    .is-hidden .hide { visibility: hidden }
    button:hover { text-decoration: underline 2px; text-underline-offset: 0.3em }
    .all { flex: 1 0 auto; display: flex; flex-direction: column }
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
  /** The cards that a person pressed, and that did not change yet, with the start of their words. */
  #pressed = new Map<string, Theirs>()
  #results: Words[] = []
  /** The button that the last click in the list was on. */
  #clicked: Element | null = null
  #result = makeVoice('status')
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
    this.#all.role = 'group' // so that it has a name when it gets the focus
    this.#all.append(this.#before, this.#list, this.#empty)
    this.#all.addEventListener('click', ({ target }) => {
      this.#clicked = (target as Element).closest('button')
    }) // after the button has read the one before
    this.shadowRoot.append(this.#all, this.#arrivals.region, this.#result.region)
    this.#before.addEventListener('slotchange', () => this.#choose(this.#list.childElementCount))
  }

  connectedCallback(): void {
    super.connectedCallback()
    this.#choose(this.#list.childElementCount) // or the words for an empty list show until the first drawing
  }

  /**
   * The cards, in the order to show them. Send a page that the class sees only the cards that the class may see.
   * `id` is a string or a number, and each card has its own. 1 and "1" are the same id.
   * A card with `hidden` shows only with the attribute `moderate`. `false`, 0, `null` and no value mean that it is not hidden. Any other value hides it.
   * `lang` is the language of the words in `text`, such as "ar". A screen reader then reads them with the right voice.
   * When items have the same id and one of them is hidden, all of them are hidden, also when that one is not right.
   * An item that is not right is left out, and the others are drawn. A value that is not a list draws no cards.
   * The first list that has something in it is not announced. The cards that come after it are.
   */
  get items(): CardItem[] {
    return (this.#items ?? []).map((item) => ({ ...item }))
  }
  set items(value: CardItem[]) {
    // An old list can hold words that the app took away. So a mistake never keeps it.
    const all: unknown[] = Array.isArray(value) ? value : []
    if (all !== value) this.warn('items must be a list. It draws no cards now.')
    const good = (all as CardItem[]).filter(isItem)
    if (good.length < all.length)
      this.warn('left out an item that is not { id: string | number, text: string, by?: string, hidden?: boolean }.')
    if (new Set(good.map(({ id }) => id)).size > new Set(good.map(({ id }) => String(id))).size)
      this.warn(
        'has the same id as a number and as text, such as 1 and "1". These are one id, and each card needs its own.',
      )
    // Also from the items that are left out: they can say that a card is hidden.
    const hiddenIds = new Set(
      (all as (Partial<CardItem> | null)[])
        .filter((item) => item != null && isHidden(item.hidden))
        .map((item) => String(item!.id)),
    )
    this.#items = good.map(({ id, text, by, lang }) => ({
      id,
      text,
      by,
      hidden: hiddenIds.has(String(id)),
      ...(typeof lang === 'string' && lang && { lang }),
    }))
    this.changed()
  }

  protected render(): void {
    const canModerate = this.isOn('moderate')
    const all = this.#items ?? []
    const items = canModerate ? all : all.filter(({ hidden }) => !hidden)
    if (items.length < all.length)
      this.warn(
        'got a hidden card without the attribute moderate: hidden words should never have been sent to this page. Leave them out on the server.',
      )
    const given = this.getAttribute('unit')?.trim()
    const unit = given ? { theirs: given } : 'answers'
    this.#announce(items, unit)

    // An app can set the same items again and again. Then there is nothing to draw, and nothing to fit.
    const shown = JSON.stringify([
      canModerate,
      unit,
      !this.#items,
      items.map(({ id, text, by, hidden, lang }) => [id, text, by, hidden, lang]),
    ])
    if (shown === this.#shown) return
    this.#shown = shown

    this.#settle(() =>
      this.#keepPlace(() => {
        setWords(this.#none, ['No ', unit, ' yet.'])
        this.#all.ariaLabel = given ? `${given[0]!.toUpperCase()}${given.slice(1)}` : 'Answers'
        this.#choose(items.length)
        this.#list.classList.toggle('moderate', canModerate)
        drawEach(
          this.#list,
          items,
          ({ id }) => String(id),
          (id) => this.#make(id),
          (card, item) => this.#update(card, item, canModerate),
        )
        this.send('ubc-refit', null)
      }),
    )
    for (const [id, start] of this.#pressed)
      if (!items.some((item) => String(item.id) === id)) {
        this.#pressed.delete(id)
        this.#sayResult(['Removed: “', start, '”'])
      }
  }

  /** Shows one of three: the content of the page until `items` is set, the list, or the words for an empty list. */
  #choose(count: number): void {
    const hasContent = this.#before.assignedNodes().some((node) => node instanceof Element || node.textContent!.trim())
    this.#before.hidden = Boolean(this.#items)
    this.#list.hidden = count === 0
    this.#empty.hidden = count > 0 || (!this.#items && hasContent)
  }

  #make(id: string): Card {
    const [words, text, about, last, state, by] = [
      document.createElement('div'),
      document.createElement('p'),
      document.createElement('p'),
      document.createElement('p'),
      document.createElement('span'),
      document.createElement('bdi'),
    ]
    const [hide, show] = [document.createElement('button'), document.createElement('button')]
    const card = Object.assign(document.createElement('li'), {
      parts: { text, about, last, by, hide, show },
      given: id,
      isHiddenNow: undefined,
      start: { theirs: '' },
      which: '',
      quietUntil: 0,
      stillFrom: 0,
    })
    card.part.add('card')
    words.className = 'words'
    words.dir = 'auto' // the side that the language of the words begins on
    for (const [name, part] of Object.entries({ text, about, last, state, by, hide, show })) part.className = name
    state.textContent = 'Hidden'
    state.lang = 'en'
    for (const [button, word] of [
      [hide, 'Hide'],
      [show, 'Show'],
    ] as const) {
      button.type = 'button'
      button.append(Object.assign(document.createElement('span'), { lang: 'en', textContent: word })) // its name has words of a person too
      button.addEventListener('keydown', (event) => {
        if (event.repeat && event.key === 'Enter') event.preventDefault()
      }) // a held Enter presses again and again
    }
    // Hide never waits: a card that is hidden by mistake can come back, but words that show too long cannot be taken back.
    // Only the second click of a double-click on the same button does nothing. The browser also counts a click as the second
    // one when another card came under the pointer.
    hide.addEventListener('click', ({ detail }) => {
      if (detail < 2 || this.#clicked !== hide) this.#press(card, id, true)
    })
    show.addEventListener('click', ({ detail }) => {
      const time = performance.now()
      const isPointer = detail > 0
      const isMeant = detail < 2 && time >= card.quietUntil && !(isPointer && time < card.stillFrom)
      card.quietUntil = time + restTime // each press that comes without a rest makes the wait longer
      if (isMeant) this.#press(card, id, false)
    })
    show.addEventListener('keydown', ({ repeat }) => {
      if (repeat && performance.now() < card.quietUntil) card.quietUntil = performance.now() + restTime
    })
    words.append(text, about)
    last.append(show, state)
    card.append(words, hide, last)
    return card
  }

  #press(card: Card, id: string, hidden: boolean): void {
    this.#pressed.set(id, card.start)
    this.send('ubc-moderate', { id: card.given, hidden })
  }

  #update(card: Card, { id, text, by, hidden, lang }: CardItem, canModerate: boolean): void {
    const { parts } = card
    card.given = id
    const hasWords = text.trim() !== ''
    const name = by?.trim() ?? ''
    const start = { theirs: hasWords ? startOf(text) : noWords, lang: hasWords ? (lang ?? undefined) : 'en' }
    if (card.isHiddenNow !== hidden) {
      if (this.#pressed.delete(String(id))) this.#sayResult([hidden ? 'Hidden: “' : 'Shown: “', start, '”'])
      card.isHiddenNow = Boolean(hidden)
      card.classList.toggle('is-hidden', card.isHiddenNow)
      ;(hidden ? parts.last : parts.about).append(parts.by)
    }
    card.start = start
    setText(parts.text, hasWords ? text : noWords)
    setLanguage(parts.text, hasWords ? lang : 'en')
    parts.text.classList.toggle('no-words', !hasWords)
    setText(parts.by, name)
    parts.by.hidden = !name
    parts.about.hidden = !name || Boolean(hidden)
    parts.last.hidden = !hidden
    parts.hide.hidden = !canModerate
    const which = `“${start.theirs}”${name && `, ${startOf(name)}`}`
    if (card.which === which) return
    card.which = which
    parts.hide.ariaLabel = `Hide ${which}`
    parts.show.ariaLabel = `Show ${which}`
  }

  /** Says what became of a card that a person pressed. Two cards can change together. */
  #sayResult(words: Words): void {
    this.#results.push(words)
    this.#result.say(() => this.#results.splice(0).flatMap((each, i) => (i ? [' ', ...each] : each)))
  }

  /** Says how many cards are new. The first list that has something in it is not news. */
  #announce(items: CardItem[], unit: string | Theirs): void {
    if (!items.length) return
    const isFirst = !this.#known
    this.#known ??= new Set()
    const before = this.#known.size
    for (const { id } of items) this.#known.add(String(id))
    const count = this.#known.size - before
    if (isFirst || !count) return
    this.#arrived += count
    this.#arrivals.say(() => {
      const words = ['New ', unit, `: ${this.#arrived}. ${this.#list.childElementCount} in all.`]
      this.#arrived = 0
      return words
    })
  }

  /**
   * Draws, and then takes care of a person who presses. The focus stays on the card that has it. When that card goes, it
   * moves to the nearest card with Hide, first after it and then before it, or else to the list. It never moves to the
   * Show of another card, because then one more press shows words that the person did not choose.
   */
  #settle(draw: () => void): void {
    const cards = [...this.#list.children] as Card[]
    const focused = this.shadowRoot.activeElement
    const at = cards.findIndex((card) => card.contains(focused))
    const placeOf = ({ parts }: Card) => {
      const { x, y } = parts.show.getBoundingClientRect()
      return `${Math.round(x)} ${Math.round(y)}`
    }
    const places = new Map(cards.map((card) => [card, placeOf(card)]))
    draw()
    const time = performance.now()
    for (const card of this.#list.children as Iterable<Card>)
      if (card.isHiddenNow && places.get(card) !== placeOf(card)) card.stillFrom = time + restTime

    const own = cards[at]
    if (!own) return
    const near = own.isConnected
      ? own
      : [...cards.slice(at), ...cards.slice(0, at).reverse()].find((card) => card.isConnected && !card.isHiddenNow)
    const place = near && this.isOn('moderate') ? near.parts[near.isHiddenNow ? 'show' : 'hide'] : this.#all
    if (place === focused) return
    own.quietUntil = time + restTime
    place.focus({ preventScroll: true })
  }

  /**
   * Keeps the card that a person reads where it is when cards above it come or go. A browser with scroll anchoring does this
   * itself. But when the page gets too short for its scroll position, WebKit scrolls to the new end and loses the place.
   */
  #keepPlace(draw: () => void): void {
    const scroller = scrollerOf(this)
    const before = scroller?.scrollTop
    if (!scroller || !before) return draw()
    const edge = scroller === document.scrollingElement ? 0 : scroller.getBoundingClientRect().top
    const inView = [...this.#list.children]
      .map((card) => ({ card, top: card.getBoundingClientRect().top, bottom: card.getBoundingClientRect().bottom }))
      .filter(({ bottom }) => bottom > edge)
    draw()
    const { scrollTop, scrollHeight, clientHeight } = scroller
    const isCut = scrollTop < before && scrollTop >= scrollHeight - clientHeight - 1
    if (CSS.supports('overflow-anchor', 'auto') && !isCut) return
    const stays = inView.find(({ card }) => card.isConnected)
    if (stays) scroller.scrollTop += stays.card.getBoundingClientRect().top - stays.top
  }
}
