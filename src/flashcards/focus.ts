// Knows if the focus is in the cards, also just after the app took away the part that had it. A browser then says only that
// nothing has the focus, and the person would start again at the top of the page.
import type { Desk, Focus } from './desk.ts'

/** Makes the part that knows where the focus is. It listens on the element, for as long as the element lives. */
export function makeFocus({ host: { element } }: Desk): Focus {
  const active = () => (element.getRootNode() as Document | ShadowRoot).activeElement
  const isNowhere = () => (active() ?? document.body) === document.body
  let last: Element | undefined
  /** An app can disable a choice while its server works. A browser takes the focus from it, and tells nobody. */
  const isOff = () => last !== undefined && last.matches(':disabled') && element.contains(last)
  const isInCards = () =>
    element.contains(active()?.closest('[data-ubc-face], [data-choices]') ?? null) ||
    Boolean(element.shadowRoot!.activeElement?.closest('.place')) || // what a layout shows when no card is left
    (isNowhere() && isOff())
  element.addEventListener('focusin', () => {
    last = isInCards() ? (active() ?? undefined) : undefined
  })
  // The focus left. When the app took it away, its records come before this, so `wasTaken` still knows.
  element.addEventListener('focusout', () =>
    setTimeout(() => {
      if (!isInCards()) last = undefined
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
