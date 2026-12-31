// The lines of the list, which the app wrote: makes them ready each time that the element draws.
import { listsIn } from './read.ts'

/** A disabled button takes no focus, so a person with a keyboard would never meet the reason. It becomes a part of the name. */
export function explainClosed(panel: HTMLElement): void {
  for (const line of panel.querySelectorAll<HTMLButtonElement>(
    ':scope li button:is([disabled], [aria-disabled="true"])',
  )) {
    line.removeAttribute('disabled')
    line.ariaDisabled = 'true'
    const why = line.parentElement!.querySelector(':scope > small')
    if (why) line.append(' ', why)
    // The attribute is gone, so the browser would not see that an app sets the property to false.
    Object.defineProperty(line, 'disabled', {
      configurable: true,
      get: () => line.ariaDisabled === 'true',
      set: (isOff: boolean) => {
        line.ariaDisabled = isOff ? 'true' : null
      },
    })
  }
}

/** Hides the lists while the question shows, and puts the dangerous actions last. */
export function orderLists(host: HTMLElement, panel: HTMLElement, isAsking: boolean): void {
  const lists = listsIn(host, panel)
  for (const list of lists) {
    list.hidden = isAsking
    list.role = 'list' // Safari forgets it, because the list has no marks
  }
  const lines = lists.flatMap((list) => [...list.children])
  const last = lines.filter((line) => line.querySelector('[data-asks]'))
  if (last.some((line, i) => line !== lines.at(i - last.length))) lists.at(-1)!.append(...last)
}
