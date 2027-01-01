// Reads the cards that the app wrote, and says which side of each one is open to people. It never copies, wraps or removes the
// HTML of the app: it writes only attributes, and takes them away when a card leaves the deck.
import type { CardInPage, Cards, Desk, Side } from './desk.ts'

/** The attributes that a side has while it is in the deck. */
const ofSide = ['role', 'tabindex', 'aria-label', 'aria-hidden', 'inert', 'data-ubc-face']

/** Makes a side a group, which gets its name in `#write`, and lets a script put the focus on it. */
function dress(part: HTMLElement, side: Side): void {
  part.setAttribute('role', 'group')
  part.tabIndex = -1
  part.dataset.ubcFace = side
}

/** People can reach this side. */
function openSide(part: HTMLElement): void {
  part.inert = false
  part.removeAttribute('aria-hidden')
}

/** Opens an answer. It is out of reach first, so nobody ever finds it open: not an eye, and not a screen reader. */
function openAnswer(answer: HTMLDetailsElement): void {
  answer.inert = true
  answer.ariaHidden = 'true'
  dress(answer, 'back')
  answer.open = true
}

/** The card left the deck, so it is ordinary HTML of the app again. */
function free({ item, front, back }: CardInPage): void {
  if (back) back.open = false
  for (const part of [front, back]) for (const name of ofSide) part?.removeAttribute(name)
  for (const name of ['inert', 'aria-hidden', 'data-ubc-now', 'data-ubc-side', 'data-ubc-turning', 'data-ubc-think'])
    item.removeAttribute(name)
}

class CardsOfPage implements Cards {
  #desk: Desk
  #all: CardInPage[] = []
  /** The cards that show their answer. */
  #turned = new Set<string>()

  constructor(desk: Desk) {
    this.#desk = desk
  }

  get all(): readonly CardInPage[] {
    return this.#all
  }

  find(id: string | undefined): CardInPage | undefined {
    return this.#all.find((card) => card.id === id)
  }

  sideOf(id: string): Side {
    return this.#turned.has(id) ? 'back' : 'front'
  }

  read(records: readonly MutationRecord[]): void {
    const before = new Map(this.#all.map((card) => [card.item, card]))
    this.#all = this.#listed()
    const written = new Set(records.filter((each) => each.attributeName === 'data-choice').map(({ target }) => target))
    const ids = new Set(this.#all.filter(({ hasBack }) => hasBack).map(({ id }) => id))
    for (const id of this.#turned) if (!ids.has(id)) this.#turned.delete(id)
    for (const card of this.#all) {
      const old = before.get(card.item)
      before.delete(card.item)
      if (old && (old.front !== card.front || old.back !== card.back)) free(old)
      // The app wrote another card in this <li>. The end of a turn would show the new answer.
      if (old?.id !== card.id) delete card.item.dataset.ubcTurning
      this.#readChoice(card, old?.id !== card.id, written.has(card.item))
      if (card.front.dataset.ubcFace !== 'front') dress(card.front, 'front')
      if (card.back && !(card.back.open && card.back.dataset.ubcFace)) openAnswer(card.back)
      this.#write(card)
    }
    for (const card of before.values()) free(card)
  }

  show(id: string, side: Side, isTurn = false): void {
    const card = this.find(id)
    if (!card) return
    if (side === 'back' && card.hasBack) this.#turned.add(id)
    else this.#turned.delete(id)
    card.item.toggleAttribute('data-ubc-turning', isTurn) // first, because a focus in the next line can start the turn
    this.#write(card)
  }

  /** The cards in the page now, each with an id of its own. */
  #listed(): CardInPage[] {
    const { host, choices } = this.#desk
    const { element, warn } = host
    const list = element.querySelector(':scope > :is(ol, ul)')
    if (!list && document.readyState !== 'loading') warn('needs an <ol> with an <li> for each card.')
    const all: CardInPage[] = []
    const ids = new Set<string>()
    for (const item of list?.children ?? []) {
      if (!(item instanceof HTMLLIElement)) continue
      const back = item.querySelector<HTMLDetailsElement>(':scope > details') ?? undefined
      const [front, ...others] = [...item.children].filter((part): part is HTMLElement => part !== back)
      if (!front || others.length)
        warn('has a card with no question, or with a question in several parts. Put the question in one <div>.')
      if (!front) continue
      const id = this.#idOf(item, all.length + 1, ids)
      ids.add(id)
      all.push({
        id,
        hasBack: Boolean(back),
        get choice() {
          return choices.of(id)
        },
        item,
        front,
        back,
      })
    }
    return all
  }

  /** The name that the app gave to a card. When it gave none, or one that another card has, we make one, and the card still shows. */
  #idOf(item: HTMLElement, place: number, taken: ReadonlySet<string>): string {
    const { warn } = this.#desk.host
    const given = item.dataset.card
    if (!given) warn('has a card with no data-card. Write <li data-card="…">, with a name of its own.')
    else if (taken.has(given)) warn(`has two cards with data-card="${given}". Give each one a name of its own.`)
    let id = given || `card-${place}`
    while (taken.has(id)) id += '+'
    return id
  }

  /** Gives the memory what the app says in `data-choice`. */
  #readChoice({ id, item }: CardInPage, isNew: boolean, isWritten: boolean): void {
    const how = isWritten ? 'written' : 'same'
    this.#desk.choices.read(id, item.dataset.choice || undefined, isNew ? 'new' : how)
  }

  /** The name of a side, for a screen reader. */
  #name(part: HTMLElement, side: Side): void {
    const word = this.#desk.host.word(side)
    part.setAttribute('aria-label', typeof word === 'string' ? word : word.theirs)
  }

  /** Writes which side is open to people. The side that shows is open first, so a focus can go there and is never lost. */
  #write({ id, item, front, back }: CardInPage): void {
    this.#name(front, 'front')
    if (back) this.#name(back, 'back')
    const isTurned = this.sideOf(id) === 'back'
    if (isTurned) item.dataset.ubcSide = 'back'
    else delete item.dataset.ubcSide
    const [seen, unseen] = isTurned && back ? [back, front] : [front, back]
    openSide(seen)
    if (!unseen) return
    if (isTurned && this.#desk.layout.hasTwoPlaces) return openSide(unseen) // the question stays
    if (unseen.contains((item.getRootNode() as Document | ShadowRoot).activeElement))
      seen.focus({ preventScroll: true })
    unseen.inert = true
    unseen.setAttribute('aria-hidden', 'true') // `inert` says it too, but not each tool that reads a page knows that word
  }
}

/** Makes the part that reads the cards. */
export const makeCards = (desk: Desk): Cards => new CardsOfPage(desk)
