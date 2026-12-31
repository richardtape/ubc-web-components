// What is in the shadow root: the bar with the place and the moves, the button below the card, and the words at the end.
import { setWords } from '../language.ts'
import type { Controls, Desk } from './desk.ts'
import { placeOf } from './order.ts'
import { defaults, fill } from './words.ts'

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

function makeButton(className: string, words: string, press: () => void): HTMLButtonElement {
  const button = make('button', className)
  button.type = 'button'
  setWords(button, [words])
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
  const previous = makeButton('previous', defaults.previous, () => desk.moves.step(-1))
  const next = makeButton('next', defaults.next, () => desk.moves.step(1))
  const turn = makeButton('turn', defaults.answer, () => {
    if (desk.moves.current !== undefined) desk.turning.turn(desk.moves.current)
  })
  // A person sees these words, and a screen reader says them when they come.
  const end = make('p', 'end')
  end.role = 'status'
  const bar = make('div', 'bar', where, make('div', 'moves', previous, next))
  const foot = make('div', 'foot', turn)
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
    const { cards, moves } = desk
    const card = cards.find(moves.current)
    bar.hidden = foot.hidden = !card
    setWords(end, moves.isAtEnd ? [defaults.end] : [])
    if (!card) return
    const { at, of } = placeOf(cards.all, 'row', card.id)
    setWords(where, [fill(defaults.card, { number: at, count: of })])
    setOff(previous, moves.isAtStart)
    setOff(next, moves.isAtEnd)
    const isTurned = cards.sideOf(card.id) === 'back'
    setWords(turn, [isTurned ? defaults.question : defaults.answer])
    turn.classList.toggle('main', !isTurned)
    if (!card.hasBack && turn.matches(':focus')) focusCard() // first, because a hidden button loses the focus
    turn.hidden = !card.hasBack
  }

  return { part, draw, focusCard, bringIntoView }
}
