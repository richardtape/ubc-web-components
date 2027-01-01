// Turns a card, by a press on it or by a key on the side that has the focus.
import type { Desk, Turning } from './desk.ts'

/** A press on one of these has its own meaning, so the card does not turn. */
const ownPress = 'a, button, input, select, textarea, summary, label, [contenteditable], [tabindex="0"], audio, video'

/** Makes the part that turns the cards. It listens on the element, for as long as the element lives. */
export function makeTurning(desk: Desk): Turning {
  const { element, addStyles, tell } = desk.host

  function turn(id: string): void {
    const { cards, controls } = desk
    const card = cards.find(id)
    if (!card?.hasBack) return
    addStyles()
    const { layout } = desk
    const side = cards.sideOf(id) === 'front' ? 'back' : 'front'
    // First, so nothing is measured or scrolled while the card turns.
    if (side === 'back' && layout.bringAnswerIntoView) layout.bringAnswerIntoView(card)
    else controls.bringIntoView()
    cards.show(id, side, !layout.hasTwoPlaces)
    desk.offer.hasTurned()
    controls.focusCard()
    controls.draw()
    tell('ubc-flip', { id, side })
  }

  function onPress(event: MouseEvent): void {
    const card = desk.cards.find(desk.moves.current)
    // The path also has what is in a shadow root, such as the buttons of a molecule.
    const path = event.composedPath()
    // In the middle of a turn a card is thin, and a press beside it finds the list.
    const end = path.indexOf(card?.item.parentElement ?? element)
    if (!card || end < 0 || event.defaultPrevented) return
    if (desk.offer.isSecondClick(event)) return // the button of another round was here a moment ago
    if (path.slice(0, end).some((part) => part instanceof Element && part.matches(ownPress))) return
    if (desk.layout.hasTwoPlaces && desk.cards.sideOf(card.id) === 'back') return // a person reads both sides
    if (getSelection()?.isCollapsed === false) return // it is the end of a selection of text
    if (desk.layout.takesPress?.(event)) return
    turn(card.id)
  }

  function onKey(event: KeyboardEvent): void {
    const card = desk.cards.find(desk.moves.current)
    // Any side, because a swipe can just have brought another card than the one that had the focus.
    if (!card || !desk.cards.all.some(({ front, back }) => event.target === front || event.target === back)) return
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    if (event.key === ' ') {
      event.preventDefault() // else the page scrolls
      if (!event.repeat) turn(card.id)
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      const isBack = (event.key === 'ArrowLeft') === (getComputedStyle(element).direction === 'ltr')
      desk.moves.step(isBack ? -1 : 1)
    }
  }

  element.addEventListener('click', onPress)
  element.addEventListener('keydown', onKey)
  return { turn }
}
