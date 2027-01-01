// What is in the shadow root: the bar with the place and the moves, the buttons below the card, and the words at the end.
import { setWords } from '../language.ts'
import type { Controls, Desk } from './desk.ts'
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

/** Makes the controls. */
export function makeControls(desk: Desk): Controls {
  const where = make('p', 'where')
  const previous = makeButton('previous', () => desk.moves.step(-1))
  const next = makeButton('next', () => desk.moves.step(1))
  const turn = (event: MouseEvent) => {
    // Where a card turns, a second press turns it back. Where nothing turns, it would only undo the first one.
    if (desk.layout.hasTwoPlaces && desk.offer.isSecondClickOfTurn(event)) return
    if (desk.moves.current !== undefined) desk.turning.turn(desk.moves.current)
  }
  const toAnswer = makeButton('turn main', (event) => {
    if (!desk.offer.isSecondClick(event)) turn(event)
  })
  const toQuestion = makeButton('back', turn)
  // The choices of the app go in this slot, beside "Show the question". Both rows have one place, so nothing moves at a turn.
  const slot = document.createElement('slot')
  slot.name = 'choices'
  const after = make('div', 'after', toQuestion, slot)
  // A person sees these words, and a screen reader says them when they come.
  const end = make('p', 'end')
  end.role = 'status'
  const bar = make('div', 'bar', where, make('div', 'moves', previous, next))
  const foot = make('div', 'foot', toAnswer, after)
  const part = make('div', 'deck', bar, document.createElement('slot'), foot, end)

  function focusCard(): void {
    const card = desk.cards.find(desk.moves.current)
    if (!card) return
    const side = desk.cards.sideOf(card.id) === 'back' ? card.back : card.front
    side?.focus({ preventScroll: true })
  }

  function bringIntoView(): void {
    // The list, and not the card: a list can scroll its cards sideways, and this is only up and down.
    const list = desk.cards.find(desk.moves.current)?.item.parentElement
    const top = list?.getBoundingClientRect().top ?? 0
    if (top < 0 || top > innerHeight) list?.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' })
  }

  function draw(): void {
    drawParts()
    desk.layout.draw?.()
  }

  function drawParts(): void {
    const { host, cards, moves, offer } = desk
    const card = cards.find(moves.current)
    bar.hidden = foot.hidden = !card
    setWords(end, moves.isAtEnd ? [host.word('end')] : [])
    if (!card) return offer.draw(false)
    const { at, of } = placeOf(cards.all, host.kind, card.id)
    setWords(where, [host.word('card', { number: at, count: of })])
    setWords(previous, [host.word('previous')])
    setWords(next, [host.word('next')])
    setWords(toAnswer, [host.word('answer')])
    setWords(toQuestion, [host.word(desk.layout.hasTwoPlaces ? 'hide' : 'question')])
    setOff(previous, moves.isAtStart)
    setOff(next, moves.isAtEnd)
    // A card with one side has nothing to turn, and its choices show at once.
    const isOpen = !card.hasBack || cards.sideOf(card.id) === 'back'
    const gone = isOpen ? toAnswer : toQuestion
    if (gone.matches(':focus') || (!card.hasBack && toQuestion.matches(':focus'))) focusCard() // first, because a hidden button loses the focus
    foot.classList.toggle('open', isOpen)
    toQuestion.hidden = !card.hasBack
    offer.draw(isOpen)
  }

  return { part, draw, focusCard, bringIntoView }
}
