// The buttons that the app offers after the answer, in its `[data-choices]`. They stay in the page, and this says when a person
// can press them. It also stops the second click of a double click, because other buttons come under the pointer by then.
import type { Desk, Offer } from './desk.ts'

/** How long a second click is a part of the first one, in ms. */
const doubleClick = 350

/** Makes the part that owns the choices on offer. It listens on the element, for as long as the element lives. */
export function makeOffer(desk: Desk): Offer {
  const { element, warn } = desk.host
  let box: HTMLElement | null = null
  let isOpen = false
  let turnedAt = -Infinity
  let chosenAt = -Infinity
  // The time of the click itself, because a slow page can hear it late. A key has no `detail`, and it never waits.
  const isSoonAfter = (event: MouseEvent, start: number) => event.detail > 0 && event.timeStamp - start < doubleClick

  const buttonOf = ({ target }: Event) => {
    const button = target instanceof Element ? target.closest('button') : null
    return button && isOpen && box?.contains(button) ? button : undefined
  }

  const hasChosen = (event: MouseEvent) => {
    if (event.detail > 0) chosenAt = performance.now()
  }

  element.addEventListener('click', (event) => {
    const button = buttonOf(event)
    if (!button || isSoonAfter(event, Math.max(turnedAt, chosenAt))) return
    if (!button.value) return warn('has a choice with no value. Write <button type="button" value="…">.')
    hasChosen(event)
    desk.moves.choose(button.value)
  })
  // A key that is held down presses again and again, and the app would hear each one.
  element.addEventListener('keydown', (event) => {
    if (event.repeat && event.key === 'Enter' && buttonOf(event)) event.preventDefault()
  })

  return {
    hasTurned() {
      turnedAt = performance.now()
    },
    hasChosen,
    isSecondClick: (event) => isSoonAfter(event, chosenAt),
    isSecondClickOfTurn: (event) => isSoonAfter(event, turnedAt),
    get isOpen() {
      return isOpen
    },
    draw(isOpenNow) {
      isOpen = isOpenNow
      const now = element.querySelector<HTMLElement>(':scope > [data-choices]')
      if (box && box !== now) {
        box.inert = false
        box.removeAttribute('slot')
      }
      box = now
      if (!box) return
      box.slot = 'choices'
      const isShut = !isOpen && !desk.layout.keepsChoices
      if (isShut && box.matches(':focus-within')) desk.controls.focusCard() // first, because `inert` takes the focus away
      box.inert = isShut
    },
  }
}
