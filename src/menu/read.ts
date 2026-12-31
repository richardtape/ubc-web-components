// What ubc-menu reads in the page around it and inside it. It changes nothing.
import { languageOf, type Theirs } from '../language.ts'

/** What a person can press in the list. */
export const pressable = 'a, button, input:is([type="submit"], [type="image"])'
/** What a person can press or fill in anywhere in a page. */
export const control =
  'a, button, input, select, textarea, summary, label, [tabindex]:not([tabindex^="-"]), [contenteditable]'

/** As `closest`, but only inside this menu. The menu can stand in a list of the app. */
export function near<E extends HTMLElement>(host: HTMLElement, part: Element | null, selector: string): E | undefined {
  const found = part?.closest?.<E>(selector)
  return found && found !== (host as Element) && host.contains(found) ? found : undefined
}

/** The lists that are in this part of the menu now. An app can write new ones at any time, so nothing remembers them. */
export const listsIn = (host: HTMLElement, from: Element): HTMLElement[] =>
  [...from.querySelectorAll<HTMLElement>('ul, ol')].filter((list) => !near(host, list.parentElement, 'ul, ol'))

/** The part of this page, or of the shadow root around the element, that has the focus. */
export const focusedAround = (host: HTMLElement): HTMLElement | null =>
  (host.getRootNode() as Document | ShadowRoot).activeElement as HTMLElement | null

/** Words of the app have the language of the page around the element. The part itself says "en" after its first drawing. */
export const theirs = (host: HTMLElement, words: string): Theirs => ({ theirs: words, lang: languageOf(host) })

/** The words of an action, without the reason that it is not available. */
export const wordsOf = (line: HTMLButtonElement): string | null =>
  [...line.childNodes]
    .filter((part) => part.nodeName !== 'SMALL')
    .map((part) => part.textContent)
    .join('')
    .trim() ||
  line.ariaLabel ||
  line.value
