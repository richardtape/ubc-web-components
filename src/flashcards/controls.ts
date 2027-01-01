// What is in the shadow root: the bar with the place and the moves, the buttons below the card, and the words at the end.
import { setWords } from '../language.ts'
import type { Controls, Desk, Side } from './desk.ts'
import { placeOf } from './order.ts'

function make<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  className: string,
  ...inside: Node[]
): HTMLElementTagNameMap[Tag] {
  const part = document.createElement(tag)
  part.className = className
  part.append(...inside)
  return part
}

function makeButton(className: string, press: (event: MouseEvent) => void): HTMLButtonElement {
  const button = make('button', className)
  button.type = 'button'
  button.addEventListener('click', press)
  return button
}

/** A button that does nothing now. It is not `disabled`, because a button with the focus would lose it. */
function setOff(button: HTMLButtonElement, isOff: boolean): void {
  if (isOff) button.setAttribute('aria-disabled', 'true')
  else button.removeAttribute('aria-disabled')
}

function focusCard(desk: Desk): void {
  const card = desk.cards.find(desk.moves.current)
  if (!card) return desk.layout.focusEnd?.()
  const side = desk.cards.sideOf(card.id) === 'back' ? card.back : card.front
  side?.focus({ preventScroll: true })
}

function bringIntoView(desk: Desk): void {
  // The list, and not the card: a list can scroll its cards sideways, and this is only up and down.
  const list = desk.cards.all[0]?.item.parentElement
  const top = list?.getBoundingClientRect().top ?? 0
  if (top < 0 || top > innerHeight) list?.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' })
}

/** Makes the controls. */
export function makeControls(desk: Desk): Controls {
  const where = make('p', 'where')
  const previous = makeButton('previous', () => desk.moves.step(-1))
  const next = makeButton('next', () => desk.moves.step(1))
  const turnFrom = (side: Side, event: MouseEvent) => {
    // One of the two buttons takes the place of the other, so the second click would undo the first one.
    if (desk.offer.isSecondClickOfTurn(event)) return
    const id = desk.moves.current
    // A swipe can just have brought a card that shows its other side, and this button is not for that one.
    if (id !== undefined && desk.cards.sideOf(id) === side) desk.turning.turn(id)
  }
  const toAnswer = makeButton('turn main', (event) => {
    if (!desk.offer.isSecondClick(event)) turnFrom('front', event)
  })
  const toQuestion = makeButton('back', (event) => turnFrom('back', event))
  // The choices of the app go in this slot, beside "Show the question". Both rows have one place, so nothing moves at a turn.
  const slot = document.createElement('slot')
  slot.name = 'choices'
  const after = make('div', 'after', toQuestion, slot)
  // A person sees these words, and a screen reader says them when they come.
  const end = make('p', 'end')
  end.role = 'status'
  const moves = make('div', 'moves', previous, next)
  const bar = make('div', 'bar', where, moves)
  const place = make('div', 'place', document.createElement('slot'))
  const foot = make('div', 'foot', toAnswer, after)
  const part = make('div', 'deck', bar, place, foot, end)

  function draw(): void {
    drawParts()
    desk.layout.draw?.()
  }

  /** In piles, the bar and the piles stay when no card is left, so nothing moves. The other buttons go out of sight. */
  function drawEnd(isPiles: boolean): void {
    if (bar.matches(':focus-within') || foot.matches(':focus-within')) focusCard(desk) // first, for the same reason as below
    moves.classList.add('off')
    bar.hidden = foot.hidden = !isPiles || desk.cards.all.length === 0
    foot.classList.add('open')
    toQuestion.hidden = true
    desk.offer.draw(false)
  }

  function drawParts(): void {
    const { host, cards, offer } = desk
    const card = cards.find(desk.moves.current)
    const isPiles = host.kind === 'piles'
    const { at, of } = placeOf(cards.all, host.kind, card?.id ?? '')
    setWords(where, [isPiles ? host.word('left', { count: of }) : host.word('card', { number: at, count: of })])
    setWords(end, desk.moves.isAtEnd && !isPiles ? [host.word('end')] : [])
    if (!card) return drawEnd(isPiles)
    bar.hidden = foot.hidden = false
    moves.classList.remove('off')
    setWords(previous, [host.word('previous')])
    setWords(next, [host.word('next')])
    setWords(toAnswer, [host.word('answer')])
    setWords(toQuestion, [host.word(desk.layout.hasTwoPlaces ? 'hide' : 'question')])
    setOff(previous, desk.moves.isAtStart)
    setOff(next, desk.moves.isAtEnd)
    // A card with one side has nothing to turn, and its choices show at once.
    const isOpen = !card.hasBack || cards.sideOf(card.id) === 'back'
    const gone = isOpen ? toAnswer : toQuestion
    if (gone.matches(':focus') || (!card.hasBack && toQuestion.matches(':focus'))) focusCard(desk) // first, because a hidden button loses the focus
    foot.classList.toggle('open', isOpen)
    toQuestion.hidden = !card.hasBack
    offer.draw(isOpen)
  }

  return { part, place, draw, focusCard: () => focusCard(desk), bringIntoView: () => bringIntoView(desk) }
}
