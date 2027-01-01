// Knows if the focus is in the cards, also just after the app took away the part that had it. A browser then says only that
// nothing has the focus, and the person would start again at the top of the page.
import type { Desk, Focus } from './desk.ts'

/** Makes the part that knows where the focus is. It listens on the element, for as long as the element lives. */
export function makeFocus({ host: { element } }: Desk): Focus {
  const active = () => (element.getRootNode() as Document | ShadowRoot).activeElement
  const isNowhere = () => (active() ?? document.body) === document.body
  let last: Element | undefined
  const isOnCards = () =>
    element.contains(active()?.closest('[data-ubc-face], [data-choices]') ?? null) ||
    Boolean(element.shadowRoot!.activeElement?.closest('.place')) // what a layout shows when no card is left
  /** An app can disable a choice while its server works. A browser then takes the focus from it. So the focus counts as there,
   * also when the app enables the choice again, until it goes somewhere else or the person presses elsewhere. */
  const isInCards = () => isOnCards() || (isNowhere() && last !== undefined && element.contains(last))
  const onPress = (event: Event) => {
    if (isNowhere() && !event.composedPath().includes(element)) forget()
  }
  function forget(): void {
    last = undefined
    document.removeEventListener('pointerdown', onPress, true)
  }
  element.addEventListener('focusin', () => {
    if (!isOnCards()) return forget()
    last = active() ?? undefined
    document.addEventListener('pointerdown', onPress, true) // the same listener is there only once
  })
  // The focus left. When the app took it away, its records come before this, so `wasTaken` still knows.
  element.addEventListener('focusout', () =>
    setTimeout(() => {
      if (!isOnCards() && !last?.matches(':disabled')) forget()
    }),
  )
  return {
    isInCards,
    wasTaken: (records) =>
      last !== undefined &&
      isNowhere() &&
      records.some(({ removedNodes }) => [...removedNodes].some((node) => node.contains(last!))),
  }
}
